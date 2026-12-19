import { useState, useEffect, useMemo, useCallback } from 'react';
import { OPEN_ADMIN_SETUP_GUIDE_EVENT } from '../config/setup-guide';
import { canManageMembersOrTags } from '../utils/memberLifecycleAccessUtils';

/**
 * Hook de pilotage de la modale « Guide de Mise en Route » dans `GuidedToursHost` :
 * écoute l'événement d'ouverture, verrouille strictement sur `hasAccessConfig`,
 * filtre chaque accès direct selon les droits effectifs et fournit les handlers de navigation.
 */
export function useAdminSetupGuideHost({
  hasAccessConfig = false,
  profileData,
  permissionsMatrice,
  userTags,
  tagsDisponibles,
  isMasterKeyActive,
  checkTabAccess,
  availableTours = [],
  onNavigateToPole,
  onNavigateToTab,
  startTour
}) {
  const [setupGuideState, setSetupGuideState] = useState({ open: false, tabId: 'carte' });

  const openSetupGuide = useCallback(
    (tabId = 'carte') => {
      if (!hasAccessConfig) return;
      setSetupGuideState({ open: true, tabId: tabId || 'carte' });
    },
    [hasAccessConfig]
  );

  const closeSetupGuide = useCallback(() => {
    setSetupGuideState((prev) => ({ ...prev, open: false }));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOpenGuide = (event) => {
      if (!hasAccessConfig) return;
      setSetupGuideState({ open: true, tabId: event?.detail?.tabId || 'carte' });
    };
    window.addEventListener(OPEN_ADMIN_SETUP_GUIDE_EVENT, handleOpenGuide);
    return () => window.removeEventListener(OPEN_ADMIN_SETUP_GUIDE_EVENT, handleOpenGuide);
  }, [hasAccessConfig]);

  useEffect(() => {
    if (!hasAccessConfig && setupGuideState.open) {
      setSetupGuideState({ open: false, tabId: 'carte' });
    }
  }, [hasAccessConfig, setupGuideState.open]);

  const canAccessSystemAdmin = useMemo(() => {
    const isSim = Boolean(profileData?.isSimulated);
    const effectiveBreakGlass = isSim ? false : Boolean(isMasterKeyActive);
    return Boolean(
      (!isSim && profileData?.isSystemAdmin === true) ||
        effectiveBreakGlass ||
        canManageMembersOrTags({
          profileData,
          permissionsMatrice,
          tagsDisponibles,
          effectiveUserTags: userTags,
          targetGroupId: profileData?.groupId,
          breakGlassActive: effectiveBreakGlass
        })
    );
  }, [profileData, permissionsMatrice, tagsDisponibles, userTags, isMasterKeyActive]);

  const canAccessDestination = useCallback(
    (action) => {
      if (!action) return false;
      if (action.type === 'open-wizard') return Boolean(hasAccessConfig);
      if (action.type === 'start-tour') {
        return availableTours.some((tour) => tour.id === action.tourId);
      }
      if (action.type === 'navigate-view' && action.viewName === 'system-admin') {
        return canAccessSystemAdmin;
      }
      if (action.type === 'navigate-tab') {
        if (action.tabId === 'diffusion-contacts') {
          return Boolean(checkTabAccess?.('gigs-pipeline', 'diffusion'));
        }
        if (action.tabId === 'config-badges') {
          return Boolean(
            canAccessSystemAdmin ||
              checkTabAccess?.('config-badges', 'config') ||
              checkTabAccess?.('config-security', 'config')
          );
        }
        return Boolean(checkTabAccess?.(action.tabId, action.poleId));
      }
      return false;
    },
    [hasAccessConfig, availableTours, canAccessSystemAdmin, checkTabAccess]
  );

  const navigateToDestinationTab = useCallback(
    (poleId, tabId) => {
      if (tabId === 'diffusion-contacts') {
        try { sessionStorage.setItem('og_diffusion_next_tab', 'contacts'); } catch { /* Ignorer */ }
        if (onNavigateToPole) onNavigateToPole('diffusion', 'gigs-pipeline');
        if (onNavigateToTab) onNavigateToTab('gigs-pipeline');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('og:open-diffusion-subtab', { detail: { tab: 'contacts' } }));
        }
        return;
      }
      if (onNavigateToPole) onNavigateToPole(poleId, tabId);
      if (onNavigateToTab && tabId) onNavigateToTab(tabId);
    },
    [onNavigateToPole, onNavigateToTab]
  );

  const navigateToView = useCallback(
    (viewName) => {
      if (viewName === 'system-admin') {
        if (onNavigateToPole) onNavigateToPole(null);
        if (onNavigateToTab) onNavigateToTab('system-admin');
      }
    },
    [onNavigateToPole, onNavigateToTab]
  );

  const startTourById = useCallback(
    (tourId) => {
      const targetTour = availableTours.find((tour) => tour.id === tourId);
      if (targetTour && startTour) startTour(targetTour);
    },
    [availableTours, startTour]
  );

  return {
    setupGuideState,
    openSetupGuide,
    closeSetupGuide,
    canAccessDestination,
    navigateToDestinationTab,
    navigateToView,
    startTourById
  };
}
