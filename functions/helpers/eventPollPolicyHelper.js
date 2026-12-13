/**
 * Politique RBAC Piste A unifiée pour les sondages Agenda
 * (`pupitre_dispatch` : Mestria & Exécutif ; `single_winner` : Exécutif, Secrétariat, Agenda & règle stricte CA).
 */

const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { normalizeGroupId } = require("./eventLogisticsAccessHelper");

const MESTRE_EXEC_ROLES = [
  "super-admin", "superadmin", "admin", "mestre", "bureau",
  "president", "président", "presidente", "présidente"
];

const SINGLE_WINNER_EXEC_ROLES = [...MESTRE_EXEC_ROLES, "secretaire", "secrétaire"];

const MESTRE_MATRICE_KEYS = ["mestre", "mestre-events", "mestre-orientation"];
const AGENDA_MATRICE_KEYS = ["agenda", "studio-events", "mestre-events", "events"];
const REUNION_MATRICE_KEYS = ["reunion-manager"];

const MESTRE_FALLBACK_KEYWORDS = [
  "mestre", "mestria", "direction", "artistique", "scène", "scene", "chef de pupitre"
];

const AGENDA_FALLBACK_KEYWORDS = [
  "bureau", "président", "présidente", "présidence", "admin", "direction",
  "secrétaire", "secretaire", "secrétariat", "secretariat", "mestre", "mestria", "agenda"
];

/** Normalise une entrée de `permissionsMatrice` en tableau de chaînes minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => String(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM || "")).toLowerCase().trim())
    .filter(Boolean);
}

/** Indique si un libellé de badge désigne le Conseil d'Administration (CA) sans faux positif. */
function isCaOnlyTag(tagString) {
  const t = String(tagString || "").toLowerCase().trim();
  if (!t) return false;
  if (["ca", "c.a", "c.a.", "conseil d'administration", "administrateur ca", "membre ca"].includes(t)) {
    return true;
  }
  return /(?:^|[\s/_-])ca(?:$|[\s/_-])/i.test(t);
}

/** Correspondance par mot-clé sécurisée (anti-faux-positif `super-admin` / `ca`). */
function matchesKeywordSafe(tagString, keyword) {
  const t = String(tagString || "").toLowerCase().trim();
  const kw = String(keyword || "").toLowerCase().trim();
  if (!t || !kw) return false;
  if (kw === "admin") {
    if (t.includes("super-admin") || t.includes("superadmin")) return false;
    return ["admin", "administrateur", "administratrice"].includes(t) || t.startsWith("admin ") || t.endsWith(" admin");
  }
  if (kw === "bureau") {
    if (isCaOnlyTag(t)) return false;
    return t === "bureau" || t.includes("bureau") || t.includes("président") || t.includes("présidente");
  }
  return t === kw || t.includes(kw);
}

/** Extrait les tags normalisés sans promouvoir un rôle `secretaire` pur en `bureau`. */
function collectSafeCallerTags(callerData, assocData) {
  const role = String(callerData?.role || "").toLowerCase().trim();
  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const rawCaller = role === "secretaire" || role === "secrétaire"
    ? { ...callerData, role: "membre" }
    : callerData;
  return extractNormalizedCallerTagStrings(rawCaller, assocTags);
}

/** Vérifie si le rôle ou un badge effectif figure dans les clés de la matrice. */
function matchesAnyMatriceKey(matrice, keys, role, callerTags) {
  const allowed = keys.flatMap((key) => normalizeMatriceTags(matrice?.[key]));
  if (allowed.length === 0) return { restricted: false, matched: false };
  const matched =
    allowed.includes("all") ||
    (Boolean(role) && allowed.includes(role)) ||
    allowed.some((entry) => callerTags.includes(entry));
  return { restricted: true, matched };
}

/**
 * Évalue l'autorisation RBAC Piste A de gestion (validation, relance, suppression)
 * d'un sondage Agenda côté serveur.
 */
function canCallerManagePoll({ callerData, assocData = {}, pollMode = "single_winner", eventType = "", eventGroupId = null }) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;

  const cleanEventGroup = normalizeGroupId(eventGroupId);
  if (cleanEventGroup && normalizeGroupId(callerData.groupId) !== cleanEventGroup) {
    return false;
  }

  const role = String(callerData.role || "").toLowerCase().trim();
  const matrice = assocData?.permissionsMatrice;
  const callerTags = collectSafeCallerTags(callerData, assocData);

  // Cas 1 : Sondage d'atelier musical par pupitre (Mestria & Exécutif uniquement)
  if (pollMode === "pupitre_dispatch") {
    if (MESTRE_EXEC_ROLES.includes(role)) return true;
    const mestreMatrice = matchesAnyMatriceKey(matrice, MESTRE_MATRICE_KEYS, role, callerTags);
    if (mestreMatrice.matched) return true;
    if (mestreMatrice.restricted) return false;
    return callerTags.some((tag) => MESTRE_FALLBACK_KEYWORDS.some((kw) => matchesKeywordSafe(tag, kw)));
  }

  // Cas 2 : Sondage standard (`single_winner`) avec règle stricte CA
  if (SINGLE_WINNER_EXEC_ROLES.includes(role)) return true;

  const isReunion = String(eventType || "").toLowerCase().trim() === "reunion";
  const isCaRole = role === "ca";
  const nonCaTags = callerTags.filter((tag) => !isCaOnlyTag(tag));
  const effectiveRole = isReunion || !isCaRole ? role : "";
  const effectiveTags = isReunion ? callerTags : nonCaTags;

  const agendaMatrice = matchesAnyMatriceKey(matrice, AGENDA_MATRICE_KEYS, effectiveRole, effectiveTags);
  if (agendaMatrice.matched) return true;

  if (isReunion) {
    const reunionMatrice = matchesAnyMatriceKey(matrice, REUNION_MATRICE_KEYS, role, callerTags);
    if (reunionMatrice.matched) return true;
    if (!reunionMatrice.restricted && (isCaRole || callerTags.some(isCaOnlyTag))) return true;
  }

  if (agendaMatrice.restricted) return false;
  return nonCaTags.some((tag) => AGENDA_FALLBACK_KEYWORDS.some((kw) => matchesKeywordSafe(tag, kw)));
}

/** Vérifie qu'un membre actif du même groupe peut réclamer l'alerte quorum 100 % pupitre. */
function canCallerClaimPollQuorum({ callerData, eventGroupId = null }) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;
  const cleanEventGroup = normalizeGroupId(eventGroupId);
  return Boolean(cleanEventGroup) && normalizeGroupId(callerData.groupId) === cleanEventGroup;
}

/** Construit la clé Firestore sûre de déduplication d'alerte 100 % pupitre. */
function buildPupitreNotifiedFieldKey(pupitre = "") {
  const slug = String(pupitre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "_")
    .toLowerCase();
  return `pollFullPupitreNotified_${slug}`;
}

/** Normalise la politique hors-pupitre ('reconfirm' | 'strict'). */
function normalizeWorkshopPolicy(rawPolicy) {
  return rawPolicy === "strict" ? "strict" : "reconfirm";
}

module.exports = {
  canCallerManagePoll,
  canCallerClaimPollQuorum,
  buildPupitreNotifiedFieldKey,
  normalizeWorkshopPolicy,
  isCaOnlyTag
};
