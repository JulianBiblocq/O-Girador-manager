/**
 * Helpers purs d'initialisation et de sérialisation du formulaire de la modale
 * d'édition complète d'un membre (MemberProfileEditModal).
 * Garantit la synchronisation stricte des sous-rôles via buildMemberInstrumentValidationPatch.
 */
import { VALID_SYSTEM_ROLES } from './roleMigration.js';
import { readMemberPupitreRoles } from './pupitreSpecialtiesUtils.js';
import { buildMemberInstrumentValidationPatch } from './memberInstrumentAssignmentUtils.js';
import { dedupePupitresByKey } from './memberRsvpOptionsUtils.js';
import { normalizeGenderToken } from './birthdayRoleUtils.js';

/** Normalise le champ `genre` d'une fiche membre vers les valeurs canoniques du sélecteur (`homme` | `femme` | `autre`). */
function normalizeMemberGenderValue(rawGender) {
  const g = normalizeGenderToken(rawGender);
  if (g === 'homme' || g === 'masculin' || g === 'masculino' || g === 'male' || g === 'm') {
    return 'homme';
  }
  if (g === 'femme' || g === 'feminin' || g === 'feminino' || g === 'female' || g === 'f') {
    return 'femme';
  }
  return 'autre';
}

/**
 * Construit l'état initial du formulaire d'édition complète depuis la fiche Firestore du membre.
 * @param {Object} userItem
 * @param {Record<string, Object>} specialtiesMap
 * @returns {Object}
 */
export function buildInitialMemberFormData(userItem, specialtiesMap = {}) {
  const initialPrimary = userItem?.instrument || userItem?.instrumentPrincipal || '';
  const initialSecondary = userItem?.instrumentSecondaire || '';
  const dietaryText = Array.isArray(userItem?.dietaryRestrictions)
    ? userItem.dietaryRestrictions.join(', ')
    : (userItem?.dietaryRestrictions || '');

  return {
    prenom: userItem?.prenom || '',
    nom: userItem?.nom || '',
    surnom: userItem?.surnom || '',
    genre: normalizeMemberGenderValue(userItem?.genre),
    telephone: userItem?.telephone || '',
    adresseRue: userItem?.adresseRue || userItem?.adresse || '',
    adresseCP: userItem?.adresseCP || '',
    adresseVille: userItem?.adresseVille || '',
    dateNaissance: userItem?.dateNaissance || '',
    tailleTshirt: userItem?.tailleTshirt || 'M',
    taillePantalon: userItem?.taillePantalon || 'M',
    lateralite: userItem?.lateralite || 'droitier',
    droitImage: userItem?.droitImage !== false,
    aptitudeMedicale: userItem?.aptitudeMedicale === true,
    role: userItem?.role || 'membre',
    niveau: userItem?.niveau || userItem?.niveauMusique || 'aucun',
    niveauDanse: userItem?.niveauDanse || 'aucun',
    instrument: initialPrimary,
    instrumentSecondaire: initialSecondary,
    primaryRoles: readMemberPupitreRoles(userItem, initialPrimary, specialtiesMap),
    secondaryRoles: readMemberPupitreRoles(userItem, initialSecondary, specialtiesMap),
    voeuPrincipal: userItem?.voeuPrincipal || '',
    voeuSecondaire: userItem?.voeuSecondaire || '',
    voeuTertiaire: userItem?.voeuTertiaire || '',
    pratiquePercussion: userItem?.pratiquePercussion !== false,
    pratiqueDanse: userItem?.pratiqueDanse === true,
    estAncienMembre: userItem?.estAncienMembre === true,
    souhaiteChangerInstrument: userItem?.souhaiteChangerInstrument === true,
    accordRenfortAncienInstrument: userItem?.accordRenfortAncienInstrument === true,
    dietaryRestrictionsText: dietaryText,
    allergies: userItem?.allergies || '',
    tags: Array.isArray(userItem?.tags) ? [...userItem.tags] : [],
    instrumentsJoues: Array.isArray(userItem?.instrumentsJoues)
      ? [...userItem.instrumentsJoues]
      : (initialPrimary ? [initialPrimary] : []),
    niveauxParInstrument: userItem?.niveauxParInstrument || {}
  };
}

/**
 * Construit le payload Firestore complet prêt à enregistrer depuis MemberProfileEditModal,
 * en synchronisant specialitesPupitres, champs legacy et renfort ancien membre.
 * @param {Object} params
 * @returns {Object}
 */
export function buildMemberProfileSavePayload({
  userItem,
  formData,
  activeSelectedPupitres = [],
  finalNiveaux = {},
  specialtiesMap = {}
}) {
  const cleanRestrictions = formData.dietaryRestrictionsText
    ? formData.dietaryRestrictionsText.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const instrumentPatch = buildMemberInstrumentValidationPatch({
    memberDoc: {
      ...userItem,
      accordRenfortAncienInstrument: formData.accordRenfortAncienInstrument
    },
    nextPrimary: formData.instrument,
    nextSecondary: formData.instrumentSecondaire,
    explicitPrimaryRoles: formData.primaryRoles,
    explicitSecondaryRoles: formData.secondaryRoles,
    specialtiesMap,
    clearWishes: false
  });

  const mergedInstrumentsJoues = dedupePupitresByKey([
    ...activeSelectedPupitres,
    instrumentPatch.instrumentPrincipal,
    instrumentPatch.instrumentSecondaire
  ]);

  return {
    ...instrumentPatch,
    prenom: formData.prenom.trim(),
    nom: formData.nom.trim(),
    surnom: formData.surnom.trim(),
    genre: formData.genre,
    telephone: formData.telephone.trim(),
    adresseRue: formData.adresseRue.trim(),
    adresseCP: formData.adresseCP.trim(),
    adresseVille: formData.adresseVille.trim(),
    dateNaissance: formData.dateNaissance,
    tailleTshirt: formData.tailleTshirt,
    taillePantalon: formData.taillePantalon,
    lateralite: formData.lateralite,
    droitImage: formData.droitImage,
    aptitudeMedicale: formData.aptitudeMedicale,
    role: VALID_SYSTEM_ROLES.includes(formData.role) ? formData.role : 'membre',
    niveau: formData.niveau,
    niveauDanse: formData.niveauDanse,
    voeuPrincipal: formData.voeuPrincipal,
    voeuSecondaire: formData.voeuSecondaire,
    voeuTertiaire: formData.voeuTertiaire,
    pratiquePercussion: formData.pratiquePercussion,
    pratiqueDanse: formData.pratiqueDanse,
    estAncienMembre: formData.estAncienMembre,
    souhaiteChangerInstrument: formData.souhaiteChangerInstrument,
    accordRenfortAncienInstrument: formData.accordRenfortAncienInstrument,
    dietaryRestrictions: cleanRestrictions,
    allergies: formData.allergies.trim(),
    tags: formData.tags,
    instrumentsJoues: mergedInstrumentsJoues,
    niveauxParInstrument: finalNiveaux
  };
}
