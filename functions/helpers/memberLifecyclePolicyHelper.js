/**
 * Politique RBAC serveur & garde anti-escalade pour le Lot 7.1-B (`manageMemberLifecycle`).
 * Garantit l'isolation multi-tenant (`groupId` insensible à la casse), le blocage du sas
 * (`isActiveMemberRecord`), la délégation `permissionsMatrice` + BFS `inheritsFrom`,
 * et la protection stricte des champs d'élévation (`isSystemAdmin`, `role`, `roleOfficiel`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const {
  normalizeToken,
  normalizeGroupId,
  isTransversalSupervisor
} = require("./logisticsLutheriePolicyHelper");

const SECRETARIAT_MATRICE_KEYS = ["secretariat", "export-annu", "gouvernance"];
const MESTRE_MATRICE_KEYS = ["mestre", "mestre-orientation"];

const SECRETARIAT_FALLBACK_KEYWORDS = [
  "secrétaire", "secretaire", "secrétariat", "secretariat",
  "bureau", "direction", "admin", "président", "présidente"
];

const MESTRE_FALLBACK_KEYWORDS = [
  "mestre", "mestra", "mestria", "direction musicale",
  "direction artistique", "direction", "admin", "bureau"
];

/** Normalise une liste d'entrées `permissionsMatrice` en jetons minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => normalizeToken(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM)))
    .filter(Boolean);
}

/** Correspondance sécurisée par mot-clé (anti-faux-positifs `super-admin` et `ca`). */
function matchesKeywordSafe(tagString, keyword) {
  const t = normalizeToken(tagString);
  const kw = normalizeToken(keyword);
  if (!t || !kw) return false;
  if (kw === "admin") {
    if (t.includes("super-admin") || t.includes("superadmin")) return false;
    return ["admin", "administrateur", "administratrice"].includes(t) ||
      t.startsWith("admin ") || t.endsWith(" admin") ||
      t.includes("administrateur") || t.includes("administratrice");
  }
  if (kw === "bureau") {
    if (t === "ca" || t.startsWith("ca ") || t.endsWith(" ca") || t.includes("conseil")) return false;
    return t === "bureau" || t.includes("bureau") ||
      t.includes("président") || t.includes("présidente") || t.includes("présidence");
  }
  return t === kw || t.includes(kw);
}

/** Indique si le profil est Super-Admin ou Administrateur Système global. */
function isSuperAdminOrSystemAdmin(userData) {
  if (!userData || typeof userData !== "object") return false;
  const role = normalizeToken(userData.role);
  return userData.isSystemAdmin === true || role === "super-admin" || role === "superadmin";
}

/** Indique si l'appelant appartient à l'Exécutif autorisé à modifier les rôles système. */
function isExecutiveCaller(callerData) {
  return isTransversalSupervisor(callerData);
}

/** Vérifie que l'appelant est actif (hors sas) et rattaché au `groupId` cible. */
function hasActiveMemberGroupContext(callerData, targetGroupId) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;
  const normTarget = normalizeGroupId(targetGroupId);
  const normCaller = normalizeGroupId(callerData.groupId);
  return Boolean(normTarget && normCaller && normCaller === normTarget);
}

/** Évalue un groupe de clés `permissionsMatrice` avec repli drapeau/mots-clés hors matrice restreinte. */
function evaluateScopedDelegation({ callerData, callerTags, matrice, keys, flagKey, keywords }) {
  const configuredTags = keys.flatMap((key) => normalizeMatriceTags(matrice?.[key]));
  if (configuredTags.length > 0) {
    return configuredTags.some((entry) => callerTags.includes(entry));
  }
  if (flagKey && callerData[flagKey] === true) {
    return true;
  }
  return callerTags.some((tag) => keywords.some((kw) => matchesKeywordSafe(tag, kw)));
}

/**
 * Évalue les droits de validation 1 clic, gestion des fiches membres et gestion des étiquettes.
 */
