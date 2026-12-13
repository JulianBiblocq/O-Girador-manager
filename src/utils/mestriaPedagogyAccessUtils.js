/**
 * Miroir client de la politique RBAC cloisonnée `mestre` vs `pedagogie` (Lot 7.2).
 * Aligné sur `functions/helpers/mestriaPedagogyPolicyHelper.js` :
 * - Prise en charge de `permissionsMatrice` + BFS `inheritsFrom`
 * - Supervision transversale (avec `breakGlassActive` côté UI pour Super-Admin)
 * - Blocage strict du sas d'onboarding (`isBlockedByOnboardingSas`)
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

export { isBlockedByOnboardingSas };

const TRANSVERSAL_EXEC_ROLES = [
  'admin',
  'mestre',
  'bureau',
  'president',
  'président',
  'presidente',
  'présidente'
];

export const MESTRE_TAB_KEYS = [
  'mestre-repertoire',
  'mestre-orientation',
  'mestre-categories',
  'mestre-mot-mestre',
  'mestre-sequenceur'
];

export const PEDAGOGY_TAB_KEYS = [
  'mestre-pedagogy-dashboard',
  'mestre-pedagogy-qcm',
  'mestre-sante-troupe',
  'mestre-workshops'
];

const PEDAGOGY_KEYWORDS = [
  ...(POLE_ALLOWED_KEYWORDS.pedagogie || ['mestre', 'pédagogie', 'direction']),
  'pedagogie'
];

const MESTRE_KEYWORDS = POLE_ALLOWED_KEYWORDS.mestre || [
  'mestre', 'mestria', 'direction', 'artistique', 'scène', 'scene', 'chef de pupitre'
];

/** Normalise une entrée de `permissionsMatrice` en jetons minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((t) => normalizeLot6Token(typeof t === 'string' ? t : (t?.id || t?.nomF || t?.nomM)))
    .filter(Boolean);
}

/** Vérifie la supervision transversale (Mode Strict UI avec Break-Glass ou mode serveur/Démo). */
function hasTransversalAccess(profileData, breakGlassActive, serverMode) {
  if (!profileData || typeof profileData !== 'object') return false;
  const role = normalizeLot6Token(profileData.role);
  const officialRole = normalizeLot6Token(profileData.roleOfficiel);
  if (serverMode && (profileData.isSystemAdmin === true || role === 'super-admin' || role === 'superadmin')) {
    return true;
  }
  if (breakGlassActive && isSuperAdminProfile(profileData)) {
    return true;
  }
  return TRANSVERSAL_EXEC_ROLES.includes(role) || TRANSVERSAL_EXEC_ROLES.includes(officialRole);
}

/** Évalue l'accès cloisonné à un pôle (`mestre` ou `pedagogie`) côté client / Démo. */
function evaluateClientPole(opts, poleKey, defaultTabs, flagKey, fallbackKeywords) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  const sysBypass = (opts.serverMode || opts.breakGlassActive) &&
    profile.isSimulated !== true &&
    profile.isSystemAdmin === true;
  if (sysBypass) return true;
  if (!isActiveLot6Profile(profile)) return false;

  const cleanTarget = normalizeLot6Token(opts.targetGroupId);
  if (cleanTarget && normalizeLot6Token(profile.groupId) !== cleanTarget) return false;
  if (hasTransversalAccess(profile, opts.breakGlassActive, opts.serverMode)) return true;

  const userTags = collectLot6NormalizedTags(profile, opts.effectiveUserTags, opts.tagsDisponibles);
  const matrice = opts.permissionsMatrice || {};
  const tabKeys = opts.tabId ? [opts.tabId] : defaultTabs;
  const poleTags = normalizeMatriceTags(matrice[poleKey]);
  const tabTags = tabKeys.flatMap((k) => normalizeMatriceTags(matrice[k]));

  if (tabTags.length > 0 && tabTags.some((entry) => userTags.includes(entry))) return true;
  if (poleTags.length > 0 && poleTags.some((entry) => userTags.includes(entry))) return true;
  if (poleTags.length > 0 || tabTags.length > 0) return false;
  if (flagKey && profile[flagKey] === true) return true;
  return userTags.some((tag) => fallbackKeywords.some((kw) => matchesAllowedKeyword(tag, kw)));
}

/** Évalue l'accès Pôle `mestre` (Direction Artistique). */
export function canAccessMestrePoleClient(opts = {}) {
  return evaluateClientPole(opts, 'mestre', MESTRE_TAB_KEYS, 'hasAccessMestre', MESTRE_KEYWORDS);
}

/** Évalue l'accès Pôle `pedagogie` (Cockpit, Quiz, Signaux, Bloc-notes). */
export function canAccessPedagogyPoleClient(opts = {}) {
  return evaluateClientPole(opts, 'pedagogie', PEDAGOGY_TAB_KEYS, 'hasAccessPedagogie', PEDAGOGY_KEYWORDS);
}

/** Évalue l'accès partagé Pédagogie ou Mestria côté UI / Démo. */
export function canAccessPedagogyOrMestreClient(opts = {}) {
  return canAccessPedagogyPoleClient(opts) || canAccessMestrePoleClient(opts);
}
