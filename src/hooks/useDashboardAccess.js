import { useMemo } from 'react';
import { useViewSimulator } from '../context/ViewSimulatorContext';
import { canPublishAnnonces } from '../utils/permissionUtils';
import { resolveEffectiveUserTags } from '../utils/tagUtils';
import { resolveCanEditFeaturedVideo } from '../components/dashboard/dashboardWidgetVisibilityUtils';

/**
 * Résout les droits effectifs du tableau de bord en tenant compte du simulateur de vue
 * (profil effectif, étiquettes héritées, publication d'annonces et édition « À la une »).
 */
export function useDashboardAccess({
  profileData,
  permissionsMatrice = null,
  breakGlassActive = false,
  tagsDisponibles = []
}) {
  const { isSimulating, effectiveProfile, effectiveUserTags: simTags } = useViewSimulator();
  const currentProfile = isSimulating && effectiveProfile ? effectiveProfile : profileData;

  const isSystemOrSuperAdminOrMestre = Boolean(
    !isSimulating &&
      (currentProfile?.isSystemAdmin ||
        currentProfile?.role === 'super-admin' ||
        currentProfile?.role === 'mestre')
  );

  const effectiveUserTags = useMemo(() => {
    if (isSimulating && simTags && simTags.length > 0) return simTags;
    return resolveEffectiveUserTags(currentProfile?.tags || [], tagsDisponibles);
  }, [isSimulating, simTags, currentProfile?.tags, tagsDisponibles]);

  const canUserPublishAnnonces = useMemo(
    () => canPublishAnnonces(currentProfile, permissionsMatrice, effectiveUserTags, breakGlassActive),
    [currentProfile, permissionsMatrice, effectiveUserTags, breakGlassActive]
  );

  const canEditFeaturedVideo = useMemo(
    () =>
      resolveCanEditFeaturedVideo({
        currentProfile,
        isSimulating,
        isSystemOrSuperAdminOrMestre,
        permissionsMatrice,
        effectiveUserTags,
        breakGlassActive,
        tagsDisponibles
      }),
    [
      currentProfile,
      isSimulating,
      isSystemOrSuperAdminOrMestre,
      permissionsMatrice,
      effectiveUserTags,
      breakGlassActive,
      tagsDisponibles
    ]
  );

  return {
    isSimulating,
    currentProfile,
    isSystemOrSuperAdminOrMestre,
    effectiveUserTags,
    canUserPublishAnnonces,
    canEditFeaturedVideo
  };
}
