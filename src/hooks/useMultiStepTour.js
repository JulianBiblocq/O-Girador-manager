import { useState, useEffect, useCallback } from 'react';

export const OPEN_GUIDED_TOURS_EVENT = 'og-open-guided-tours-launcher';

/**
 * Ouvre la fenêtre de sélection des parcours guidés complets depuis n'importe quel écran.
 */
export function openGuidedToursLauncher() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_GUIDED_TOURS_EVENT));
  }
}

/**
 * Hook de pilotage d'un parcours guidé complet multi-onglets avec navigation automatique
 * entre pôles/onglets et mémorisation de complétion par parcours.
 */
export function useMultiStepTour({
  currentPole,
  currentTab,
  onNavigateToPole,
  onNavigateToTab
}) {
  const [isLauncherOpen, setIsLauncherOpen] = useState(false);
  const [activeTour, setActiveTour] = useState(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  const navigateToStepLocation = useCallback((step) => {
    if (!step) return;
    if (step.pole && step.pole !== currentPole && onNavigateToPole) {
      onNavigateToPole(step.pole, step.tab);
    }
    if (step.tab && step.tab !== currentTab && onNavigateToTab) {
      onNavigateToTab(step.tab);
    }
  }, [currentPole, currentTab, onNavigateToPole, onNavigateToTab]);

  useEffect(() => {
    const handleOpen = () => setIsLauncherOpen(true);
    window.addEventListener(OPEN_GUIDED_TOURS_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_GUIDED_TOURS_EVENT, handleOpen);
  }, []);

  const openLauncher = useCallback(() => setIsLauncherOpen(true), []);
  const closeLauncher = useCallback(() => setIsLauncherOpen(false), []);

  const startTour = useCallback((tour) => {
    if (!tour || !Array.isArray(tour.steps) || tour.steps.length === 0) return;
    setIsLauncherOpen(false);
    setActiveTour(tour);
    setCurrentStepIndex(0);
    navigateToStepLocation(tour.steps[0]);
  }, [navigateToStepLocation]);

  const goToStep = useCallback((nextIndex) => {
    if (!activeTour || !Array.isArray(activeTour.steps)) return;
    const bounded = Math.max(0, Math.min(nextIndex, activeTour.steps.length - 1));
    setCurrentStepIndex(bounded);
    navigateToStepLocation(activeTour.steps[bounded]);
  }, [activeTour, navigateToStepLocation]);

  const closeTour = useCallback(() => {
    setActiveTour(null);
    setCurrentStepIndex(0);
  }, []);

  const completeTour = useCallback(() => {
    if (activeTour?.id && typeof window !== 'undefined') {
      try {
        localStorage.setItem(`full_tour_completed_${activeTour.id}`, 'true');
      } catch (err) {
        console.warn("Impossible d'enregistrer la complétion du parcours :", err);
      }
    }
    setActiveTour(null);
    setCurrentStepIndex(0);
  }, [activeTour]);

  return {
    isLauncherOpen,
    openLauncher,
    closeLauncher,
    activeTour,
    currentStepIndex,
    startTour,
    goToStep,
    closeTour,
    completeTour
  };
}
