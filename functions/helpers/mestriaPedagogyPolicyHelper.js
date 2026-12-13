/**
 * Politique RBAC serveur cloisonnée pour le Lot 7.2 (`manageMestriaPedagogy`).
 * Sépare strictement le Pôle `mestre` (Direction Artistique / Répertoire / Catégories / Mot du Mestre)
 * du Pôle `pedagogie` (Cockpit, Quiz, Leurres, Signaux, Bloc-notes, Aisance),
 * avec délégation `permissionsMatrice` + BFS `inheritsFrom`, isolation `groupId`
 * et blocage strict du sas (`isActiveMemberRecord`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const {
  normalizeToken,
  normalizeGroupId,
  isTransversalSupervisor
} = require("./logisticsLutheriePolicyHelper");

const MESTRE_DEFAULT_TAB_KEYS = [
  "mestre-repertoire",
  "mestre-orientation",
  "mestre-categories",
  "mestre-mot-mestre",
  "mestre-sequenceur"
];

const PEDAGOGY_DEFAULT_TAB_KEYS = [
  "mestre-pedagogy-dashboard",
  "mestre-pedagogy-qcm",
  "mestre-sante-troupe",
  "mestre-workshops"
];

const MESTRE_FALLBACK_KEYWORDS = [
  "mestre",
  "mestria",
  "direction",
  "artistique",
  "scène",
  "scene",
  "chef de pupitre"
];

const PEDAGOGY_FALLBACK_KEYWORDS = [
  "mestre",
  "pédagogie",
  "pedagogie",
  "direction"
];

/** Normalise une entrée `permissionsMatrice` en jetons minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => normalizeToken(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM)))
    .filter(Boolean);
}

/** Correspondance sécurisée par mot-clé (anti-faux-positif `super-admin` / `ca`). */
function matchesKeywordSafe(tagString, keyword) {
  const t = normalizeToken(tagString);
  const kw = normalizeToken(keyword);
  if (!t || !kw) return false;
  if (kw === "admin") {
    if (t.includes("super-admin") || t.includes("superadmin")) return false;
    return t === "admin" || t.includes("administrateur") || t.includes("administratrice");
  }
  return t === kw || t.includes(kw);
}

/** Vérifie que l'appelant est actif (hors sas) et rattaché au `groupId` cible. */
function hasActivePedagogyGroupContext(callerData, targetGroupId) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;
  const normTarget = normalizeGroupId(targetGroupId);
  const normCaller = normalizeGroupId(callerData.groupId);
  return Boolean(normTarget && normCaller && normCaller === normTarget);
}

/** Évalue l'accès à un pôle (`mestre` ou `pedagogie`) via `permissionsMatrice` + BFS `inheritsFrom` + repli. */
function evaluatePoleAccess({ callerData, assocData = {}, targetGroupId, poleKey, tabKeys, flagKey, keywords }) {
  if (!hasActivePedagogyGroupContext(callerData, targetGroupId || callerData?.groupId)) {
    return false;
  }
  if (isTransversalSupervisor(callerData)) {
    return true;
  }

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = assocData?.permissionsMatrice || {};
  const poleTags = normalizeMatriceTags(matrice[poleKey]);
  const scopedTabTags = tabKeys.flatMap((key) => normalizeMatriceTags(matrice[key]));

  if (scopedTabTags.length > 0 && scopedTabTags.some((entry) => callerTags.includes(entry))) {
    return true;
  }
  if (poleTags.length > 0 && poleTags.some((entry) => callerTags.includes(entry))) {
    return true;
  }
  if (poleTags.length > 0 || scopedTabTags.length > 0) {
    return false;
  }
  if (flagKey && callerData[flagKey] === true) {
    return true;
  }
  return callerTags.some((tag) => keywords.some((kw) => matchesKeywordSafe(tag, kw)));
}

/** Accès Pôle `mestre` (direction artistique, répertoire, catégories, mot du Mestre). */
function canAccessMestrePole({ callerData, assocData = {}, targetGroupId, tabId = null } = {}) {
  const tabKeys = tabId ? [tabId] : MESTRE_DEFAULT_TAB_KEYS;
  return evaluatePoleAccess({
    callerData,
    assocData,
    targetGroupId,
    poleKey: "mestre",
    tabKeys,
    flagKey: "hasAccessMestre",
    keywords: MESTRE_FALLBACK_KEYWORDS
  });
}

/** Accès Pôle `pedagogie` (cockpit pédagogique, quiz, leurres, signaux, bloc-notes, aisance). */
function canAccessPedagogyPole({ callerData, assocData = {}, targetGroupId, tabId = null } = {}) {
  const tabKeys = tabId ? [tabId] : PEDAGOGY_DEFAULT_TAB_KEYS;
  return evaluatePoleAccess({
    callerData,
    assocData,
    targetGroupId,
    poleKey: "pedagogie",
    tabKeys,
    flagKey: "hasAccessPedagogie",
    keywords: PEDAGOGY_FALLBACK_KEYWORDS
  });
}

/** Accès partagé Pédagogie ou Mestria pour les actions pédagogiques transversales. */
function canAccessPedagogyOrMestre(params = {}) {
  return canAccessPedagogyPole(params) || canAccessMestrePole(params);
}

/** Résout et charge le document d'association pour le `groupId` cible. */
async function loadTargetAssociation(db, rawGroupId, callerData) {
  const targetGroupId = String(rawGroupId || callerData?.groupId || "").trim();
  if (!targetGroupId) {
    throw new HttpsError("invalid-argument", "Identifiant d'association (groupId) manquant.");
  }
  let assocSnap = await db.collection("associations").doc(targetGroupId).get();
  if (!assocSnap.exists && targetGroupId.toLowerCase() !== targetGroupId) {
    assocSnap = await db.collection("associations").doc(targetGroupId.toLowerCase()).get();
  }
  return {
    targetGroupId,
    assocId: assocSnap.exists ? assocSnap.id : targetGroupId,
    assocData: assocSnap.exists ? (assocSnap.data() || {}) : {}
  };
}

/** Vérifie qu'un document existant appartient strictement au `groupId` cible (sauf `isSystemAdmin`). */
function assertSameGroupDoc(docData, targetGroupId, isSystemAdmin, resourceLabel = "document") {
  if (isSystemAdmin) return;
  const docGroup = normalizeGroupId(docData?.groupId);
  const expectedGroup = normalizeGroupId(targetGroupId);
  if (!docGroup || !expectedGroup || docGroup !== expectedGroup) {
    throw new HttpsError("permission-denied", `Accès cross-tenant refusé sur ce ${resourceLabel}.`);
  }
}

module.exports = {
  MESTRE_DEFAULT_TAB_KEYS,
  PEDAGOGY_DEFAULT_TAB_KEYS,
  hasActivePedagogyGroupContext,
  canAccessMestrePole,
  canAccessPedagogyPole,
  canAccessPedagogyOrMestre,
  loadTargetAssociation,
  assertSameGroupDoc
};
