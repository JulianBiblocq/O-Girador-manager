/**
 * Politique RBAC serveur cloisonnée pour le Lot 6.1-B (Pôle Costumerie & Atelier Couture).
 * Garantit l'isolation stricte multi-tenant (`groupId`), le blocage du sas (`isActiveMemberRecord`),
 * l'exclusion stricte des fuites historiques (`hasAccessLogistique`, badges `logistique`/`lutherie`)
 * et le cloisonnement par `domaine` (`costumerie` / `artisanat`) sur `inventory_supplies` / `workshop_tools`.
 */

const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const {
  normalizeToken,
  normalizeGroupId,
  isTransversalSupervisor
} = require("./logisticsLutheriePolicyHelper");

const COSTUMERIE_KEYWORDS = [
  "costume", "costumes", "costumerie", "costumier", "costumière", "costumiere",
  "couture", "couturier", "couturière", "couturiere", "tailleur",
  "habillage", "vestiaire", "admin", "bureau", "direction"
];

/** Normalise une entrée de `permissionsMatrice` en liste de chaînes minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => normalizeToken(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM)))
    .filter(Boolean);
}

/** Correspondance sécurisée par mot-clé (anti-faux-positif `super-admin` et `ca`). */
function matchesCostumerieKeywordSafe(tagString, keyword) {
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
    return t === "bureau" || t.includes("bureau") || t.includes("président") || t.includes("présidente") || t.includes("présidence");
  }
  return t === kw || t.includes(kw);
}

/** Vérifie que l'appelant est actif (hors sas) et appartient au `groupId` cible. */
function hasActiveWardrobeGroupContext(callerData, targetGroupId) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;
  const normTarget = normalizeGroupId(targetGroupId);
  const normCaller = normalizeGroupId(callerData.groupId);
  return Boolean(normTarget && normCaller && normCaller === normTarget);
}

/**
 * Évalue l'accès cloisonné au pôle `costumerie` (et à l'onglet ciblé le cas échéant).
 * Exclut strictement `hasAccessLogistique`, `logistique` et `lutherie`.
 */
function canAccessCostumerie({ callerData, assocData = {}, targetGroupId, tabId = null } = {}) {
  if (!hasActiveWardrobeGroupContext(callerData, targetGroupId || callerData?.groupId)) {
    return false;
  }
  if (isTransversalSupervisor(callerData)) {
    return true;
  }

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = assocData?.permissionsMatrice;
  const poleTags = normalizeMatriceTags(matrice?.costumerie);
  const tabTags = tabId ? normalizeMatriceTags(matrice?.[tabId]) : [];

  if (tabTags.length > 0 && tabTags.some((entry) => callerTags.includes(entry))) return true;
  if (poleTags.length > 0 && poleTags.some((entry) => callerTags.includes(entry))) return true;
  if (poleTags.length > 0 || tabTags.length > 0) return false;

  if (callerData.hasAccessCostumerie === true) return true;
  return callerTags.some((tag) => COSTUMERIE_KEYWORDS.some((kw) => matchesCostumerieKeywordSafe(tag, kw)));
}

/**
 * Vérifie qu'un document `inventory_supplies` ou `workshop_tools` relève bien de la Costumerie
 * ou de l'Artisanat (`domaine === 'costumerie' || domaine === 'artisanat'`).
 * Rejette tout document `lutherie` ou sans champ `domaine`.
 */
function isAllowedWardrobeDomaine(rawDomaine) {
  const clean = normalizeToken(rawDomaine);
  return clean === "costumerie" || clean === "artisanat";
}

module.exports = {
  COSTUMERIE_KEYWORDS,
  hasActiveWardrobeGroupContext,
  canAccessCostumerie,
  isAllowedWardrobeDomaine
};
