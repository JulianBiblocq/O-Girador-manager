import { buildProfileVehicleFields } from './carpoolBulkyUtils.js';
import { resolveCategory } from './categoryUtils.js';
import { normalizeMemberGenderField } from './birthdayRoleUtils.js';

/**
 * Formate l'adresse postale complète d'un profil adhérent à partir des champs structurés ou hérités.
 *
 * @param {Object|null} pd Données brutes du profil membre
 * @returns {string} Adresse postale lisible
 */
export function getProfileFullAddress(pd) {
  if (!pd) return '';
  if (pd.adresse && typeof pd.adresse === 'string' && pd.adresse.trim()) return pd.adresse;
  const parts = [pd.adresseRue, pd.adresseCP || pd.adresseCodePostal, pd.adresseVille].filter(Boolean);
  return parts.join(', ');
}

/**
 * Construit l'état initial complet du formulaire d'édition « Mon Profil » depuis les données Firestore.
 *
 * @param {Object|null} profileData Document utilisateur Firestore
 * @returns {Object} État normalisé du formulaire `useUserProfile`
 */
export function buildProfileFormData(profileData) {
  const showPhone = profileData?.afficherTelephone !== undefined
    ? profileData.afficherTelephone
    : (profileData?.publierTelephone !== undefined ? profileData.publierTelephone : true);
  const showBirthday = profileData?.afficherDateNaissance !== undefined
    ? profileData.afficherDateNaissance
    : (profileData?.publierDateNaissance !== undefined ? profileData.publierDateNaissance : false);
  const showCity = profileData?.afficherVille !== undefined
    ? profileData.afficherVille
    : (profileData?.visibiliteAdresse !== 'masquee');
  const volunteerOld = profileData?.volontaireAncienInstrument !== undefined
    ? profileData.volontaireAncienInstrument
    : (profileData?.accordRenfortAncienInstrument || false);

  return {
    prenom: profileData?.prenom || '',
    nom: profileData?.nom || '',
    instrument: profileData?.instrument || profileData?.instrumentPrincipal || '',
    instrumentPrincipal: profileData?.instrumentPrincipal || profileData?.instrument || '',
    instrumentSecondaire: profileData?.instrumentSecondaire || '',
    pratiquePercussion: profileData?.pratiquePercussion !== undefined ? profileData.pratiquePercussion : true,
    pratiqueDanse: profileData?.pratiqueDanse !== undefined
      ? profileData.pratiqueDanse
      : (profileData?.instrument === 'Danse' || (Array.isArray(profileData?.instrumentsJoues) && profileData.instrumentsJoues.includes('Danse'))),
    estAncienMembre: profileData?.estAncienMembre !== undefined
      ? profileData.estAncienMembre
      : Boolean(profileData?.instrument || profileData?.instrumentPrincipal),
    voeuxInstruments: Array.isArray(profileData?.voeuxInstruments)
      ? profileData.voeuxInstruments
      : ([profileData?.voeuPrincipal, profileData?.voeuSecondaire, profileData?.voeuTertiaire].filter(Boolean)),
    souhaiteChangerInstrument: profileData?.souhaiteChangerInstrument || false,
    volontaireAncienInstrument: volunteerOld,
    accordRenfortAncienInstrument: volunteerOld,
    voeuPrincipal: profileData?.voeuPrincipal || '',
    voeuSecondaire: profileData?.voeuSecondaire || '',
    voeuTertiaire: profileData?.voeuTertiaire || '',
    instrumentsJoues: profileData?.instrumentsJoues || ([profileData?.instrument, profileData?.instrumentSecondaire].filter(Boolean)),
    telephone: profileData?.telephone || profileData?.phone || '',
    phone: profileData?.phone || profileData?.telephone || '',
    adresse: getProfileFullAddress(profileData),
    adresseRue: profileData?.adresseRue || profileData?.adresse || '',
    adresseCP: profileData?.adresseCP || profileData?.adresseCodePostal || '',
    adresseVille: profileData?.adresseVille || '',
    surnom: profileData?.surnom || '',
    tailleTshirt: profileData?.tailleTshirt || profileData?.mensurations?.tailleHaut || 'M',
    taillePantalon: profileData?.taillePantalon || profileData?.mensurations?.tailleBas || 'M',
    droitImage: profileData?.droitImage !== undefined ? profileData.droitImage : true,
    aptitudeMedicale: profileData?.aptitudeMedicale !== undefined ? profileData.aptitudeMedicale : false,
    lateralite: profileData?.lateralite || 'droitier',
    dateNaissance: profileData?.dateNaissance || '',
    genre: normalizeMemberGenderField(profileData),
    afficherTelephone: showPhone,
    afficherVille: showCity,
    afficherDateNaissance: showBirthday,
    visibiliteAdresse: profileData?.visibiliteAdresse || 'ville',
    publierTelephone: showPhone,
    publierDateNaissance: showBirthday,
    dietaryRestrictions: Array.isArray(profileData?.dietaryRestrictions) ? profileData.dietaryRestrictions : [],
    allergies: profileData?.allergies || '',
    niveauxParInstrument: profileData?.niveauxParInstrument || {},
    ...buildProfileVehicleFields(profileData, profileData),
    iban: profileData?.iban || profileData?.ribIban || ''
  };
}

