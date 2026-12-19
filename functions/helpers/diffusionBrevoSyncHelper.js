/**
 * Orchestrateur Cloud Function `syncDiffusionContactsToBrevo` :
 * contrôle RBAC Diffusion multi-tenant, exigence stricte d'une clé API `xkeysib-` propre
 * à l'association, séparation garantie d'avec `brevoListId` (Newsletter) et synchro par lots.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { authorizeGroupEmailSender } = require("./associationEmailGuardHelper");
const { getAssociationOwnBrevoCredentials } = require("./newsletterBrevoSyncHelper");
const {
  DIFFUSION_BREVO_ATTRIBUTES,
  parsePositiveListId,
  ensureBrevoDiffusionAttributes,
  buildBrevoDiffusionPayload,
  createDiffusionBrevoListInAccount
} = require("./diffusionBrevoApiHelper");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SYNC_CONCURRENCY = 5;
const MAX_BATCH_OPS = 400;

/** Exécute les actions `create_list` ou `sync` après contrôles RBAC et isolation SaaS. */
async function executeDiffusionBrevoAction({
  db,
  uid,
  data = {},
  fetchFn = fetch,
  nowSentinel = FieldValue.serverTimestamp()
}) {
  const groupId = String(data?.groupId || "").trim();
  const action = String(data?.action || "sync").trim().toLowerCase();
  if (!groupId) throw new HttpsError("invalid-argument", "Le paramètre groupId est requis.");

  const authz = await authorizeGroupEmailSender({ db, uid, groupId, allowedPoles: ["diffusion"] });
  if (!authz.ok) throw new HttpsError("permission-denied", authz.error || "Droits du Pôle Diffusion requis.");

  const creds = await getAssociationOwnBrevoCredentials(db, groupId);
  if (creds.isSmtpKeyError) {
    throw new HttpsError("failed-precondition", "Clé SMTP Brevo (xsmtpsib-) incompatible : veuillez renseigner une clé API REST v3 (xkeysib-).");
  }
  if (!creds.apiKey) {
    throw new HttpsError("failed-precondition", "Aucune clé API Brevo propre à cette association n'est configurée.");
  }
  if (action === "create_list") {
    return createDiffusionBrevoListInAccount({
      db,
      groupId,
      apiKey: creds.apiKey,
      assocName: creds.assocName,
      listName: data?.listName || "",
      persistListId: data?.persistListId !== false,
      fetchFn
    });
  }
  if (action === "create_wave_list") {
    const waveLabel = String(data?.waveLabel || "").trim() || "Vague";
    return createDiffusionBrevoListInAccount({
      db,
      groupId,
      apiKey: creds.apiKey,
      assocName: creds.assocName,
      listName: `${creds.assocName} - Diffusion ${waveLabel}`,
      persistListId: false,
      fetchFn
    });
  }

  const targetListId = parsePositiveListId(data?.listId || creds.diffusionListId);
  if (!targetListId) {
    throw new HttpsError("failed-precondition", "Aucun ID de liste Brevo Diffusion valide n'est configuré.");
  }
  const newsletterListId = parsePositiveListId(creds.newsletterListId);
  if (newsletterListId && targetListId === newsletterListId) {
    throw new HttpsError("failed-precondition", "La liste Brevo Diffusion doit être distincte de la liste Newsletter publique.");
  }
  const persistListId = data?.persistListId !== false;
  if (persistListId && data?.listId && String(targetListId) !== creds.diffusionListId) {
    await db.collection("associations").doc(groupId).set({ brevoDiffusionListId: String(targetListId) }, { merge: true });
  }

  const createdAttributes = await ensureBrevoDiffusionAttributes(creds.apiKey, fetchFn);
  const contactsSnap = await db.collection("associations").doc(groupId).collection("contacts_diffusion").get();
  const filterSet = Array.isArray(data?.contactIds) && data.contactIds.length > 0
    ? new Set(data.contactIds.map((id) => String(id).trim()).filter(Boolean))
    : null;
  const targetDocs = filterSet ? contactsSnap.docs.filter((d) => filterSet.has(d.id)) : contactsSnap.docs;

  const validDocs = [];
  let skippedNoEmail = 0;
  let skippedBlocked = 0;
  for (const docSnap of targetDocs) {
    const dataRow = docSnap.data() || {};
    if (dataRow.ne_pas_relancer === true) {
      skippedBlocked++;
      continue;
    }
    const email = String(dataRow.email || "").trim().toLowerCase();
    if (!email || !EMAIL_RE.test(email)) skippedNoEmail++;
    else validDocs.push(docSnap);
  }

  const headers = { accept: "application/json", "content-type": "application/json", "api-key": creds.apiKey };
  const updates = [];
  let synced = 0;
  let errors = 0;

  for (let i = 0; i < validDocs.length; i += SYNC_CONCURRENCY) {
    const chunk = validDocs.slice(i, i + SYNC_CONCURRENCY);
    await Promise.all(chunk.map(async (docSnap) => {
      const payload = buildBrevoDiffusionPayload(docSnap.data(), groupId, targetListId);
      try {
        const res = await fetchFn("https://api.brevo.com/v3/contacts", { method: "POST", headers, body: JSON.stringify(payload) });
        if (res.ok || res.status === 201 || res.status === 204) {
          synced++;
          updates.push({ ref: docSnap.ref, patch: { brevoDiffusionStatus: "synced", brevoDiffusionListId: targetListId, brevoSyncedAt: nowSentinel, brevoError: null } });
        } else {
          errors++;
          const resData = await res.json().catch(() => ({}));
          updates.push({ ref: docSnap.ref, patch: { brevoDiffusionStatus: "error", brevoDiffusionListId: targetListId, brevoError: resData?.message || `Code HTTP ${res.status}`, updatedAt: nowSentinel } });
        }
      } catch (err) {
        errors++;
        updates.push({ ref: docSnap.ref, patch: { brevoDiffusionStatus: "error", brevoDiffusionListId: targetListId, brevoError: err.message, updatedAt: nowSentinel } });
      }
    }));
  }

  for (let i = 0; i < updates.length; i += MAX_BATCH_OPS) {
    const batch = db.batch();
    updates.slice(i, i + MAX_BATCH_OPS).forEach((u) => batch.update(u.ref, u.patch));
    await batch.commit();
  }

  return { success: true, total: targetDocs.length, synced, skippedNoEmail, skippedBlocked, errors, listId: targetListId, createdAttributes };
}

/** Fabrique la Cloud Function callable `syncDiffusionContactsToBrevo`. */
function createSyncDiffusionContactsToBrevo() {
  return onCall({ cors: true }, async (request) => {
    const authData = request.auth || (request.context && request.context.auth);
    if (!authData || !authData.uid) {
      throw new HttpsError("unauthenticated", "Vous devez être connecté pour exécuter cette action.");
    }
    return executeDiffusionBrevoAction({ db: getFirestore(), uid: authData.uid, data: request.data || {} });
  });
}

module.exports = {
  DIFFUSION_BREVO_ATTRIBUTES,
  parsePositiveListId,
  ensureBrevoDiffusionAttributes,
  buildBrevoDiffusionPayload,
  executeDiffusionBrevoAction,
  createSyncDiffusionContactsToBrevo
};
