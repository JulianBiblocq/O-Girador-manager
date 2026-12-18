/**
 * Cloud Function sécurisée `adminMemberAccessRescue` :
 * Permet à un Administrateur, Mestre, ou référent Secrétariat > Annuaire
 * d'inspecter l'état Firebase Auth d'un membre de son association, d'envoyer
 * un e-mail Brevo de réinitialisation/activation, ou de générer un lien de
 * secours copiable (WhatsApp/SMS).
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { sendEmailForAssociation, normalizeBrevoApiKey } = require("../emails/brevoTransactional");
const { findPendingPaymentForUser } = require("../helpers/helloAssoSecurityHelper");
const {
  resolveSafeOrigin,
  buildLoginContinueUrl,
  buildActivationSignupUrl,
  generatePasswordResetLinkSafe,
  canCallerRescueTarget
} = require("./memberAccessAuthHelper");
const {
  normalizeLocale,
  buildPasswordResetEmail,
  buildAccountActivationInviteEmail
} = require("./passwordResetTemplates");

const VALID_ACTIONS = new Set(["inspect", "send_brevo", "generate_copy_link"]);

async function createAuthAccountForManualMember(authAdmin, db, targetDocId, targetData, cleanEmail) {
  const displayName = `${targetData.prenom || ""} ${targetData.nom || ""}`.trim() || undefined;
  let canReuseDocIdAsUid = Boolean(targetDocId && targetDocId.length <= 128);

  if (canReuseDocIdAsUid) {
    try {
      await authAdmin.getUser(targetDocId);
      // L'UID existe déjà dans Auth avec un autre compte : ne pas collisionner
      canReuseDocIdAsUid = false;
    } catch (err) {
      if (err?.code !== "auth/user-not-found") {
        canReuseDocIdAsUid = false;
      }
    }
  }

  const createPayload = canReuseDocIdAsUid
    ? { uid: targetDocId, email: cleanEmail, ...(displayName ? { displayName } : {}) }
    : { email: cleanEmail, ...(displayName ? { displayName } : {}) };

  const createdUser = await authAdmin.createUser(createPayload);

  // Garantir la normalisation de l'e-mail sur la fiche Firestore pour reconcilePreExistingMember
  if (targetData.email !== cleanEmail) {
    await db.collection("users").doc(targetDocId).update({ email: cleanEmail }).catch(() => {});
  }

  return createdUser;
}

function createAdminMemberAccessRescue(brevoApiKeySecret) {
  return onCall(
    { cors: true, secrets: [brevoApiKeySecret] },
    async (request) => {
      const callerUid = request.auth?.uid;
      if (!callerUid) {
        throw new HttpsError("unauthenticated", "Authentification requise.");
      }

      const data = request.data || {};
      const targetDocId = String(data.targetDocId || "").trim();
      const action = String(data.action || "").trim();
      const locale = normalizeLocale(data.locale);
      const safeOrigin = resolveSafeOrigin(data.clientOrigin);
      const createAuthAccount = Boolean(data.createAuthAccount);

      if (!targetDocId || !VALID_ACTIONS.has(action)) {
        throw new HttpsError("invalid-argument", "Paramètres targetDocId ou action invalides.");
      }

      const db = getFirestore();
      const authAdmin = getAuth();

      const [callerSnap, targetSnap] = await Promise.all([
        db.collection("users").doc(callerUid).get(),
        db.collection("users").doc(targetDocId).get()
      ]);

      if (!callerSnap.exists) {
        throw new HttpsError("permission-denied", "Profil appelant introuvable.");
      }
      if (!targetSnap.exists) {
        throw new HttpsError("not-found", "Fiche membre introuvable.");
      }

      const callerData = callerSnap.data() || {};
      const targetData = targetSnap.data() || {};
      const targetGroupId = String(targetData.groupId || "").trim();

      let associationData = null;
      if (targetGroupId) {
        const assocSnap = await db.collection("associations").doc(targetGroupId).get();
        if (assocSnap.exists) {
          associationData = assocSnap.data() || null;
        }
      }

      if (!canCallerRescueTarget({ callerData, targetData, associationData })) {
        throw new HttpsError(
          "permission-denied",
          "Droits insuffisants ou membre hors de votre association."
        );
      }

      const cleanTargetEmail = String(targetData.email || "").trim().toLowerCase();
      if (!cleanTargetEmail || !cleanTargetEmail.includes("@")) {
        throw new HttpsError(
          "failed-precondition",
          "Ce membre ne dispose d'aucune adresse e-mail valide sur sa fiche."
        );
      }

      let authUser = null;
      try {
        authUser = await authAdmin.getUserByEmail(cleanTargetEmail);
      } catch (authErr) {
        if (authErr?.code !== "auth/user-not-found") {
          throw new HttpsError("internal", `Erreur lecture Auth : ${authErr?.message || authErr}`);
        }
      }

      const pendingMatch = await findPendingPaymentForUser(db, {
        groupId: targetGroupId,
        email: cleanTargetEmail,
        ignoreReconciled: true,
        allowAnyGroupFallback: !targetGroupId
      });
      const hasPendingPayment = Boolean(pendingMatch && pendingMatch.data?.reconciled !== true);
      const providers = (authUser?.providerData || []).map((p) => p.providerId).filter(Boolean);

      // 1. Inspection pure sans générer de lien (ne révoque aucun code en cours)
      if (action === "inspect") {
        return {
          ok: true,
          email: cleanTargetEmail,
          hasAuthAccount: Boolean(authUser),
          authUid: authUser?.uid || null,
          providers,
          disabled: Boolean(authUser?.disabled),
          lastSignInTime: authUser?.metadata?.lastSignInTime || null,
          creationTime: authUser?.metadata?.creationTime || null,
          hasPendingPayment
        };
      }

      const associationName = associationData?.nom || associationData?.name || "";
      const continueUrl = buildLoginContinueUrl({ safeOrigin, groupId: targetGroupId });
      const activationUrl = buildActivationSignupUrl({
        safeOrigin,
        email: cleanTargetEmail,
        groupId: targetGroupId
      });

      // 2. Envoi direct par Brevo (réinitialisation ou invitation d'activation)
      if (action === "send_brevo") {
        const defaultBrevoApiKey = normalizeBrevoApiKey(brevoApiKeySecret.value());
        if (!defaultBrevoApiKey) {
          throw new HttpsError("failed-precondition", "Clé API Brevo non configurée sur le serveur.");
        }

        if (authUser) {
          if (authUser.disabled) {
            throw new HttpsError("failed-precondition", "Ce compte utilisateur est désactivé dans Firebase Auth.");
          }
          const hasGoogleProvider = providers.includes("google.com");
          const resetLink = await generatePasswordResetLinkSafe(authAdmin, cleanTargetEmail, continueUrl);
          const mail = buildPasswordResetEmail({
            locale,
            associationName,
            resetLink,
            hasGoogleProvider
          });
          const sendRes = await sendEmailForAssociation(db, {
            groupId: targetGroupId,
            defaultBrevoApiKey,
            to: cleanTargetEmail,
            subject: mail.subject,
            htmlContent: mail.htmlContent,
            textContent: mail.textContent,
            fallbackToPlatform: true
          });
          if (!sendRes.ok) {
            throw new HttpsError("internal", `Échec d'envoi Brevo : ${sendRes.error || sendRes.status}`);
          }
          return { ok: true, mode: "reset", email: cleanTargetEmail, providers };
        }

        const mail = buildAccountActivationInviteEmail({
          locale,
          associationName,
          activationUrl
        });
        const sendRes = await sendEmailForAssociation(db, {
          groupId: targetGroupId,
          defaultBrevoApiKey,
          to: cleanTargetEmail,
          subject: mail.subject,
          htmlContent: mail.htmlContent,
          textContent: mail.textContent,
          fallbackToPlatform: true
        });
        if (!sendRes.ok) {
          throw new HttpsError("internal", `Échec d'envoi Brevo : ${sendRes.error || sendRes.status}`);
        }
        return { ok: true, mode: "activation_invite", email: cleanTargetEmail, providers: [] };
      }

      // 3. Génération d'un lien direct copiable (WhatsApp / SMS)
      if (authUser) {
        if (authUser.disabled) {
          throw new HttpsError("failed-precondition", "Ce compte utilisateur est désactivé dans Firebase Auth.");
        }
        const resetLink = await generatePasswordResetLinkSafe(authAdmin, cleanTargetEmail, continueUrl);
        return {
          ok: true,
          link: resetLink,
          linkType: "reset",
          email: cleanTargetEmail,
          providers
        };
      }

      if (createAuthAccount) {
        const createdUser = await createAuthAccountForManualMember(
          authAdmin,
          db,
          targetDocId,
          targetData,
          cleanTargetEmail
        );
        const resetLink = await generatePasswordResetLinkSafe(authAdmin, cleanTargetEmail, continueUrl);
        return {
          ok: true,
          link: resetLink,
          linkType: "reset_created",
          email: cleanTargetEmail,
          authUid: createdUser.uid,
          providers: ["password"]
        };
      }

      return {
        ok: true,
        link: activationUrl,
        linkType: "signup_url",
        email: cleanTargetEmail,
        providers: []
      };
    }
  );
}

module.exports = { createAdminMemberAccessRescue };
