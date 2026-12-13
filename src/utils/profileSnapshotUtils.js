/**
 * Utilitaires purs de garde pour l'écouteur temps réel `users/{uid}` dans `App.jsx`.
 * Empêche toute bascule optimiste prématurée vers `<Dashboard />` ou `<PendingValidationScreen />`
 * et protège `localStorage` (`girador_known_profile_*`) lors d'un rollback Firestore.
 */

import { canonicalizeGroupId } from './tenantUtils.js';
import { getMigratedRoleAndTags } from './roleMigration.js';
import { resolveAdminFallbackGroupId } from './founderFallbackUtils.js';

/**
 * Évalue la transition à appliquer à réception d'un snapshot `users/{uid}`.
 *
 * @param {Object} params État du snapshot et flags de session
 * @returns {{ type: string, allowMarkKnownProfile: boolean, hasServerConfirmedProfile: boolean }} Décision de routage
 */
export function evaluateProfileSnapshotAction({
  docExists = false,
  metadata = null,
  hasServerConfirmedProfile = false,
  sawOptimisticPendingWrite = false,
  isDemo = false
} = {}) {
  const hasPendingWrites = Boolean(metadata?.hasPendingWrites);
  const fromCache = Boolean(metadata?.fromCache);
  const isOptimisticPendingWrite = !isDemo && hasPendingWrites && fromCache;
  const isServerConfirmedSnap = isDemo || !hasPendingWrites;

  if (docExists) {
    if (!hasServerConfirmedProfile && isOptimisticPendingWrite) {
      return {
        type: 'defer_optimistic',
        allowMarkKnownProfile: false,
        hasServerConfirmedProfile: false
      };
    }
    return {
      type: 'apply_profile',
      allowMarkKnownProfile: isServerConfirmedSnap,
      hasServerConfirmedProfile: hasServerConfirmedProfile || isServerConfirmedSnap
    };
  }

  if (sawOptimisticPendingWrite) {
    return {
      type: 'rollback_to_onboarding',
      allowMarkKnownProfile: false,
      hasServerConfirmedProfile: false
    };
  }

  return {
    type: 'verify_missing_on_server',
    allowMarkKnownProfile: false,
    hasServerConfirmedProfile: false
  };
}

/**
 * Normalise les données brutes d'un document `users/{uid}` pour le state React de `App.jsx`.
 *
 * @param {Object} params Identifiant du document, données Firestore et tenant URL
 * @returns {Object} Profil résolu + indicateurs de migration
 */
export function buildNormalizedProfileFromSnapshot({ docId, data, urlGroupId }) {
  const canonicalGroup = canonicalizeGroupId(data.groupId);
  const isPlatformSystemAdmin = Boolean(
    data.isSystemAdmin === true ||
    String(data.role || '').trim().toLowerCase() === 'super-admin'
  );
  const isLocalAdminOrMestre = ['mestre', 'admin'].includes((data.role || '').toLowerCase());
  const isOnboardingExempt = isPlatformSystemAdmin || isLocalAdminOrMestre;

  const existingTags = Array.isArray(data.tags) ? data.tags : [];
  const migration = getMigratedRoleAndTags(data);
  const mergedTags = Array.from(new Set([...existingTags, ...(migration.newTags || [])]));

  const isExonere = existingTags.includes('Exonéré') ||
    data.cotisationStatus === 'exonere' ||
    data.paymentStatus === 'exempt' ||
    data.paymentStatus === 'exempted' ||
    data.isCotisationExoneree === true;
  if (isExonere && !mergedTags.includes('Exonéré')) {
    mergedTags.push('Exonéré');
  }

  const resolvedRole = isOnboardingExempt
    ? (data.role || 'mestre')
    : (migration.needsMigration ? migration.newRole : data.role);
  const adminFallbackGroup = resolveAdminFallbackGroupId(data, urlGroupId);

  const resolvedProfile = {
    uid: docId,
    id: docId,
    ...data,
    groupId: canonicalGroup || data.groupId || (isOnboardingExempt ? (adminFallbackGroup || null) : null),
    role: resolvedRole,
    tags: mergedTags,
    isSystemAdmin: isPlatformSystemAdmin,
    canViewAll: isPlatformSystemAdmin ? true : Boolean(data.canViewAll),
    paymentStatus: (isPlatformSystemAdmin || isExonere) ? 'exempt' : (data.paymentStatus || 'unpaid'),
    cotisationStatus: (isPlatformSystemAdmin || isExonere) ? 'exonere' : (data.cotisationStatus || 'non_payee'),
    isCotisationExoneree: (isPlatformSystemAdmin || isExonere) ? true : Boolean(data.isCotisationExoneree),
    onboardingCompleted: isOnboardingExempt ? true : Boolean(data.onboardingCompleted)
  };

  return {
    resolvedProfile,
    canonicalGroup,
    isOnboardingExempt,
    migration,
    mergedTags
  };
}

/**
 * Exécute les auto-migrations Firestore non bloquantes uniquement après confirmation serveur.
 */
export function runProfileSnapshotMigrations({
  profileRef,
  data,
  canonicalGroup,
  isOnboardingExempt,
  migration,
  mergedTags,
  updateDocFn,
  isSameGroupFn
}) {
  if (isOnboardingExempt && data.onboardingCompleted !== true) {
    updateDocFn(profileRef, { onboardingCompleted: true }).catch(() => {});
  }
  if (data.groupId && data.groupId !== canonicalGroup && canonicalGroup && isSameGroupFn(data.groupId, canonicalGroup)) {
    updateDocFn(profileRef, { groupId: canonicalGroup }).catch(() => {});
  }
  if (!isOnboardingExempt && migration.needsMigration) {
    updateDocFn(profileRef, { role: migration.newRole, tags: mergedTags }).catch(() => {});
  }
}