/**
 * Traduit une liste de clés de champs obligatoires manquants en libellés visibles FR / PT-BR.
 *
 * @param {string[]} missingKeys Clés techniques des champs requis manquants
 * @param {Function} t Fonction de traduction bilingue
 * @returns {string[]} Libellés traduits
 */
export function getMissingProfileFieldLabels(missingKeys = [], t = (k) => k) {
  const keyMap = {
    telephone: 'onboarding.phone',
    surnom: 'onboarding.surnom',
    adresse: 'onboarding.adresse',
    tailleTshirt: 'onboarding.tshirtSize',
    taillePantalon: 'onboarding.pantSize',
    lateralite: 'onboarding.lateralite',
    dateNaissance: 'onboarding.birthdate',
    droitImage: 'onboarding.imageRights',
    aptitudeMedicale: 'onboarding.medicalCert'
  };
  return (missingKeys || []).map((k) => (keyMap[k] ? t(keyMap[k]) : k));
}

/**
 * Traduit le libellé d'affichage d'un type de véhicule tout en préservant les clés techniques Firestore.
 *
 * @param {string} rawType Valeur technique persistée (`Citadine`, `Berline`, `Break / Ludospace`, etc.)
 * @param {Function} t Fonction de traduction bilingue
 * @returns {string} Libellé traduit
 */
export function translateVehicleTypeLabel(rawType, t = (k) => k) {
  const map = {
    Citadine: 'profileUi.vehicleTypeCity',
    Berline: 'profileUi.vehicleTypeSedan',
    'Break / Ludospace': 'userProfile.vehicleTypeBreak',
    'Monospace / SUV': 'profileUi.vehicleTypeSuv',
    'Van / Utilitaire': 'profileUi.vehicleTypeVan'
  };
  return map[rawType] ? t(map[rawType]) : rawType;
}

/**
 * Traduit un niveau musical ou chorégraphique de profil adhérent.
 *
 * @param {string} rawLevel Niveau brut stocké dans Firestore
 * @param {Function} t Fonction de traduction bilingue
 * @returns {string} Libellé traduit
 */
export function translateProfileLevelLabel(rawLevel, t) {
  const norm = String(rawLevel || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const keyMap = {
    decouverte: 'pedagogy.stageDecouverte',
    pratique: 'pedagogy.stagePratique',
    alaise: 'pedagogy.stageAlaise',
    referent: 'pedagogy.stageReferent',
    debutant: 'userProfile.levelBeginner',
    confirme: 'userProfile.levelConfirmSimple'
  };
  if (keyMap[norm] && typeof t === 'function') {
    const translated = t(keyMap[norm]);
    if (translated && translated !== keyMap[norm]) return translated;
  }
  return resolveCategory(rawLevel);
}
