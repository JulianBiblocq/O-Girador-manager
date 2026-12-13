/**
 * Configuration par défaut et validation pure des champs obligatoires d'inscription (`Onboarding.jsx`).
 */

export const DEFAULT_ONBOARDING_FIELDS_CONFIG = {
  telephone: { key: 'telephone', label: 'Téléphone', enabled: true, filledBy: 'member', isRequired: false },
  adresse: { key: 'adresse', label: 'Adresse physique', enabled: true, filledBy: 'member', isRequired: false },
  surnom: { key: 'surnom', label: 'Surnom', enabled: true, filledBy: 'member', isRequired: false },
  tailleTshirt: { key: 'tailleTshirt', label: 'Taille T-shirt', enabled: true, filledBy: 'member', isRequired: false },
  taillePantalon: { key: 'taillePantalon', label: 'Taille Pantalon/Bas', enabled: true, filledBy: 'member', isRequired: false },
  droitImage: { key: 'droitImage', label: "Droit à l'image", enabled: true, filledBy: 'member', isRequired: false },
  aptitudeMedicale: { key: 'aptitudeMedicale', label: 'Aptitude médicale', enabled: true, filledBy: 'member', isRequired: false },
  lateralite: { key: 'lateralite', label: 'Latéralité (Gaucher/Droitier)', enabled: true, filledBy: 'member', isRequired: false },
  dateNaissance: { key: 'dateNaissance', label: 'Date de naissance', enabled: true, filledBy: 'member', isRequired: false },
  niveaux: { key: 'niveaux', label: 'Affichage des niveaux dans le trombinoscope', enabled: true, filledBy: 'admin', isRequired: false }
};

const TEXT_FIELD_MAPPING = {
  telephone: 'phone',
  surnom: 'surnom',
  adresse: 'adresseRue',
  tailleTshirt: 'tailleTshirt',
  taillePantalon: 'taillePantalon',
  lateralite: 'lateralite',
  dateNaissance: 'dateNaissance'
};

/**
 * Collecte la liste ordonnée des champs requis manquants lors de la soumission du formulaire.
 *
 * @param {Object} params État du formulaire et configuration de l'association
 * @returns {Array<{ key: string, label: string, anchorId: string }>} Liste des champs manquants
 */
export function collectOnboardingMissingFields({
  formData = {},
  fieldsConfig = {},
  isFieldRequired = () => false,
  demanderDroitImage = false,
  demanderAttestationSante = false,
  t = (k) => k
}) {
  const isDanse = Boolean(formData.pratiqueDanse);
  const isPercussion = Boolean(formData.pratiquePercussion);
  const isAncien = Boolean(formData.estAncienMembre);
  const cleanVoeux = isPercussion && Array.isArray(formData.voeuxInstruments)
    ? formData.voeuxInstruments.filter(Boolean)
    : [];
  const missing = [];

  if (!String(formData.firstName || '').trim()) {
    missing.push({ key: 'firstName', label: t('onboarding.firstName') || 'Prénom', anchorId: 'field-firstName' });
  }
  if (!String(formData.lastName || '').trim()) {
    missing.push({ key: 'lastName', label: t('onboarding.lastName') || 'Nom de famille', anchorId: 'field-lastName' });
  }
  if (!isPercussion && !isDanse) {
    missing.push({
      key: 'discipline',
      label: t('onboarding.discipline') || 'Discipline (Percussion ou Danse)',
      anchorId: 'field-discipline'
    });
  }
  if (isAncien && isPercussion) {
    if (!String(formData.instrumentPrincipal || '').trim()) {
      missing.push({
        key: 'instrumentPrincipal',
        label: t('onboarding.currentInstrument') || 'Instrument actuel',
        anchorId: 'field-instrumentPrincipal'
      });
    }
    if (formData.souhaiteChangerInstrument && cleanVoeux.length === 0) {
      missing.push({
        key: 'voeuxInstruments',
        label: t('onboarding.newInstrumentWish') || "Au moins 1 nouveau vœu d'instrument",
        anchorId: 'field-instrumentPrincipal'
      });
    }
  }

  Object.keys(fieldsConfig || {}).forEach((key) => {
    if (!isFieldRequired(key)) return;
    const label = fieldsConfig[key]?.label || key;
    const formProp = TEXT_FIELD_MAPPING[key];
    if (formProp) {
      if (!String(formData[formProp] || '').trim()) {
        missing.push({ key, label, anchorId: `field-${key}` });
      }
      return;
    }
    if (key === 'droitImage' && demanderDroitImage && !formData.droitImage) {
      missing.push({ key, label, anchorId: 'field-droitImage' });
    } else if (key === 'aptitudeMedicale' && demanderAttestationSante && !formData.aptitudeMedicale) {
      missing.push({ key, label, anchorId: 'field-aptitudeMedicale' });
    }
  });

  return missing;
}
