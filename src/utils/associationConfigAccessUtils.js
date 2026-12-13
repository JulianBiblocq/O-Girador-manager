/**
 * Miroir client de la politique RBAC Configuration (`manageAssociationConfig` — Lot 9.1).
 * Aligné sur `functions/helpers/associationConfigPolicyHelper.js` :
 * - Verrou Anti-Escalade STRICT sur les champs système (`permissionsMatrice`, `enabledModules`, `satelliteApps`, `ecosystemAccess`, `appAccess`)
 * - Vérification des droits par section `config-*`
 * - Vérification stricte des droits Trésorerie avant toute lecture/écriture `private_settings/credentials` (HelloAsso)
 */

import {
  normalizeLot6Token,
  isActiveLot6Profile,
  collectLot6NormalizedTags
} from './lot6PoleAccessUtils.js';
import { isSuperAdminProfile, canAccessPole } from './permissionUtils.js';

export const EXECUTIVE_CONFIG_FIELDS = new Set([
  'permissionsMatrice',
  'enabledModules',
  'satelliteApps',
  'ecosystemAccess',
  'appAccess'
]);

const EXECUTIVE_ROLES = new Set([
  'admin',
  'mestre',
  'bureau',
  'president',
  'président',
  'presidente',
  'présidente'
]);

const NON_EXEC_CONFIG_KEYWORDS = [
  'config',
  'secrétaire',
  'secretaire',
  'secrétariat',
  'secretariat',
  'direction'
];

function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((t) => normalizeLot6Token(typeof t === 'string' ? t : (t?.id || t?.nomF || t?.nomM)))
    .filter(Boolean);
}

function isOfficialExecutiveTag(tagString) {
  const t = normalizeLot6Token(tagString);
  if (!t || t.includes('super-admin') || t.includes('superadmin')) return false;
  if (t === 'ca' || t === 'c.a' || t === 'c.a.' || t.startsWith('ca ') || t.endsWith(' ca') || t.includes('conseil')) {
    return false;
  }
  return (
    t === 'bureau' ||
    t.includes('bureau') ||
    t.includes('président') ||
    t.includes('president') ||
    t.includes('présidence') ||
    t.includes('presidence')
  );
}

/** Vérifie si le profil relève de la Supervision Exécutive (seule habilitée aux champs critiques système). */
export function isExecutiveConfigSupervisorClient(opts = {}) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  const sysBypass = (opts.serverMode || opts.breakGlassActive)
    && profile.isSimulated !== true
    && profile.isSystemAdmin === true;
  if (sysBypass) return true;
  if (opts.breakGlassActive && isSuperAdminProfile(profile)) return true;

  const role = normalizeLot6Token(profile.role);
  const officialRole = normalizeLot6Token(profile.roleOfficiel);
  if (opts.serverMode && (role === 'super-admin' || role === 'superadmin')) return true;
  if (EXECUTIVE_ROLES.has(role) || EXECUTIVE_ROLES.has(officialRole)) return true;

  const userTags = collectLot6NormalizedTags(profile, opts.effectiveUserTags, opts.tagsDisponibles);
  return userTags.some((tag) => isOfficialExecutiveTag(tag));
}

/** Vérifie les droits d'accès à une section du Pôle Configuration (`config-*`) côté client / Mode Démo. */
export function canManageConfigSectionClient(opts = {}) {
  const { profileData, section, targetGroupId } = opts;
  if (!profileData || typeof profileData !== 'object' || !section) return false;
  const sysBypass = (opts.serverMode || opts.breakGlassActive)
    && profileData.isSimulated !== true
    && profileData.isSystemAdmin === true;
  if (sysBypass) return true;
  if (!isActiveLot6Profile(profileData)) return false;

  const cleanTarget = normalizeLot6Token(targetGroupId);
  if (cleanTarget && normalizeLot6Token(profileData.groupId) !== cleanTarget) return false;
  if (isExecutiveConfigSupervisorClient(opts)) return true;
  if (section === 'config-security') return false;

  const userTags = collectLot6NormalizedTags(profileData, opts.effectiveUserTags, opts.tagsDisponibles);
  const matrice = opts.permissionsMatrice || {};
  const sectionTags = normalizeMatriceTags(matrice[section]);
  const poleTags = normalizeMatriceTags(matrice.config);

  if (sectionTags.length > 0 && (sectionTags.includes('all') || sectionTags.some((e) => userTags.includes(e)))) {
    return true;
  }
  if (poleTags.length > 0 && (poleTags.includes('all') || poleTags.some((e) => userTags.includes(e)))) {
    return true;
  }
  if (sectionTags.length > 0 || poleTags.length > 0) return false;

  return userTags.some((tag) => NON_EXEC_CONFIG_KEYWORDS.some((kw) => tag === kw || tag.includes(kw)));
}

/** Vérifie strictement les droits Trésorerie requis pour lire/écrire `private_settings/credentials` (HelloAsso). */
export function canManageTreasuryCredentialsClient(opts = {}) {
  const { profileData, permissionsMatrice = null, effectiveUserTags = [], tagsDisponibles = [], breakGlassActive = false } = opts;
  if (!profileData || typeof profileData !== 'object') return false;
  if (!isActiveLot6Profile(profileData) && profileData.isSystemAdmin !== true) return false;
  return canAccessPole('tresorerie', profileData, permissionsMatrice, effectiveUserTags, breakGlassActive, tagsDisponibles);
}