function canManageMembersOrTags({ callerData, assocData = {}, targetGroupId } = {}) {
  if (!hasActiveMemberGroupContext(callerData, targetGroupId || callerData?.groupId)) {
    return false;
  }
  if (isTransversalSupervisor(callerData)) {
    return true;
  }

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = assocData?.permissionsMatrice || {};

  const viaSecretariat = evaluateScopedDelegation({
    callerData,
    callerTags,
    matrice,
    keys: SECRETARIAT_MATRICE_KEYS,
    flagKey: "hasAccessSecretariat",
    keywords: SECRETARIAT_FALLBACK_KEYWORDS
  });
  if (viaSecretariat) return true;

  return evaluateScopedDelegation({
    callerData,
    callerTags,
    matrice,
    keys: MESTRE_MATRICE_KEYS,
    flagKey: "hasAccessMestre",
    keywords: MESTRE_FALLBACK_KEYWORDS
  });
}

/**
 * Évalue les droits d'affectation artistique / Casting (Mestria ou Exécutif).
 */
function canManageMemberCasting({ callerData, assocData = {}, targetGroupId } = {}) {
  if (!hasActiveMemberGroupContext(callerData, targetGroupId || callerData?.groupId)) {
    return false;
  }
  if (isTransversalSupervisor(callerData)) {
    return true;
  }

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = assocData?.permissionsMatrice || {};

  return evaluateScopedDelegation({
    callerData,
    callerTags,
    matrice,
    keys: MESTRE_MATRICE_KEYS,
    flagKey: "hasAccessMestre",
    keywords: MESTRE_FALLBACK_KEYWORDS
  });
}

/**
 * Garde anti-escalade stricte sur les mutations de profil membre :
 * - Seul `isSystemAdmin` ou `super-admin` peut écrire `isSystemAdmin` ou modifier/promouvoir un `super-admin`.
 * - Seul l'Exécutif peut modifier `role` ou `roleOfficiel`.
 */
function assertAntiEscalation({ callerData, targetData = null, patch = {} } = {}) {
  const callerIsSuper = isSuperAdminOrSystemAdmin(callerData);
  const callerIsExec = isExecutiveCaller(callerData);

  if (targetData && isSuperAdminOrSystemAdmin(targetData) && !callerIsSuper) {
    throw new HttpsError("permission-denied", "Seul un Super-Admin peut modifier un compte Super-Admin.");
  }

  if (Object.prototype.hasOwnProperty.call(patch, "isSystemAdmin") && !callerIsSuper) {
    throw new HttpsError("permission-denied", "Modification du privilège isSystemAdmin strictement interdite.");
  }

  if (Object.prototype.hasOwnProperty.call(patch, "role")) {
    const nextRole = normalizeToken(patch.role);
    const prevRole = normalizeToken(targetData?.role || "membre");
    if (["super-admin", "superadmin"].includes(nextRole) && !callerIsSuper) {
      throw new HttpsError("permission-denied", "Promotion vers super-admin réservée aux Super-Admins.");
    }
    if (nextRole !== prevRole && !callerIsExec) {
      throw new HttpsError("permission-denied", "Seul l'Exécutif peut modifier le rôle d'un membre.");
    }
  }

  if (Object.prototype.hasOwnProperty.call(patch, "roleOfficiel")) {
    const nextOfficial = normalizeToken(patch.roleOfficiel);
    const prevOfficial = normalizeToken(targetData?.roleOfficiel || "");
    if (nextOfficial !== prevOfficial && !callerIsExec) {
      throw new HttpsError("permission-denied", "Seul l'Exécutif peut modifier le rôle officiel d'un membre.");
    }
  }
}

module.exports = {
  isSuperAdminOrSystemAdmin,
  isExecutiveCaller,
  hasActiveMemberGroupContext,
  canManageMembersOrTags,
  canManageMemberCasting,
  assertAntiEscalation
};
