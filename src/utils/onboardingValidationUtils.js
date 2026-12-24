/**
 * Configuration par défaut et validation pure des champs obligatoires d'inscription (`Onboarding.jsx`).
 */
import { normalizeMemberGenderField } from './birthdayRoleUtils.js';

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

const FIELD_LABEL_KEYS = {
  telephone: 'onboarding.phone',
  adresse: 'onboarding.adresse',
  surnom: 'onboarding.surnom',
  tailleTshirt: 'onboarding.tshirtSize',
  taillePantalon: 'onboarding.pantSize',
  droitImage: 'onboarding.imageRights',
  aptitudeMedicale: 'onboarding.medicalCert',
  lateralite: 'onboarding.lateralite',
  dateNaissance: 'onboarding.birthdate'
};

/**
 * Construit l'état initial du formulaire d'inscription adhérent depuis l'utilisateur Auth et un éventuel profil partiel.
 *
 * @param {Object} params Utilisateur connecté et profil partiel existant
 * @returns {Object} État initial du formulaire `Onboarding`
 */
export function buildInitialOnboardingFormData(user = null, profileData = null) {
  const nameParts = user?.displayName ? user.displayName.split(' ') : [];
  const initialFirstName = profileData?.prenom || nameParts[0] || '';
  const initialLastName = profileData?.nom || nameParts.slice(1).join(' ') || '';

  return {
    firstName: initialFirstName,
    lastName: initialLastName,
    phone: profileData?.telephone || '',
    adresseRue: profileData?.adresseRue || '',
    adresseCP: profileData?.adresseCP || '',
    adresseVille: profileData?.adresseVille || '',
    surnom: profileData?.surnom || '',
    tailleTshirt: profileData?.tailleTshirt || 'M',
    taillePantalon: profileData?.taillePantalon || 'M',
    droitImage: Boolean(profileData?.droitImage),
    aptitudeMedicale: Boolean(profileData?.aptitudeMedicale),
    lateralite: profileData?.lateralite || 'droitier',
    dateNaissance: profileData?.dateNaissance || '',
    instrument: profileData?.instrument || '',
    instrumentSecondaire: profileData?.instrumentSecondaire || '',
    voeuPrincipal: profileData?.voeuPrincipal || '',
    voeuSecondaire: profileData?.voeuSecondaire || '',
    instrumentsJoues: Array.isArray(profileData?.instrumentsJoues) ? profileData.instrumentsJoues : [],
    voeuxInstruments: Array.isArray(profileData?.voeuxInstruments) ? profileData.voeuxInstruments : [],
    pratiqueDanse: Boolean(profileData?.pratiqueDanse),
    pratiquePercussion: profileData?.pratiquePercussion !== undefined ? Boolean(profileData.pratiquePercussion) : true,
    hasDeclaredPupitre: Boolean(profileData?.instrumentDeclare),
    instrumentDeclare: profileData?.instrumentDeclare || '',
    genre: normalizeMemberGenderField(profileData),
    afficherTelephone: profileData?.afficherTelephone !== undefined ? Boolean(profileData.afficherTelephone) : true,
    afficherDateNaissance: Boolean(profileData?.afficherDateNaissance),
    visibiliteAdresse: profileData?.visibiliteAdresse || 'ville',
    publierTelephone: profileData?.publierTelephone !== undefined ? Boolean(profileData.publierTelephone) : true,
    publierDateNaissance: Boolean(profileData?.publierDateNaissance)
  };
}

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
  hasDanceSection = true,
  t = (k) => k
}) {
  const isDanse = hasDanceSection ? Boolean(formData.pratiqueDanse) : false;
  const isPercussion = hasDanceSection ? Boolean(formData.pratiquePercussion) : true;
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
  if (isPercussion && Boolean(formData.hasDeclaredPupitre) && !String(formData.instrumentDeclare || '').trim()) {
    missing.push({
      key: 'instrumentDeclare',
      label: t('onboarding.currentPupitreLabel') || 'Mon pupitre actuel',
      anchorId: 'field-instrumentDeclare'
    });
  }

  Object.keys(fieldsConfig || {}).forEach((key) => {
    if (!isFieldRequired(key)) return;
    const translatedKey = FIELD_LABEL_KEYS[key];
    const translatedLabel = translatedKey ? t(translatedKey) : '';
    const label = (translatedLabel && translatedLabel !== translatedKey)
      ? translatedLabel
      : (fieldsConfig[key]?.label || key);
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
