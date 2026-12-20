import { hasActiveFeaturedVideo } from '../../utils/videoALaUneConfigHelper.js';
import { canAccessTabPermission } from '../../utils/permissionUtils.js';

/**
 * Détermine si le profil effectif (tenant compte du simulateur de vue) peut administrer
 * la carte « Vidéo à la une » depuis l'Accueil (exécutif hors simulation ou pôle Studio).
 */
export function resolveCanEditFeaturedVideo({
  currentProfile,
  isSimulating = false,
  isSystemOrSuperAdminOrMestre = false,
  permissionsMatrice = null,
  effectiveUserTags = [],
  breakGlassActive = false,
  tagsDisponibles = []
}) {
  if (isSystemOrSuperAdminOrMestre) return true;
  if (!isSimulating && currentProfile?.role === 'admin') return true;
  return canAccessTabPermission(
    'studio-communication',
    'studio',
    currentProfile,
    permissionsMatrice,
    effectiveUserTags,
    breakGlassActive,
    tagsDisponibles
  );
}

/**
 * Détermine si un bloc du tableau de bord doit être masqué selon l'état des données,
 * la situation de cotisation et le rôle effectif du membre.
 */
export function shouldHideDashboardWidget({
  widgetId,
  layout = [],
  profileData,
  isSystemOrSuperAdminOrMestre = false,
  canEditFeaturedVideo = false,
  motDuMestre = '',
  hasActiveAnnouncements = false,
  canUserPublishAnnonces = false,
  hasOpenCampaign = false,
  videoALaUne = null
}) {
  if (widgetId === 'commandes') {
    if (layout.includes('anniversaires')) return true;
    if (!hasOpenCampaign) return true;
  }

  // Masquage strict du bloc cotisation si le membre est à jour ou exonéré (hors retour paiement)
  if (widgetId === 'tresorerie') {
    const status = profileData?.paymentStatus || 'unpaid';
    const isExonere =
      status === 'exempted' ||
      status === 'exempt' ||
      profileData?.isCotisationExoneree === true ||
      profileData?.cotisationStatus === 'exonere' ||
      (Array.isArray(profileData?.tags) &&
        profileData.tags.some((tag) => typeof tag === 'string' && tag.toLowerCase().includes('exon')));
    const isAJour = status === 'paid';
    const isReturnFromPayment =
      typeof window !== 'undefined' && window.location.search.includes('payment=success');
    if ((isAJour || isExonere) && !isReturnFromPayment) {
      return true;
    }
  }

  if (widgetId === 'videoALaUne' && !canEditFeaturedVideo && !hasActiveFeaturedVideo(videoALaUne)) {
    return true;
  }

  if (!isSystemOrSuperAdminOrMestre) {
    if (widgetId === 'motMestre' && (!motDuMestre || !motDuMestre.trim())) {
      return true;
    }
    if (widgetId === 'annonces' && !hasActiveAnnouncements && !canUserPublishAnnonces) {
      return true;
    }
    if (widgetId === 'commandes' && !hasOpenCampaign) {
      return true;
    }
  }

  return false;
}

/**
 * Vérifie si la bannière d'invitation aux vœux d'instruments post-essais doit s'afficher.
 */
export function shouldShowInstrumentReminderBanner(profileData) {
  return Boolean(
    profileData?.isNew === false &&
      profileData?.pratiquePercussion !== false &&
      (!(profileData?.instrumentPrincipal || profileData?.instrument) ||
        profileData.instrument === 'En attente' ||
        profileData.instrumentPrincipal === 'En attente') &&
      !profileData?.voeuPrincipal &&
      (!Array.isArray(profileData?.voeuxInstruments) ||
        profileData.voeuxInstruments.filter(Boolean).length === 0)
  );
}
