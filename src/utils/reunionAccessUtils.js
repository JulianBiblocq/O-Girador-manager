/**
 * Contrôle RBAC dédié à la gestion des réunions (Ordre du jour & Comptes-rendus).
 * Extrait de `permissionUtils.js` dans le cadre du protocole anti-monolithe (Lot 9.1).
 */

import { getEffectiveMemberTags, getCanonicalTagKey, isMemberCaOrBureau } from './memberUtils.js';

const REUNION_SYSTEM_ROLES = new Set([
  'mestre',
  'super-admin',
  'admin',
  'bureau',
  'ca',
  'secretaire',
  'secrétaire',
  'president',
  'président',
  'presidente',
  'présidente',
  'tresorier',
  'trésorier',
  'tresoriere',
  'trésorière'
]);

const CANONICAL_REUNION_TAGS = new Set([
  'president',
  'presidente',
  'presidence',
  'secretaire',
  'tresorier',
  'tresoriere',
  'bureau',
  'ca',
  'admin',
  'mestre',
  'direction'
]);

/**
 * Vérifie si l'utilisateur possède les droits de gestion et de validation
 * de l'Ordre du Jour et des Comptes-Rendus de Réunions.
 */
export function evaluateCanManageReunions(
  profileData,
  permissionsMatrice = null,
  effectiveUserTags = [],
  breakGlassActive = false,
  isSuperAdminFn = () => false
) {
  if (!profileData) return false;
  if (breakGlassActive && isSuperAdminFn(profileData)) return true;
  if (profileData.isSystemAdmin === true) return true;

  const systemRole = (profileData.role || '').toLowerCase().trim();
  if (REUNION_SYSTEM_ROLES.has(systemRole)) return true;

  if (isMemberCaOrBureau(profileData, effectiveUserTags)) return true;

  const combinedTags = [
    ...(Array.isArray(effectiveUserTags) ? effectiveUserTags : []),
    ...(Array.isArray(profileData.tags) ? profileData.tags : []),
    ...getEffectiveMemberTags(profileData)
  ];

  for (const tag of combinedTags) {
    if (!tag) continue;
    const canonical = getCanonicalTagKey(tag);
    if (canonical && CANONICAL_REUNION_TAGS.has(canonical)) return true;
    const rawStr = typeof tag === 'string'
      ? tag.toLowerCase().trim()
      : String(tag.id || tag.nomM || tag.nomF || '').toLowerCase().trim();
    if (rawStr && CANONICAL_REUNION_TAGS.has(rawStr)) return true;
  }

  if (permissionsMatrice && typeof permissionsMatrice === 'object') {
    const configuredTags = [
      ...(permissionsMatrice['ca-reunions'] || []),
      ...(permissionsMatrice.reunions || []),
      ...(permissionsMatrice.secretariat || []),
      ...(permissionsMatrice['secretariat-reports'] || []),
      ...(permissionsMatrice.gouvernance || []),
      ...(permissionsMatrice['studio-events'] || []),
      ...(permissionsMatrice.agenda || [])
    ].map((t) => (typeof t === 'string' ? t.toLowerCase().trim() : (t.id || t.nomM || t.nomF || '').toLowerCase().trim()));

    if (configuredTags.length > 0) {
      const userTagsLower = combinedTags
        .map((t) => (typeof t === 'string' ? t.toLowerCase().trim() : (t.id || t.nomM || t.nomF || '').toLowerCase().trim()))
        .filter((t) => t && t !== 'super-admin' && t !== 'superadmin');
      if (userTagsLower.some((ut) => configuredTags.includes(ut))) return true;
    }
  }

  return false;
}
