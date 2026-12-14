import React, { useMemo } from 'react';
import { getAvailableFullTours } from '../../config/fullToursConfig';
import { useMultiStepTour } from '../../hooks/useMultiStepTour';
import GuidedToursLauncherModal from './GuidedToursLauncherModal';
import PoleTourOverlay from './PoleTourOverlay';

/**
 * Hôte global des parcours guidés complets multi-onglets monté dans `LayoutShell`.
 */
export default function GuidedToursHost({
  profileData,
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

  return (
    <>
      <GuidedToursLauncherModal
        isOpen={isLauncherOpen}
        availableTours={availableTours}
        onSelectTour={startTour}
        onClose={closeLauncher}
      />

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
