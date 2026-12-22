/**
 * Garde-fous de sécurité serveur pour l'envoi d'e-mails associatifs (`sendAssociationEmail`, `sendContractEmail`).
 * Vérification Bearer ID Token, RBAC multi-tenant (`permissionsMatrice` + `inheritsFrom`),
 * échappement HTML et plafond strict sur les pièces jointes Base64.
 */

const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");

const MAX_ATTACHMENTS_RAW_BYTES = 10 * 1024 * 1024;
const MAX_ATTACHMENTS_BASE64_CHARS = 14 * 1024 * 1024;
const EXEC_ROLES = ["admin", "mestre", "bureau", "president", "président", "presidente", "présidente"];

const POLE_KEYWORDS = {
  diffusion: ["diffusion", "booking", "production", "programmation", "communication"],
  secretariat: ["secrétaire", "secretaire", "secrétariat", "secretariat", "comptes-rendus"],
  tresorerie: ["trésorier", "tresorier", "trésorière", "tresoriere", "trésorerie", "tresorerie", "finance", "comptable"],
  studio: ["studio", "communication", "newsletter", "vitrine", "webmaster"],
  agenda: ["agenda", "événements", "evenements"]
};

const POLE_TABS = {
  diffusion: ["gigs-pipeline"],
  secretariat: ["secretariat-documents", "export-annu"],
  tresorerie: ["dashboard-finance", "events-finances"],
  studio: ["studio-communication", "newsletter", "annonces-publish", "annonces"],
  agenda: ["studio-events"]
};

