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
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { sendEmailForAssociation, normalizeBrevoApiKey } = require("../emails/brevoTransactional");
const {
  resolveSafeOrigin,
  buildLoginContinueUrl,
  generatePasswordResetLinkSafe
} = require("./memberAccessAuthHelper");
const {
  normalizeLocale,
  buildPasswordResetEmail
} = require("./passwordResetTemplates");
const {
  resolveMemberContextForReset,
  provisionAuthAccountForReset
} = require("./memberResetResolverHelper");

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

const EMAIL_UNAVAILABLE_MSG = "Service d'envoi d'e-mails temporairement indisponible.";

/**
 * Envoie un lien officiel de réinitialisation Firebase Auth via Brevo
 * avec repli plateforme O Girador et erreur explicite en cas d'échec transport.
 */
async function sendResetLinkEmailOrThrow({
  db,
  authAdmin,
  cleanEmail,
  safeOrigin,
  resolvedGroupId,
  associationName,
  locale,
  hasGoogleProvider,
  defaultBrevoApiKey,
  caseLabel
}) {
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
    textContent: mail.textContent,
    fallbackToPlatform: true
  });

  if (!sendRes.ok) {
    console.error(`requestPasswordResetBrevo - Échec Brevo ${caseLabel} :`, {
      status: sendRes.status,
      error: sendRes.error,
      groupId: resolvedGroupId,
      usedPlatformFallback: Boolean(sendRes.usedPlatformFallback)
    });
    throw new HttpsError("unavailable", EMAIL_UNAVAILABLE_MSG);
  }
}

function createRequestPasswordResetBrevo(brevoApiKeySecret) {
  return onCall(
    { cors: true, invoker: "public", secrets: [brevoApiKeySecret] },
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
          await resolveMemberContextForReset(db, { authUser, cleanEmail, requestedGroupId });

        const defaultBrevoApiKey = normalizeBrevoApiKey(brevoApiKeySecret.value());
        if (!defaultBrevoApiKey) {
          console.error("requestPasswordResetBrevo - Secret BREVO_API_KEY manquant.");
          throw new HttpsError("unavailable", EMAIL_UNAVAILABLE_MSG);
        }

        // Cas A : Le compte Firebase Auth existe et est actif
        if (authUser && !authUser.disabled) {
          const hasGoogleProvider = (authUser.providerData || []).some(
            (p) => p.providerId === "google.com"
          );
          await sendResetLinkEmailOrThrow({
            db,
            authAdmin,
            cleanEmail,
            safeOrigin,
            resolvedGroupId,
            associationName,
            locale,
            hasGoogleProvider,
            defaultBrevoApiKey,
            caseLabel: "Cas A"
          });
          return { ok: true };
        }

        // Cas B : Aucun compte Auth, mais membre actif dans users ou paiement valide dans pending_payments
        // -> Provisionnement Auth à la volée + lien direct de réinitialisation via Brevo
        if (!authUser && (userDocData || pendingData)) {
          const { user: provisionedUser } = await provisionAuthAccountForReset(authAdmin, {
            cleanEmail,
            userDocData,
            pendingData
          });
          if (!provisionedUser) {
            return { ok: true };
          }
          const hasGoogleProvider = (provisionedUser.providerData || []).some(
            (p) => p.providerId === "google.com"
          );
          await sendResetLinkEmailOrThrow({
            db,
            authAdmin,
            cleanEmail,
            safeOrigin,
            resolvedGroupId,
            associationName,
            locale,
            hasGoogleProvider,
            defaultBrevoApiKey,
            caseLabel: "Cas B"
          });
          return { ok: true };
        }

        // Cas C : Inconnu partout (ou compte désactivé / profil archivé uniquement) -> zéro appel Brevo
        return { ok: true };
      } catch (err) {
        if (err instanceof HttpsError) {
          throw err;
        }
        console.error("requestPasswordResetBrevo - Erreur interne :", err?.message || err);
        return { ok: true };
      }
    }
  );
}

module.exports = { createRequestPasswordResetBrevo };
