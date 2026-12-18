/**
 * Filtre pur et testable des publications Studio Social en attente de validation
 * pour le widget d'accueil (`WidgetValidations` / `usePendingStudioValidations`).
 */

import {
  normalizeStudioValidationConfigClient,
  hasExplicitReviewerBadge
} from './studioValidationPolicyUtils.js';

/**
 * Retourne uniquement les publications Studio Social en attente pour lesquelles le profil
 * effectif porte explicitement un badge de `reviewerTags` et n'a pas encore voté.
 * Exclut strictement les Mestre, CA et Bureau sans ce badge ainsi que l'auteur pré-approuvé.
 */
export function filterPendingStudioValidationsForProfile({
  threads = [],
  profileData = null,
  user = null,
  associationData = null,
  tagsDisponibles = []
}) {
  const effectiveUid = profileData?.uid || profileData?.id || user?.uid || '';
  if (!effectiveUid || !profileData) return [];

  const assocConfig = normalizeStudioValidationConfigClient(associationData || {});
  const catalogTags = tagsDisponibles?.length > 0
    ? tagsDisponibles
    : (associationData?.tagsDisponibles || associationData?.tags || []);

  const filtered = (Array.isArray(threads) ? threads : []).filter((thread) => {
    const vd = thread?.validationData;
    if (!vd || vd.statut !== 'en_attente' || thread?.isStudioValidationPending === false) {
      return false;
    }

    const reviewerTags = Array.isArray(vd.reviewerTags) && vd.reviewerTags.length > 0
      ? vd.reviewerTags
      : assocConfig.reviewerTags;

    if (!hasExplicitReviewerBadge(profileData, reviewerTags, catalogTags)) {
      return false;
    }

    if (vd.approvals?.[effectiveUid]?.approved === true) {
      return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    const da = Date.parse(a?.validationData?.dateSoumission || a?.dateCreation || 0) || 0;
    const dbMs = Date.parse(b?.validationData?.dateSoumission || b?.dateCreation || 0) || 0;
    return dbMs - da;
  });
}
