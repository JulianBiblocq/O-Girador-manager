/**
 * Construit l'état initial du formulaire d'assistant de premier démarrage
 * à partir des réglages courants de l'association et de la langue active.
 *
 * @param {Object} associationSettings Réglages courants de l'association
 * @param {Function} t Fonction de traduction bilingue FR / PT-BR
 * @param {Object} [defaultBranding] Charte visuelle par défaut de repli
 * @returns {Object} État initial du wizard
 */
export function buildInitialOnboardingWizardData(associationSettings = {}, t = (k) => k, defaultBranding = {}) {
  const defaultOptions = [
    {
      id: 'cotis_defaut_1',
      nom: t('onboardingUi.wizDefaultFormulaName'),
      tarif: 135,
      description: t('onboardingUi.wizDefaultFormulaDesc')
    }
  ];

  return {
    nom: associationSettings.nom || '',
    branding: associationSettings.branding || defaultBranding,
    instrumentsDisponibles: associationSettings.instrumentsDisponibles || [],
    majoriteFeminine: Boolean(associationSettings.majoriteFeminine),
    montantAdhesion: associationSettings.montantAdhesion !== undefined ? associationSettings.montantAdhesion : 10,
    optionsCotisation: associationSettings.optionsCotisation || defaultOptions,
    invitedBureauEmails: []
  };
}

/**
 * Construit la liste des intitulés d'étapes traduits pour la barre de progression du wizard.
 *
 * @param {Function} t Fonction de traduction bilingue FR / PT-BR
 * @returns {Array<{ num: number, label: string }>} Étapes numérotées
 */
export function buildOnboardingWizardStepTitles(t = (k) => k) {
  return [
    { num: 1, label: t('onboardingUi.wizStep1Short') },
    { num: 2, label: t('onboardingUi.wizStep2Short') },
    { num: 3, label: t('onboardingUi.wizStep3Short') },
    { num: 4, label: t('onboardingUi.wizStep4Short') }
  ];
}

/**
 * Construit les intitulés traduits des 3 étapes du wizard d'initialisation d'association.
 */
export function buildHubSetupStepTitles(t = (k) => k) {
  return [
    { num: 1, label: t('lot2.hubSetup.step1Label') },
    { num: 2, label: t('lot2.hubSetup.step2Label') },
    { num: 3, label: t('lot2.hubSetup.step3Label') }
  ];
}
