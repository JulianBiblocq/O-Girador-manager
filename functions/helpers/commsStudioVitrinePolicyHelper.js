/**
 * Politique RBAC serveur cloisonnée pour le Lot 8.1 (`manageCommsStudioVitrine`).
 * Couvre 4 périmètres isolés par `groupId` avec délégation `permissionsMatrice` + BFS `inheritsFrom`,
 * supervision transversale et blocage strict du sas (`isActiveMemberRecord`) :
 * - Salons Porte-Voix (`forum_channels`)
 * - Varal (`documents` par pôle/catégorie)
 * - Studio (`associations/{groupId}` champs Studio en liste blanche)
 * - Vitrine Admin (`associations/{groupId}` champs Vitrine en liste blanche)
 */

const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const {
  normalizeToken,
  normalizeGroupId,
  isTransversalSupervisor
} = require("./logisticsLutheriePolicyHelper");
const { loadTargetAssociation, assertSameGroupDoc } = require("./mestriaPedagogyPolicyHelper");

const FORUM_MATRICE_KEYS = ["forum", "secretariat", "config-comms", "forum-channels"];
const FORUM_FALLBACK_KEYWORDS = [
  "modérateur", "moderateur", "porte-voix", "portevoix",
  "secrétaire", "secretaire", "secrétariat", "secretariat", "communication"
];

const STUDIO_MATRICE_KEYS = ["studio", "studio-social", "studio-lexique", "studio-communication", "newsletter"];
const STUDIO_FALLBACK_KEYWORDS = ["studio", "communication", "newsletter"];

const VITRINE_MATRICE_KEYS = [
  "vitrine", "vitrine-general", "vitrine-apparence", "vitrine-contenu",
  "vitrine-galerie", "vitrine-pro", "vitrine-formules", "public-theme"
];
const VITRINE_FALLBACK_KEYWORDS = ["vitrine", "webmaster", "communication"];

const VARAL_POLE_SCOPES = {
  costumerie: {
    matriceKeys: ["costumerie", "varal-costumerie", "varal-manager"],
    keywords: ["costumerie", "costume", "costumes", "costumière", "costumiere", "couture", "couturier", "vestiaire", "habillage"]
  },
  lutherie: {
    matriceKeys: ["lutherie", "varal-lutherie", "varal-manager"],
    keywords: ["lutherie", "luthier", "atelier", "artisan", "fabrication"]
  },
  studio: {
    matriceKeys: ["studio", "varal-photos", "varal-manager"],
    keywords: ["studio", "communication", "photo", "photos", "média", "media"]
  },
  secretariat: {
    matriceKeys: ["secretariat", "varal-secretariat", "gouvernance", "ca-documents", "varal-manager"],
    keywords: ["secrétaire", "secretaire", "secrétariat", "secretariat", "gouvernance", "ca", "conseil"]
  },
  pedagogie: {
    matriceKeys: ["pedagogie", "mestre", "varal-manager"],
    keywords: ["pédagogie", "pedagogie", "mestre", "mestria", "direction", "artistique"]
  },
  general: {
    matriceKeys: ["varal-manager", "pedagogie", "mestre", "secretariat", "studio", "gouvernance"],
    keywords: ["pédagogie", "pedagogie", "mestre", "secrétariat", "secretariat", "studio", "communication", "gouvernance"]
  }
};

/** Normalise une liste de tags dans `permissionsMatrice`. */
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
  if (kw === "ca") {
    return t === "ca" || t === "c.a" || t === "c.a." || /(?:^|[\s/_-])ca(?:$|[\s/_-])/i.test(t);
  }
  return t === kw || t.includes(kw);
}

/** Vérifie que l'appelant est actif (hors sas) et rattaché au `groupId` cible. */
function hasActiveCommsGroupContext(callerData, targetGroupId) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;
  const normTarget = normalizeGroupId(targetGroupId);
  const normCaller = normalizeGroupId(callerData.groupId);
  return Boolean(normTarget && normCaller && normCaller === normTarget);
}

