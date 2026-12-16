import React, { useMemo } from 'react';
import { getAvailableFullTours } from '../../config/fullToursConfig';
import { useMultiStepTour } from '../../hooks/useMultiStepTour';
import { useAdminSetupGuideHost } from '../../hooks/useAdminSetupGuideHost';
import GuidedToursLauncherModal from './GuidedToursLauncherModal';
import PoleTourOverlay from './PoleTourOverlay';
import AdminSetupGuideModal from '../setup-guide/AdminSetupGuideModal';

/**
 * Hôte global des parcours guidés multi-onglets et du Guide de mise en route
 * monté dans `LayoutShell`.
 */
export default function GuidedToursHost({
  profileData,
  associationData = null,
  hasAccessConfig = false,
  permissionsMatrice,
  userTags,
  tagsDisponibles,
  isMasterKeyActive,
  checkTabAccess,
  currentPole,
  currentTab,
  onNavigateToPole,
  onNavigateToTab
}) {
  const availableTours = useMemo(
    () =>
      getAvailableFullTours({
        profileData,
        permissionsMatrice,
        userTags,
        tagsDisponibles,
        isMasterKeyActive,
        checkTabAccess
      }),
    [profileData, permissionsMatrice, userTags, tagsDisponibles, isMasterKeyActive, checkTabAccess]
  );

  const {
    isLauncherOpen,
    closeLauncher,
    activeTour,
    currentStepIndex,
    startTour,
    goToStep,
    closeTour,
    completeTour
  } = useMultiStepTour({
    currentPole,
    currentTab,
    onNavigateToPole,
    onNavigateToTab
  });

  const guideHost = useAdminSetupGuideHost({
    hasAccessConfig,
    profileData,
    permissionsMatrice,
    userTags,
    tagsDisponibles,
    isMasterKeyActive,
    checkTabAccess,
    availableTours,
    onNavigateToPole,
    onNavigateToTab,
    startTour
  });

  const groupId = profileData?.groupId || associationData?.id;

  return (
    <>
      <GuidedToursLauncherModal
        isOpen={isLauncherOpen}
        availableTours={availableTours}
        onSelectTour={startTour}
        onClose={closeLauncher}
        hasAccessConfig={hasAccessConfig}
        groupId={groupId}
        uid={profileData?.uid}
        associationData={associationData}
        onOpenSetupGuide={guideHost.openSetupGuide}
      />

      {hasAccessConfig && guideHost.setupGuideState.open && (
        <AdminSetupGuideModal
          isOpen={guideHost.setupGuideState.open}
          initialTabId={guideHost.setupGuideState.tabId}
          onClose={guideHost.closeSetupGuide}
          groupId={groupId}
          uid={profileData?.uid}
          associationData={associationData}
          canAccessDestination={guideHost.canAccessDestination}
          onNavigateToTab={guideHost.navigateToDestinationTab}
          onNavigateToView={guideHost.navigateToView}
          onStartTour={guideHost.startTourById}
        />
      )}

      {activeTour && (
        <PoleTourOverlay
          fullTour={activeTour}
          controlledStepIndex={currentStepIndex}
          onStepChange={goToStep}
          isOpen={Boolean(activeTour)}
          onClose={closeTour}
          onComplete={completeTour}
        />
      )}
    </>
  );
}
