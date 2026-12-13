/**
 * Miroir client de la politique RBAC cloisonnée du Lot 6.1-B (Pôle Costumerie).
 * Aligné sur `functions/helpers/wardrobeDomainPolicyHelper.js` :
 * - Rejette le sas d'attente (`isBlockedByOnboardingSas`) et les groupes étrangers.
 * - Exclut strictement `hasAccessLogistique`, `logistique` et `lutherie`.
 */

import {
  normalizeLot6Token,
  isActiveLot6Profile,
  isBlockedByOnboardingSas,
  collectLot6NormalizedTags
} from './lot6PoleAccessUtils.js';
import {
  isSuperAdminProfile,
  matchesAllowedKeyword,
  POLE_ALLOWED_KEYWORDS
} from './permissionUtils.js';

export { normalizeLot6Token, isActiveLot6Profile, isBlockedByOnboardingSas };

/** Correspondance entre les onglets App de Costumerie et `activeTabProp` de WardrobeManager. */
export const WARDROBE_TAB_TO_PROP = {
  'wardrobe-projects': 'couture',
  'wardrobe-pieces': 'inventory',
  'wardrobe-supplies': 'supplies',
  'wardrobe-tools': 'tools',
  'wardrobe-sizes': 'sizes'
};

const TRANSVERSAL_EXEC_ROLES = [
  'admin', 'mestre', 'bureau', 'president', 'président', 'presidente', 'présidente'
];

const COSTUMERIE_FALLBACK_KEYWORDS = Array.from(new Set([
  ...(POLE_ALLOWED_KEYWORDS.costumerie || []),
  'costumerie', 'costumier', 'costumière', 'costumiere', 'couturière', 'couturiere'
]));

/** Correspondance entre onglets internes de WardrobeManager et onglets `wardrobe-*` de la matrice. */
export const WARDROBE_TAB_SCOPE_MAP = {
  couture: 'wardrobe-projects',
  inventory: 'wardrobe-pieces',
  supplies: 'wardrobe-supplies',
  tools: 'wardrobe-tools',
  sizes: 'wardrobe-sizes',
  models: 'wardrobe-models',
  'wardrobe-projects': 'wardrobe-projects',
  'wardrobe-models': 'wardrobe-models',
  'wardrobe-pieces': 'wardrobe-pieces',
  'wardrobe-supplies': 'wardrobe-supplies',
  'wardrobe-tools': 'wardrobe-tools',
  'wardrobe-sizes': 'wardrobe-sizes',
  'varal-costumerie': 'varal-costumerie'
};

/** Normalise une entrée de `permissionsMatrice` en liste de chaînes minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => normalizeLot6Token(typeof tag === 'string' ? tag : (tag?.id || tag?.nomF || tag?.nomM)))
    .filter(Boolean);
}

/** Vérifie la supervision transversale (Break-Glass UI ou mode serveur/Démo). */
function hasTransversalWardrobeAccess(profileData, breakGlassActive, serverMode) {
  if (!profileData || typeof profileData !== 'object') return false;
  const role = normalizeLot6Token(profileData.role);
  const officialRole = normalizeLot6Token(profileData.roleOfficiel);
  if (serverMode && (profileData.isSystemAdmin === true || role === 'super-admin' || role === 'superadmin')) {
    return true;
  }
  if (breakGlassActive && isSuperAdminProfile(profileData)) return true;
  return TRANSVERSAL_EXEC_ROLES.includes(role) || TRANSVERSAL_EXEC_ROLES.includes(officialRole);
}

/**
 * Évalue l'accès cloisonné au pôle `costumerie` (ou à un onglet `wardrobe-*`).
 * N'accorde JAMAIS l'accès via `hasAccessLogistique`, `logistique` ou `lutherie`.
 */
export function canAccessLot6Costumerie(opts = {}) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  const sysBypass = (opts.serverMode || opts.breakGlassActive) &&
    profile.isSimulated !== true &&
    profile.isSystemAdmin === true;
  if (sysBypass) return true;
  if (!isActiveLot6Profile(profile)) return false;

  const cleanTarget = normalizeLot6Token(opts.targetGroupId);
  if (cleanTarget && normalizeLot6Token(profile.groupId) !== cleanTarget) return false;
  if (hasTransversalWardrobeAccess(profile, opts.breakGlassActive, opts.serverMode)) return true;

  const userTags = collectLot6NormalizedTags(profile, opts.effectiveUserTags, opts.tagsDisponibles);
  const poleTags = normalizeMatriceTags(opts.permissionsMatrice?.costumerie);
  const tabTags = opts.tabId ? normalizeMatriceTags(opts.permissionsMatrice?.[opts.tabId]) : [];

  if (tabTags.length > 0 && tabTags.some((entry) => userTags.includes(entry))) return true;
  if (poleTags.length > 0 && poleTags.some((entry) => userTags.includes(entry))) return true;
  if (poleTags.length > 0 || tabTags.length > 0) return false;

  if (opts.hasAccessCostumerie === true || profile.hasAccessCostumerie === true) return true;
  if (opts.allowLegacyVestiaireFlag === true && (opts.hasAccessVestiaire === true || profile.hasAccessVestiaire === true)) {
    return true;
  }
  return userTags.some((tag) => COSTUMERIE_FALLBACK_KEYWORDS.some((kw) => matchesAllowedKeyword(tag, kw)));
}

/** Évalue le droit d'édition sur l'onglet actif de WardrobeManager (cloisonné Costumerie). */
export function canEditWardrobeManagerTab(opts = {}) {
  const effectiveProfile = opts.profileData || {
    role: opts.role,
    isSystemAdmin: opts.isSystemAdmin,
    groupId: opts.groupId,
    hasAccessCostumerie: opts.hasAccessCostumerie
  };
  const tabId = WARDROBE_TAB_SCOPE_MAP[opts.activeTab] || 'wardrobe-pieces';
  return canAccessLot6Costumerie({
    ...opts,
    profileData: effectiveProfile,
    targetGroupId: opts.groupId,
    tabId
  });
}

/** Vérifie qu'un document `inventory_supplies` ou `workshop_tools` relève bien de Costumerie/Artisanat. */
export function isAllowedWardrobeDomaineClient(rawDomaine) {
  const clean = normalizeLot6Token(rawDomaine);
  return clean === 'costumerie' || clean === 'artisanat';
}
