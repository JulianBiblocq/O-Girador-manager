import { useState, useEffect } from 'react';
import { ensureDualCombinedSealsIfMissing } from '../utils/sealStorageSync';
import { OPEN_ONBOARDING_WIZARD_EVENT } from '../config/setup-guide';

/**
 * Gère l'état d'ouverture de l'Assistant rapide (4 étapes) :
 * - Déclenchement automatique unique pour une association neuve non encore configurée
 * - Ouverture manuelle globale via l'événement `og-open-onboarding-wizard`.
 */
export function useOnboardingWizardTrigger({
  isVitrineMode,
  user,
  isAdministrativeUser,
  associationData
}) {
  const [showOnboardingWizard, setShowOnboardingWizard] = useState(false);
  const [hasTriggeredAuto, setHasTriggeredAuto] = useState(false);

  useEffect(() => {
    const hasConfiguredIdentity = Boolean(
      associationData?.branding?.logoUrl ||
        associationData?.logoUrl ||
        associationData?.combinedLogoUrl ||
        associationData?.customDomains?.length
    );
    if (!isVitrineMode && user && isAdministrativeUser && associationData) {
      ensureDualCombinedSealsIfMissing(associationData.id, associationData, true);
      if (associationData.onboardingCompleted === false && !hasConfiguredIdentity && !hasTriggeredAuto) {
        setShowOnboardingWizard(true);
        setHasTriggeredAuto(true);
      }
    }
  }, [isVitrineMode, user, isAdministrativeUser, associationData, hasTriggeredAuto]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOpenWizard = () => setShowOnboardingWizard(true);
    window.addEventListener(OPEN_ONBOARDING_WIZARD_EVENT, handleOpenWizard);
    return () => window.removeEventListener(OPEN_ONBOARDING_WIZARD_EVENT, handleOpenWizard);
  }, []);

  return { showOnboardingWizard, setShowOnboardingWizard };
}