/** Normalise une chaîne en minuscules sans accents pour comparaison RBAC. */
function foldRbacToken(val) {
  return String(val || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** Échappe les caractères spéciaux HTML. */
function escapeHtml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Convertit un texte brut en HTML échappé avec `<br/>`. */
function sanitizeTextToHtml(text) {
  return escapeHtml(String(text || "")).replace(/\r?\n/g, "<br/>");
}

/** Valide la taille cumulée des pièces jointes Base64 (plafond 10 Mo décodés / 14 Mo Base64). */
function validateAttachmentsSize(attachments) {
  if (!attachments) return { ok: true, totalBase64: 0, totalBytes: 0 };
  if (!Array.isArray(attachments)) return { ok: false, status: 400, error: "Format de pièces jointes invalide." };
  let totalBase64 = 0;
  let totalBytes = 0;
  for (const att of attachments) {
    const raw = typeof att?.content === "string" ? att.content.trim() : "";
    totalBase64 += raw.length;
    totalBytes += Math.floor((raw.length * 3) / 4);
    if (totalBase64 > MAX_ATTACHMENTS_BASE64_CHARS || totalBytes > MAX_ATTACHMENTS_RAW_BYTES) {
      return { ok: false, status: 413, error: "Pièces jointes trop volumineuses (max 10 Mo décodés / 14 Mo Base64)." };
    }
  }
  return { ok: true, totalBase64, totalBytes };
}

/** Vérifie qu'un profil membre est actif (hors archivé, suspendu ou sas d'attente `isNew` / `pending`). */
function isActiveMemberRecord(u) {
  if (!u || typeof u !== "object" || u.isArchived === true || u.archived === true) return false;
  const sa = String(u.statutActuel || "active").toLowerCase().trim();
  const st = String(u.statut || "active").toLowerCase().trim();
  const s = String(u.status || "active").toLowerCase().trim();
  if (["archived", "inactive", "suspendu", "pending"].includes(sa)) return false;
  if (["archive", "suspendu"].includes(st) || ["archived", "inactive", "pending"].includes(s)) return false;
  return u.isNew !== true && u.pending !== true;
}

/** Vérifie l'en-tête HTTP `Authorization: Bearer <Firebase ID Token>`. */
async function verifyBearerAuthHeader(authAdmin, req) {
  const header = req?.headers?.authorization || req?.headers?.Authorization || "";
  if (typeof header !== "string" || !header.startsWith("Bearer ")) {
    return { ok: false, status: 401, error: "Authentification requise (en-tête Bearer manquant)." };
  }
  const token = header.slice(7).trim();
  if (!token) return { ok: false, status: 401, error: "Jeton d'authentification vide." };
  try {
    const decoded = await authAdmin.verifyIdToken(token);
    if (!decoded?.uid) return { ok: false, status: 401, error: "Jeton d'authentification invalide." };
    return { ok: true, uid: decoded.uid, decoded };
  } catch {
    return { ok: false, status: 401, error: "Jeton d'authentification expiré ou invalide." };
  }
}

/** Vérifie l'appartenance active au `groupId` et l'habilitation d'envoi d'e-mails associatifs. */
async function authorizeGroupEmailSender({ db, uid, groupId, allowedPoles = ["diffusion", "secretariat", "tresorerie", "studio"] }) {
  if (!uid) return { ok: false, status: 401, error: "Utilisateur non authentifié." };
  const cleanGroup = String(groupId || "").trim();
  const userSnap = await db.collection("users").doc(uid).get();
  if (!userSnap.exists) return { ok: false, status: 403, error: "Profil utilisateur introuvable." };

  const callerData = userSnap.data() || {};
  const callerRole = String(callerData.role || "").toLowerCase().trim();
  if (callerData.isSystemAdmin === true || ["super-admin", "superadmin"].includes(callerRole)) {
    const assocSnap = cleanGroup ? await db.collection("associations").doc(cleanGroup).get() : null;
    return { ok: true, callerData, assocData: assocSnap?.exists ? assocSnap.data() : {} };
  }
  if (!isActiveMemberRecord(callerData)) {
    return { ok: false, status: 403, error: "Compte inactif, archivé ou en attente de validation." };
  }
  const callerGroup = String(callerData.groupId || "").toLowerCase().trim();
  if (!cleanGroup || !callerGroup || callerGroup !== cleanGroup.toLowerCase()) {
    return { ok: false, status: 403, error: "Accès refusé : association cible non autorisée." };
  }

  let assocSnap = await db.collection("associations").doc(cleanGroup).get();
  if (!assocSnap.exists && cleanGroup.toLowerCase() !== cleanGroup) {
    assocSnap = await db.collection("associations").doc(cleanGroup.toLowerCase()).get();
  }
  const assocData = assocSnap.exists ? (assocSnap.data() || {}) : {};
  const roleOff = String(callerData.roleOfficiel || "").toLowerCase().trim();
  if (EXEC_ROLES.includes(callerRole) || EXEC_ROLES.includes(roleOff)) {
    return { ok: true, callerData, assocData };
  }

  const assocTags = assocData.tagsDisponibles || assocData.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const foldedCallerTags = new Set(callerTags.map(foldRbacToken).filter(Boolean));
  const matrice = assocData.permissionsMatrice;
  if (matrice && typeof matrice === "object") {
    const norm = (arr) => (Array.isArray(arr) ? arr : []).flatMap((t) => {
      const keys = typeof t === "string" ? [t] : [t?.id, t?.nomF, t?.nomM, t?.name];
      return keys.map(foldRbacToken).filter(Boolean);
    });
    for (const pole of allowedPoles) {
      const allowedTags = [...norm(matrice[pole]), ...(POLE_TABS[pole] || []).flatMap((tab) => norm(matrice[tab]))];
      if (allowedTags.some((tag) => foldedCallerTags.has(tag))) {
        return { ok: true, callerData, assocData };
      }
    }
  }

  const kwSet = new Set(["bureau", "direction", "admin", "président", "présidente", "mestre"]);
  allowedPoles.forEach((pole) => (POLE_KEYWORDS[pole] || []).forEach((kw) => kwSet.add(kw)));
  const kwArr = Array.from(kwSet);
  if (callerTags.some((ut) => kwArr.some((kw) => ut === kw || ut.includes(kw)))) {
    return { ok: true, callerData, assocData };
  }
  return { ok: false, status: 403, error: "Droits insuffisants pour expédier des e-mails associatifs." };
}

module.exports = {
  MAX_ATTACHMENTS_RAW_BYTES,
  MAX_ATTACHMENTS_BASE64_CHARS,
  escapeHtml,
  sanitizeTextToHtml,
  validateAttachmentsSize,
  isActiveMemberRecord,
  verifyBearerAuthHeader,
  authorizeGroupEmailSender
};
