/**
 * Miroir client de la politique RBAC du Lot 7.1-B (`memberLifecyclePolicyHelper.js`).
 * Utilisé pour déverrouiller l'UI (`SystemAdminPanel`, `TagManager`, `App.jsx`),
 * protéger les opérations de maintenance système et alimenter le simulateur Mode Démo.
 */

import {
  normalizeLot6Token,
  isActiveLot6Profile,
  collectLot6NormalizedTags
} from './lot6PoleAccessUtils.js';
import { isSuperAdminProfile, matchesAllowedKeyword } from './permissionUtils.js';

const EXECUTIVE_ROLES = [
  'super-admin', 'superadmin', 'admin', 'mestre', 'bureau',
  'president', 'président', 'presidente', 'présidente'
];

const MAINTENANCE_ROLES = ['super-admin', 'superadmin', 'admin'];

const SECRETARIAT_MATRICE_KEYS = ['secretariat', 'export-annu', 'gouvernance'];
const MESTRE_MATRICE_KEYS = ['mestre', 'mestre-orientation'];

const SECRETARIAT_FALLBACK_KEYWORDS = [
  'secrétaire', 'secretaire', 'secrétariat', 'secretariat',
  'bureau', 'direction', 'admin', 'président', 'présidente'
];

const MESTRE_FALLBACK_KEYWORDS = [
  'mestre', 'mestra', 'mestria', 'direction musicale',
  'direction artistique', 'direction', 'admin', 'bureau'
];

/** Normalise une entrée `permissionsMatrice` en jetons minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => normalizeLot6Token(typeof tag === 'string' ? tag : (tag?.id || tag?.nomF || tag?.nomM)))
    .filter(Boolean);
}

/** Indique si le profil est Super-Admin ou Administrateur Système. */
export function isSuperAdminOrSysAdminClient(profileData) {
  if (!profileData || typeof profileData !== 'object') return false;
  const role = normalizeLot6Token(profileData.role);
  return profileData.isSystemAdmin === true || role === 'super-admin' || role === 'superadmin';
}

/** Indique si le profil appartient à l'Exécutif autorisé à modifier les rôles système. */
export function isExecutiveMemberClient(profileData, breakGlassActive = false, serverMode = false) {
  if (!profileData || typeof profileData !== 'object') return false;
  const role = normalizeLot6Token(profileData.role);
  const officialRole = normalizeLot6Token(profileData.roleOfficiel);
  if (serverMode && isSuperAdminOrSysAdminClient(profileData)) return true;
  if (breakGlassActive && isSuperAdminProfile(profileData)) return true;
  return EXECUTIVE_ROLES.filter((r) => r !== 'super-admin' && r !== 'superadmin')
    .some((r) => r === role || r === officialRole);
}

/** Indique si le profil peut accéder aux cartes sensibles de maintenance système. */
export function canAccessSystemMaintenance(profileData, breakGlassActive = false) {
  if (!profileData || typeof profileData !== 'object') return false;
  if (profileData.isSimulated === true) return false;
  if (profileData.isSystemAdmin === true) return true;
  const role = normalizeLot6Token(profileData.role);
  if (breakGlassActive && isSuperAdminProfile(profileData)) return true;
  return MAINTENANCE_ROLES.includes(role);
}

/** Évalue un groupe de clés `permissionsMatrice` avec repli drapeau/mots-clés hors matrice restreinte. */
function evaluateScopedClientDelegation({ profile, userTags, matrice, keys, flagKey, keywords }) {
  const configuredTags = keys.flatMap((key) => normalizeMatriceTags(matrice?.[key]));
  if (configuredTags.length > 0) {
    return configuredTags.some((entry) => userTags.includes(entry));
  }
  if (flagKey && profile[flagKey] === true) return true;
  return userTags.some((tag) => keywords.some((kw) => matchesAllowedKeyword(tag, kw)));
}

/**
 * Évalue les droits de validation 1 clic, gestion des fiches membres et gestion des étiquettes.
 */
export function canManageMembersOrTags(opts = {}) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  const sysBypass = (opts.serverMode || opts.breakGlassActive) &&
    profile.isSimulated !== true &&
    profile.isSystemAdmin === true;
  if (sysBypass) return true;
  if (!isActiveLot6Profile(profile)) return false;

  const cleanTarget = normalizeLot6Token(opts.targetGroupId);
  if (cleanTarget && normalizeLot6Token(profile.groupId) !== cleanTarget) return false;
  if (isExecutiveMemberClient(profile, opts.breakGlassActive, opts.serverMode)) return true;

  const userTags = collectLot6NormalizedTags(profile, opts.effectiveUserTags, opts.tagsDisponibles);
  const matrice = opts.permissionsMatrice || {};

  const viaSecretariat = evaluateScopedClientDelegation({
    profile,
    userTags,
    matrice,
    keys: SECRETARIAT_MATRICE_KEYS,
    flagKey: 'hasAccessSecretariat',
    keywords: SECRETARIAT_FALLBACK_KEYWORDS
  });
  if (viaSecretariat) return true;

  return evaluateScopedClientDelegation({
    profile,
    userTags,
    matrice,
    keys: MESTRE_MATRICE_KEYS,
    flagKey: 'hasAccessMestre',
    keywords: MESTRE_FALLBACK_KEYWORDS
  });
}

/**
 * Évalue les droits d'affectation artistique / Casting (Mestria ou Exécutif).
 */
export function canManageMemberCasting(opts = {}) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  const sysBypass = (opts.serverMode || opts.breakGlassActive) &&
    profile.isSimulated !== true &&
    profile.isSystemAdmin === true;
  if (sysBypass) return true;
  if (!isActiveLot6Profile(profile)) return false;

  const cleanTarget = normalizeLot6Token(opts.targetGroupId);
  if (cleanTarget && normalizeLot6Token(profile.groupId) !== cleanTarget) return false;
  if (isExecutiveMemberClient(profile, opts.breakGlassActive, opts.serverMode)) return true;

  const userTags = collectLot6NormalizedTags(profile, opts.effectiveUserTags, opts.tagsDisponibles);
  const matrice = opts.permissionsMatrice || {};

  return evaluateScopedClientDelegation({
    profile,
    userTags,
    matrice,
    keys: MESTRE_MATRICE_KEYS,
    flagKey: 'hasAccessMestre',
    keywords: MESTRE_FALLBACK_KEYWORDS
  });
}

/** Indique si l'utilisateur courant peut modifier le rôle système d'une fiche cible. */
export function canEditMemberSystemRole(callerProfile, targetMember = null, breakGlassActive = false) {
  if (!callerProfile) return false;
  const callerIsSuper = callerProfile.isSystemAdmin === true || isSuperAdminProfile(callerProfile);
  if (targetMember && isSuperAdminOrSysAdminClient(targetMember) && !callerIsSuper) {
    return false;
  }
  return isExecutiveMemberClient(callerProfile, breakGlassActive, callerIsSuper);
}