/** Évalue l'accès à un périmètre via Supervision, `permissionsMatrice` + BFS `inheritsFrom` ou tags de repli. */
function evaluateScopedAccess({ callerData, assocData = {}, targetGroupId, matriceKeys = [], fallbackKeywords = [] }) {
  if (!hasActiveCommsGroupContext(callerData, targetGroupId || callerData?.groupId)) return false;
  if (isTransversalSupervisor(callerData)) return true;

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = assocData?.permissionsMatrice || {};
  const allowed = matriceKeys.flatMap((key) => normalizeMatriceTags(matrice[key]));

  if (allowed.length > 0) {
    return allowed.includes("all") || allowed.some((entry) => callerTags.includes(entry));
  }
  return callerTags.some((tag) => fallbackKeywords.some((kw) => matchesKeywordSafe(tag, kw)));
}

/** Résout le pôle Varal cible à partir des métadonnées d'un document (`type`, `categoryId`, `thematiqueFabrication`). */
function resolveVaralDocumentPole(docContext = {}) {
  const type = normalizeToken(docContext.type || docContext.typeDoc);
  const cat = normalizeToken(docContext.categoryId || docContext.categorie);
  const themeFab = normalizeToken(docContext.thematiqueFabrication);
  const explicitPole = normalizeToken(docContext.poleId || docContext.pole);

  if (explicitPole && VARAL_POLE_SCOPES[explicitPole]) return explicitPole;
  if (themeFab === "costumerie" || /costum|patron|coutur|habill|vestiair/.test(cat)) return "costumerie";
  if (type === "fabrication" || themeFab === "lutherie" || /luther|fabricat|atelier/.test(cat)) return "lutherie";
  if (/photo|media|média|album|studio/.test(cat)) return "studio";
  if (/comptesrendus|administ|secretar|gouvern|statut|pv/.test(cat)) return "secretariat";
  if (type === "song" || type === "culture_fiche" || /toada|cultur|tutoriel|pedagog|partit|audio/.test(cat)) return "pedagogie";
  return "general";
}

/** Accès gestion des salons du Porte-Voix (`forum_channels`). */
function canManageForumChannels(params = {}) {
  return evaluateScopedAccess({
    ...params,
    matriceKeys: FORUM_MATRICE_KEYS,
    fallbackKeywords: FORUM_FALLBACK_KEYWORDS
  });
}

/** Accès gestion d'un document du Varal selon son pôle résolu. */
function canManageVaralDocument(params = {}) {
  const pole = resolveVaralDocumentPole(params.docContext || {});
  const scope = VARAL_POLE_SCOPES[pole] || VARAL_POLE_SCOPES.general;
  return evaluateScopedAccess({
    ...params,
    matriceKeys: scope.matriceKeys,
    fallbackKeywords: scope.keywords
  });
}

/** Accès gestion de la configuration Studio (`associations/{groupId}` champs Studio). */
function canManageStudioSettings(params = {}) {
  return evaluateScopedAccess({
    ...params,
    matriceKeys: STUDIO_MATRICE_KEYS,
    fallbackKeywords: STUDIO_FALLBACK_KEYWORDS
  });
}

/** Accès gestion de la configuration Vitrine Admin (`associations/{groupId}` champs Vitrine). */
function canManageVitrineSettings(params = {}) {
  return evaluateScopedAccess({
    ...params,
    matriceKeys: VITRINE_MATRICE_KEYS,
    fallbackKeywords: VITRINE_FALLBACK_KEYWORDS
  });
}

module.exports = {
  FORUM_MATRICE_KEYS,
  STUDIO_MATRICE_KEYS,
  VITRINE_MATRICE_KEYS,
  VARAL_POLE_SCOPES,
  hasActiveCommsGroupContext,
  resolveVaralDocumentPole,
  canManageForumChannels,
  canManageVaralDocument,
  canManageStudioSettings,
  canManageVitrineSettings,
  loadTargetAssociation,
  assertSameGroupDoc
};
