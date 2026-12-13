/**
 * Cloud Function publique `requestPasswordResetBrevo` :
 * - Valide l'origine de retour (liste blanche stricte)
 * - Applique un rate-limiting serveur en SHA-256 sans fuite RGPD (_auth_rate_limits)
 * - Aiguille intelligemment : lien Firebase officiel si compte Auth existant (avec mention Google)
 *   ou invitation d'activation pré-remplie si fiche Bureau / pending_payments sans compte Auth
 * - Expédie via Brevo API v3 (contact@o-girador.com + replyTo de l'association)
 * - Retourne toujours `{ ok: true }` pour empêcher toute énumération d'adresses e-mail.
 */

const crypto = require("crypto");
const { onCall } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { sendEmailForAssociation } = require("../emails/brevoTransactional");
const {
  resolveSafeOrigin,
  buildLoginContinueUrl,
  buildActivationSignupUrl,
  generatePasswordResetLinkSafe
} = require("./memberAccessAuthHelper");
const {
  normalizeLocale,
  buildPasswordResetEmail,
  buildAccountActivationInviteEmail
} = require("./passwordResetTemplates");

const WINDOW_MS = 15 * 60 * 1000;
const EMAIL_COOLDOWN_MS = 60 * 1000;
const MAX_EMAIL_PER_WINDOW = 3;
const MAX_IP_PER_WINDOW = 10;

function sha256Key(prefix, rawValue) {
  return `${prefix}_${crypto.createHash("sha256").update(String(rawValue || "")).digest("hex")}`;
}

function extractClientIp(request) {
  const rawReq = request.rawRequest;
  const forwarded = rawReq?.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return String(rawReq?.ip || rawReq?.socket?.remoteAddress || "unknown");
}

async function checkAndConsumeRateLimit(db, cleanEmail, clientIp) {
  const now = Date.now();
  const cutoff = now - WINDOW_MS;
  const emailDocRef = db.collection("_auth_rate_limits").doc(sha256Key("email", cleanEmail));
  const ipDocRef = db.collection("_auth_rate_limits").doc(sha256Key("ip", clientIp));

  const [emailSnap, ipSnap] = await Promise.all([emailDocRef.get(), ipDocRef.get()]);

  const emailTs = (emailSnap.exists ? emailSnap.data()?.timestamps || [] : []).filter((t) => t > cutoff);
  const ipTs = (ipSnap.exists ? ipSnap.data()?.timestamps || [] : []).filter((t) => t > cutoff);

  const lastEmailAt = emailTs.length > 0 ? emailTs[emailTs.length - 1] : 0;
  if (now - lastEmailAt < EMAIL_COOLDOWN_MS) return false;
  if (emailTs.length >= MAX_EMAIL_PER_WINDOW) return false;
  if (ipTs.length >= MAX_IP_PER_WINDOW) return false;

  const expiresAt = new Date(now + WINDOW_MS);
  await Promise.all([
    emailDocRef.set({ timestamps: [...emailTs, now], expiresAt }, { merge: true }),
    ipDocRef.set({ timestamps: [...ipTs, now], expiresAt }, { merge: true })
  ]);

  return true;
}

async function resolveMemberContext(db, authUser, cleanEmail, requestedGroupId) {
  let userDocData = null;
  let pendingData = null;

  if (authUser?.uid) {
    const uidSnap = await db.collection("users").doc(authUser.uid).get();
    if (uidSnap.exists) {
      userDocData = uidSnap.data() || null;
    }
  }

  if (!userDocData) {
    const byEmailSnap = await db.collection("users").where("email", "==", cleanEmail).limit(1).get();
    if (!byEmailSnap.empty) {
      userDocData = byEmailSnap.docs[0].data() || null;
    }
  }

  const pendingSnap = await db.collection("pending_payments").doc(cleanEmail).get();
  if (pendingSnap.exists) {
    pendingData = pendingSnap.data() || null;
  }

  const resolvedGroupId = String(
    userDocData?.groupId || pendingData?.groupId || requestedGroupId || ""
  ).trim();

  let associationName = "";
  if (resolvedGroupId) {
    const assocSnap = await db.collection("associations").doc(resolvedGroupId).get();
    if (assocSnap.exists) {
      const aData = assocSnap.data() || {};
      associationName = aData.nom || aData.name || "";
    }
  }

  return { userDocData, pendingData, resolvedGroupId, associationName };
}

