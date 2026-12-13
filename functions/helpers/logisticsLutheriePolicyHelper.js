/**
 * Politique RBAC serveur cloisonnée pour le Lot 6.1-A (Logistique, Lutherie & Actions Adhérent).
 * Garantit l'isolation stricte multi-tenant (`groupId`), le blocage du sas (`isActiveMemberRecord`),
 * la séparation `logistique` vs `lutherie`, le droit dédié `canValidateWorkshopSteps`
 * et le cloisonnement par `domaine` sur `inventory_supplies` / `workshop_tools`.
 */

const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");

const TRANSVERSAL_ROLES = [
  "super-admin", "superadmin", "admin", "mestre", "bureau",
  "president", "président", "presidente", "présidente"
];

const POLE_POLICIES = {
  logistique: {
    flagKey: "hasAccessLogistique",
    keywords: [
      "logistique", "matériel", "materiel", "inventaire", "instruments", "commandes",
      "trésorier", "tresorier", "trésorière", "tresoriere", "admin", "bureau", "direction"
    ]
  },
  lutherie: {
    flagKey: "hasAccessLutherie",
    keywords: ["lutherie", "luthier", "atelier", "artisan", "fabrication", "admin", "bureau", "direction"]
  },
  tresorerie: {
    flagKey: null,
    keywords: [
      "trésorier", "tresorier", "trésorière", "tresoriere", "trésorerie", "tresorerie",
      "comptable", "finance", "admin", "bureau", "direction"
    ]
  }
};

const WORKSHOP_VALIDATOR_KEYWORDS = [
  "maître d'atelier", "maitre d'atelier", "luthier",
  "référent lutherie", "referent lutherie", "artisan"
];

/** Normalise une chaîne de comparaison en minuscule trimmé. */
function normalizeToken(value) {
  return String(value || "").toLowerCase().trim();
}

/** Normalise un identifiant de groupe (`groupId`) pour comparaison insensible à la casse. */
function normalizeGroupId(value) {
  return normalizeToken(value);
}

/** Normalise une entrée de `permissionsMatrice` en liste de chaînes minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => normalizeToken(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM)))
    .filter(Boolean);
}

/** Correspondance sécurisée par mot-clé (anti-faux-positif `super-admin` et `ca`). */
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
    return t === "bureau" || t.includes("bureau") || t.includes("président") || t.includes("présidente") || t.includes("présidence");
  }
  return t === kw || t.includes(kw);
}

/** Vérifie si l'appelant dispose d'un rôle de supervision transversale. */
function isTransversalSupervisor(callerData) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  const role = normalizeToken(callerData.role);
  const officialRole = normalizeToken(callerData.roleOfficiel);
  return TRANSVERSAL_ROLES.includes(role) || TRANSVERSAL_ROLES.includes(officialRole);
}

/** Vérifie que l'appelant est actif (hors sas) et appartient au `groupId` cible. */
function hasActiveGroupContext(callerData, targetGroupId) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;
  const normTarget = normalizeGroupId(targetGroupId);
  const normCaller = normalizeGroupId(callerData.groupId);
  return Boolean(normTarget && normCaller && normCaller === normTarget);
}

/** Évalue l'accès à un pôle ou onglet via `permissionsMatrice` + BFS `inheritsFrom` + repli. */
function evaluatePolePolicy({ callerData, assocData = {}, targetGroupId, poleKey, tabKeys = [] }) {
  const policy = POLE_POLICIES[poleKey];
  if (!policy || !hasActiveGroupContext(callerData, targetGroupId || callerData?.groupId)) return false;
  if (isTransversalSupervisor(callerData)) return true;

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = assocData?.permissionsMatrice;
  const poleTags = normalizeMatriceTags(matrice?.[poleKey]);
  const tabTags = tabKeys.flatMap((key) => normalizeMatriceTags(matrice?.[key]));

  if (tabTags.length > 0 && tabTags.some((entry) => callerTags.includes(entry))) return true;
  if (poleTags.length > 0 && poleTags.some((entry) => callerTags.includes(entry))) return true;
  if (poleTags.length > 0 || tabTags.length > 0) return false;
  if (policy.flagKey && callerData[policy.flagKey] === true) return true;
  return callerTags.some((tag) => policy.keywords.some((kw) => matchesKeywordSafe(tag, kw)));
}

/** Accès cloisonné au pôle Logistique (et à l'onglet ciblé le cas échéant). */
function canAccessLogistics(params = {}) {
  const tabId = params.tabId || null;
  const tabKeys = tabId === "orders" || tabId === "orders-manager"
    ? ["orders", "orders-manager"]
    : (tabId ? [tabId] : []);
  return evaluatePolePolicy({ ...params, poleKey: "logistique", tabKeys });
}

/** Accès Trésorerie dédié à l'encaissement d'une commande (`mark_order_paid`). */
function canAccessTreasuryForOrderPayment(params = {}) {
  return evaluatePolePolicy({
    ...params,
    poleKey: "tresorerie",
    tabKeys: ["dashboard-finance", "operations-diverses"]
  });
}

/** Accès cloisonné au pôle Lutherie (excluant strictement `logistique` et `matériel`). */
function canAccessLutherie(params = {}) {
  const tabKeys = params.tabId ? [params.tabId] : [];
  return evaluatePolePolicy({ ...params, poleKey: "lutherie", tabKeys });
}

/** Accès dédié à la validation / demande de retouche d'une étape d'atelier (`canValidateWorkshopSteps`). */
function canValidateWorkshopStep({ callerData, assocData = {}, targetGroupId = null } = {}) {
  if (!hasActiveGroupContext(callerData, targetGroupId || callerData?.groupId)) return false;
  if (isTransversalSupervisor(callerData)) return true;

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const configuredTags = normalizeMatriceTags(assocData?.permissionsMatrice?.canValidateWorkshopSteps);
  if (configuredTags.length > 0) {
    return configuredTags.some((entry) => callerTags.includes(entry));
  }
  return callerTags.some((tag) => WORKSHOP_VALIDATOR_KEYWORDS.some((kw) => matchesKeywordSafe(tag, kw)));
}

/** Autorise tout membre actif éligible du même `groupId` pour les 3 actions adhérent matériel/établi. */
function canExecuteMemberMaterialAction({ callerData, targetGroupId } = {}) {
  return hasActiveGroupContext(callerData, targetGroupId);
}

/** Vérifie qu'un document `inventory_supplies` ou `workshop_tools` relève de la Lutherie (hors `costumerie`/`artisanat`). */
function isAllowedLutherieDomaine(rawDomaine) {
  const clean = normalizeToken(rawDomaine);
  return clean !== "costumerie" && clean !== "artisanat";
}

module.exports = {
  normalizeToken,
  normalizeGroupId,
  isTransversalSupervisor,
  canAccessLogistics,
  canAccessTreasuryForOrderPayment,
  canAccessLutherie,
  canValidateWorkshopStep,
  canExecuteMemberMaterialAction,
  isAllowedLutherieDomaine
};
