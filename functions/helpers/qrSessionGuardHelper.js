/**
 * Garde de validation serveur pour l'approbation d'une session de connexion QR Code.
 * Vérifie l'état `pending`, l'expiration (expiresAt et/ou fenêtre max 5 min depuis createdAt)
 * et l'éligibilité active du compte approbateur dans Firestore.
 */

const MAX_QR_SESSION_TTL_MS = 5 * 60 * 1000;

function resolveTimestampMs(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value.toMillis === "function") return value.toMillis();
  if (value && typeof value.seconds === "number") return value.seconds * 1000;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Valide l'éligibilité d'une approbation QR Code avant émission du customToken.
 *
 * @param {Object} params Contexte de session et profil approbateur
 * @returns {{ ok: boolean, code?: string, message?: string }}
 */
function validateQrSessionApproval({ sessionData, approverData, nowMs = Date.now(), maxTtlMs = MAX_QR_SESSION_TTL_MS } = {}) {
  if (!sessionData || typeof sessionData !== "object") {
    return { ok: false, code: "not-found", message: "La session QR Code spécifiée est introuvable." };
  }

  if (sessionData.status !== "pending") {
    return {
      ok: false,
      code: "failed-precondition",
      message: "Cette session QR Code n'est plus en attente (déjà utilisée ou expirée)."
    };
  }

  const expiresAtMs = resolveTimestampMs(sessionData.expiresAt);
  if (expiresAtMs !== null && expiresAtMs < nowMs) {
    return {
      ok: false,
      code: "deadline-exceeded",
      message: "La session QR Code a expiré. Veuillez en générer une nouvelle sur votre écran PC."
    };
  }

  const createdAtMs = resolveTimestampMs(sessionData.createdAt);
  if (createdAtMs !== null && nowMs - createdAtMs > maxTtlMs) {
    return {
      ok: false,
      code: "deadline-exceeded",
      message: "La session QR Code a dépassé sa durée de validité maximale (5 minutes)."
    };
  }

  if (!approverData || typeof approverData !== "object") {
    return {
      ok: false,
      code: "permission-denied",
      message: "Profil utilisateur introuvable : approbation QR Code refusée."
    };
  }

  const statutActuel = String(approverData.statutActuel || "").trim().toLowerCase();
  const status = String(approverData.status || "").trim().toLowerCase();

  if (approverData.isNew === true || statutActuel === "pending" || status === "pending") {
    return {
      ok: false,
      code: "permission-denied",
      message: "Un compte en attente de validation ne peut pas approuver une session QR Code."
    };
  }

  if (approverData.isArchived === true || statutActuel === "archived" || status === "archived") {
    return {
      ok: false,
      code: "permission-denied",
      message: "Un compte archivé ou suspendu ne peut pas approuver une session QR Code."
    };
  }

  return { ok: true };
}

module.exports = {
  MAX_QR_SESSION_TTL_MS,
  resolveTimestampMs,
  validateQrSessionApproval
};