function createRequestPasswordResetBrevo(brevoApiKeySecret) {
  return onCall(
    { cors: true, secrets: [brevoApiKeySecret] },
    async (request) => {
      const cleanEmail = String(request.data?.email || "").trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) {
        return { ok: true };
      }

      const db = getFirestore();
      const authAdmin = getAuth();
      const locale = normalizeLocale(request.data?.locale);
      const safeOrigin = resolveSafeOrigin(request.data?.clientOrigin);
      const requestedGroupId = String(request.data?.groupId || "").trim();

      try {
        const clientIp = extractClientIp(request);
        const allowed = await checkAndConsumeRateLimit(db, cleanEmail, clientIp);
        if (!allowed) {
          return { ok: true };
        }

        let authUser = null;
        try {
          authUser = await authAdmin.getUserByEmail(cleanEmail);
        } catch (authErr) {
          if (authErr?.code !== "auth/user-not-found") {
            console.warn("requestPasswordResetBrevo - Erreur getUserByEmail :", authErr?.message);
          }
        }

        const { userDocData, pendingData, resolvedGroupId, associationName } =
          await resolveMemberContext(db, authUser, cleanEmail, requestedGroupId);

        const defaultBrevoApiKey = brevoApiKeySecret.value();
        if (!defaultBrevoApiKey) {
          console.error("requestPasswordResetBrevo - Secret BREVO_API_KEY manquant.");
          return { ok: true };
        }

        // Cas A : Le compte Firebase Auth existe et est actif
        if (authUser && !authUser.disabled) {
          const hasGoogleProvider = (authUser.providerData || []).some(
            (p) => p.providerId === "google.com"
          );
          const continueUrl = buildLoginContinueUrl({ safeOrigin, groupId: resolvedGroupId });
          const resetLink = await generatePasswordResetLinkSafe(authAdmin, cleanEmail, continueUrl);
          const mail = buildPasswordResetEmail({
            locale,
            associationName,
            resetLink,
            hasGoogleProvider
          });

          const sendRes = await sendEmailForAssociation(db, {
            groupId: resolvedGroupId,
            defaultBrevoApiKey,
            to: cleanEmail,
            subject: mail.subject,
            htmlContent: mail.htmlContent,
            textContent: mail.textContent
          });
          if (!sendRes.ok) {
            console.error("requestPasswordResetBrevo - Échec Brevo Cas A :", sendRes.status, sendRes.error);
          }
          return { ok: true };
        }

        // Cas B : Aucun compte Auth, mais adhérent reconnu dans Firestore ou pending_payments
        if (!authUser && (userDocData || pendingData)) {
          const activationUrl = buildActivationSignupUrl({
            safeOrigin,
            email: cleanEmail,
            groupId: resolvedGroupId
          });
          const mail = buildAccountActivationInviteEmail({
            locale,
            associationName,
            activationUrl
          });

          const sendRes = await sendEmailForAssociation(db, {
            groupId: resolvedGroupId,
            defaultBrevoApiKey,
            to: cleanEmail,
            subject: mail.subject,
            htmlContent: mail.htmlContent,
            textContent: mail.textContent
          });
          if (!sendRes.ok) {
            console.error("requestPasswordResetBrevo - Échec Brevo Cas B :", sendRes.status, sendRes.error);
          }
          return { ok: true };
        }

        // Cas C : Inconnu partout (ou compte désactivé) -> zéro appel Brevo
        return { ok: true };
      } catch (err) {
        console.error("requestPasswordResetBrevo - Erreur interne :", err?.message || err);
        return { ok: true };
      }
    }
  );
}

module.exports = { createRequestPasswordResetBrevo };
