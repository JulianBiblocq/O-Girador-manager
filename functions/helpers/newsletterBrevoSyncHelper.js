/**
 * Synchronisation Brevo étanche multi-tenant pour les abonnés Newsletter (`newsletter_subscribers`)
 * et résolution stricte des identifiants Brevo propres à chaque association (sans jamais
 * retomber sur la clé centrale plateforme `BREVO_API_KEY`).
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const {
  normalizeBrevoApiKey,
  isSmtpRelayKey
} = require("../emails/associationEmailIdentityHelper");
const { authorizeGroupEmailSender } = require("./associationEmailGuardHelper");

/**
 * Lit exclusivement les identifiants Brevo propres à l'association (`private_settings/credentials`
 * et `associations/{groupId}`). N'utilise jamais de clé plateforme globale.
 */
async function getAssociationOwnBrevoCredentials(db, groupId) {
  const cleanGroup = String(groupId || "").trim();
  if (!cleanGroup || !db) {
    return {
      apiKey: "",
      isSmtpKeyError: false,
      newsletterListId: "",
      diffusionListId: "",
      assocName: ""
    };
  }

  let creds = {};
  let assocData = {};
  try {
    const [credsSnap, assocSnap] = await Promise.all([
      db.collection("associations").doc(cleanGroup).collection("private_settings").doc("credentials").get(),
      db.collection("associations").doc(cleanGroup).get()
    ]);
    if (credsSnap.exists) creds = credsSnap.data() || {};
    if (assocSnap.exists) assocData = assocSnap.data() || {};
  } catch (err) {
    console.warn("getAssociationOwnBrevoCredentials - Erreur lecture Firestore :", err.message);
  }

  const rawKey = normalizeBrevoApiKey(creds.brevoApiKey || creds.emailProviderApiKey);
  const isSmtpKeyError = Boolean(rawKey) && isSmtpRelayKey(rawKey);
  const apiKey = isSmtpKeyError ? "" : rawKey;
  const newsletterListId = String(creds.brevoListId || assocData.publicTheme?.brevoListId || "").trim();
  const diffusionListId = String(assocData.brevoDiffusionListId || creds.brevoDiffusionListId || "").trim();
  const assocName = String(assocData.nom || assocData.associationName || cleanGroup).trim();

  return { apiKey, isSmtpKeyError, newsletterListId, diffusionListId, assocName };
}

/** Synchronise un abonné unique dans Brevo et met à jour son statut Firestore. */
async function syncSingleSubscriberDoc(docSnap, { apiKey, parsedListId, fetchFn = fetch }) {
  const data = docSnap.data() || {};
  const email = String(data.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return "skipped";

  const brevoPayload = { email, updateEnabled: true };
  if (parsedListId && !Number.isNaN(parsedListId)) {
    brevoPayload.listIds = [parsedListId];
  }

  try {
    const brevoRes = await fetchFn("https://api.brevo.com/v3/contacts", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json", "api-key": apiKey },
      body: JSON.stringify(brevoPayload)
    });
    if (brevoRes.ok || brevoRes.status === 201 || brevoRes.status === 204) {
      await docSnap.ref.update({
        brevoStatus: "synced",
        syncedAt: FieldValue.serverTimestamp(),
        brevoListId: parsedListId || null,
        brevoError: null
      });
      return "synced";
    }
    const resData = await brevoRes.json().catch(() => ({}));
    await docSnap.ref.update({
      brevoStatus: "error",
      brevoError: resData.message || `Code HTTP ${brevoRes.status}`,
      updatedAt: FieldValue.serverTimestamp()
    });
    return "error";
  } catch (err) {
    await docSnap.ref.update({
      brevoStatus: "error",
      brevoError: err.message,
      updatedAt: FieldValue.serverTimestamp()
    });
    return "error";
  }
}

/** Fabrique le trigger Firestore `onNewsletterSubscriberCreated` (zéro fallback plateforme). */
function createOnNewsletterSubscriberCreated() {
  return onDocumentCreated({ document: "newsletter_subscribers/{subscriberId}" }, async (event) => {
    const snap = event.data;
    if (!snap) return null;
    const data = snap.data() || {};
    const email = String(data.email || "").trim().toLowerCase();
    const groupId = String(data.groupId || "").trim();
    if (!email || !email.includes("@") || !groupId) return null;

    const db = getFirestore();
    const creds = await getAssociationOwnBrevoCredentials(db, groupId);
    if (!creds.apiKey) {
      await snap.ref.update({
        brevoStatus: creds.isSmtpKeyError ? "error" : "not_configured",
        brevoError: creds.isSmtpKeyError
          ? "Clé SMTP Brevo (xsmtpsib-) incompatible : configurez une clé API REST v3 (xkeysib-)."
          : null,
        updatedAt: FieldValue.serverTimestamp()
      });
      return null;
    }

    const parsedListId = creds.newsletterListId ? parseInt(creds.newsletterListId, 10) : null;
    await syncSingleSubscriberDoc(snap, { apiKey: creds.apiKey, parsedListId });
    return null;
  });
}

/** Fabrique la callable `syncNewsletterSubscribersToBrevo` avec verrouillage RBAC + SaaS strict. */
function createSyncNewsletterSubscribersToBrevo() {
  return onCall({ cors: true }, async (request) => {
    const authData = request.auth || (request.context && request.context.auth);
    if (!authData || !authData.uid) {
      throw new HttpsError("unauthenticated", "Vous devez être connecté pour exécuter cette action.");
    }
    const groupId = String(request.data?.groupId || "").trim();
    if (!groupId) {
      throw new HttpsError("invalid-argument", "Le paramètre groupId est requis.");
    }

    const db = getFirestore();
    const authz = await authorizeGroupEmailSender({ db, uid: authData.uid, groupId, allowedPoles: ["studio"] });
    if (!authz.ok) {
      throw new HttpsError("permission-denied", authz.error || "Droits Studio/Communication requis.");
    }

    const creds = await getAssociationOwnBrevoCredentials(db, groupId);
    if (creds.isSmtpKeyError) {
      throw new HttpsError("failed-precondition", "Clé SMTP Brevo (xsmtpsib-) incompatible : veuillez renseigner une clé API REST v3 (xkeysib-).");
    }
    if (!creds.apiKey) {
      throw new HttpsError("failed-precondition", "Aucune clé API Brevo propre à cette association n'est configurée.");
    }

    const parsedListId = creds.newsletterListId ? parseInt(creds.newsletterListId, 10) : null;
    const subscribersSnap = await db.collection("newsletter_subscribers").where("groupId", "==", groupId).get();
    if (subscribersSnap.empty) {
      return { success: true, count: 0, total: 0, synced: 0, errors: 0, message: "Aucun abonné à synchroniser." };
    }

    let synced = 0;
    let errors = 0;
    for (const docSnap of subscribersSnap.docs) {
      const outcome = await syncSingleSubscriberDoc(docSnap, { apiKey: creds.apiKey, parsedListId });
      if (outcome === "synced") synced++;
      else if (outcome === "error") errors++;
    }

    return {
      success: true,
      total: subscribersSnap.size,
      synced,
      errors,
      message: `${synced} abonné(s) synchronisé(s) avec succès dans Brevo.`
    };
  });
}

module.exports = {
  getAssociationOwnBrevoCredentials,
  createOnNewsletterSubscriberCreated,
  createSyncNewsletterSubscribersToBrevo
};
