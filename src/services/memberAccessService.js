/**
 * Service client pour la réinitialisation de mot de passe via Brevo
 * et l'outil de secours d'accès Admin / Secrétariat (`adminMemberAccessRescue`).
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { canAccessTabPermission } from '../utils/permissionUtils';

/**
 * Demande l'envoi d'un e-mail Brevo de réinitialisation de mot de passe
 * ou d'invitation d'activation pour l'adresse fournie.
 *
 * @param {Object} params Paramètres de la demande
 * @returns {Promise<{ok: boolean}>}
 */
export async function requestPasswordResetViaBrevo({ email, groupId = '', locale = 'fr' }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Adresse e-mail requise.');
  }

  const clientOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const callable = httpsCallable(functions, 'requestPasswordResetBrevo');
  const res = await callable({
    email: cleanEmail,
    groupId: String(groupId || '').trim(),
    locale: locale || 'fr',
    clientOrigin
  });
  return res.data || { ok: true };
}

/**
 * Appelle la Cloud Function sécurisée de secours d'accès membre pour l'Admin / Secrétariat.
 *
 * @param {Object} params Paramètres de l'action ('inspect' | 'send_brevo' | 'generate_copy_link')
 * @returns {Promise<Object>}
 */
export async function callAdminMemberAccessRescue({
  targetDocId,
  action,
  locale = 'fr',
  createAuthAccount = false
}) {
  if (!targetDocId || !action) {
    throw new Error('Paramètres manquants pour le secours d’accès.');
  }

  const clientOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const callable = httpsCallable(functions, 'adminMemberAccessRescue');
  const res = await callable({
    targetDocId,
    action,
    locale: locale || 'fr',
    clientOrigin,
    createAuthAccount: Boolean(createAuthAccount)
  });
  return res.data || {};
}

/**
 * Vérifie côté UI si l'utilisateur courant peut ouvrir l'outil de secours d'accès
 * pour un membre donné (aligné sur les droits Secrétariat > Annuaire et la garde anti-escalade).
 *
 * @param {Object} callerProfile Profil de l'utilisateur connecté
 * @param {Object} [targetMember] Fiche du membre ciblé
 * @param {Object|null} [permissionsMatrice] Matrice des permissions de l'association
 * @param {Array} [effectiveCallerTags] Étiquettes effectives du membre connecté
 * @returns {boolean}
 */
export function canUserRescueMemberTarget(
  callerProfile,
  targetMember = null,
  permissionsMatrice = null,
  effectiveCallerTags = null
) {
  if (!callerProfile) return false;

  if (targetMember) {
    const targetRole = String(targetMember.role || '').trim().toLowerCase();
    const isProtectedTarget = targetMember.isSystemAdmin === true || targetRole === 'super-admin';
    if (isProtectedTarget && callerProfile.isSystemAdmin !== true) {
      return false;
    }
  }

  const callerRole = String(callerProfile.role || '').trim().toLowerCase();
  if (
    callerProfile.isSystemAdmin === true ||
    ['super-admin', 'admin', 'mestre', 'bureau'].includes(callerRole)
  ) {
    return true;
  }

  const tagsToCheck = Array.isArray(effectiveCallerTags)
    ? effectiveCallerTags
    : (callerProfile.tags || []);

  return canAccessTabPermission('export-annu', 'secretariat', callerProfile, permissionsMatrice, tagsToCheck);
}
