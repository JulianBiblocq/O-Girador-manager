/**
 * Utilitaires purs de construction et de conformité du payload d'inscription (`Onboarding.jsx`).
 * Garantit l'alignement strict avec les règles Firestore (`canSelfAssignUserGroup`,
 * `isCleanSelfCreatedUserPayload`, `canCreateUserDoc`, `canUpdateUserDoc`).
 */

import { sanitizeUserDocPayload } from './firestoreUtils.js';
import {
  ALLOWED_SELF_CREATED_ROLES,
  LOCKED_USER_PRIVILEGE_KEYS,
  FORBIDDEN_SELF_WRITE_KEYS
} from './onboardingRuleConstants.js';

export { LOCKED_USER_PRIVILEGE_KEYS, ALLOWED_SELF_CREATED_ROLES };

/**
 * Détermine si un compte en cours d'onboarding peut être auto-activé (`isNew: false, status: 'active'`)
 * selon les cas explicitement autorisés par `canSelfAssignUserGroup` et `canUpdateUserDoc`.
 *
 * @param {Object} params Contexte de validation serveur du compte
 * @returns {boolean} true uniquement si une pré-validation serveur légitime existe
 */
export function canAutoActivateOnOnboarding({
  hasVerifiedPendingPayment = false,
  reconciledFromDocId = '',
  isAssociationOwner = false,
  isNewAssociation = false,
  hasExistingProfile = false,
  existingGroupId = ''
} = {}) {
  // Un brouillon existant sans groupId doit obligatoirement passer par le sas pending (`canUpdateUserDoc`)
  if (hasExistingProfile && !String(existingGroupId || '').trim()) {
    return false;
  }
  return Boolean(
    hasVerifiedPendingPayment ||
    String(reconciledFromDocId || '').trim() ||
    isAssociationOwner ||
    isNewAssociation
  );
}

/**
 * Construit et assainit le document `users/{uid}` pour l'écriture Firestore de fin d'onboarding.
 *
 * @param {Object} params Données du formulaire, contexte Auth/association et droits calculés
 * @returns {Object} Payload Firestore conforme pour `setDoc(..., { merge: true })`
 */
export function buildOnboardingUserPayload({
  formData = {},
  user = null,
  verifiedGroupId = '',
  profileData = null,
  pendingPaymentInfo = null,
  hasVerifiedPendingPayment = false,
  isAssociationOwner = false,
  isNewAssociation = false,
  isFieldVisible = () => true,
  demanderDroitImage = false,
  demanderAttestationSante = false,
  now = new Date()
} = {}) {
  const isDanse = Boolean(formData.pratiqueDanse);
  const isPercussion = Boolean(formData.pratiquePercussion);
  const isAncien = Boolean(formData.estAncienMembre);
  const cleanVoeux = isPercussion && Array.isArray(formData.voeuxInstruments)
    ? formData.voeuxInstruments.filter(Boolean)
    : [];
  const currentInstVal = isAncien ? (formData.instrumentPrincipal || '') : (isPercussion ? 'En attente' : '');
  const cleanEmail = String(user?.email || '').trim().toLowerCase();
  const existingGroupId = String(profileData?.groupId || '').trim();
  const hasExistingProfile = Boolean(profileData && (profileData.uid || profileData.id || existingGroupId || profileData.email));
  const sameExistingGroup = Boolean(
    hasExistingProfile &&
    existingGroupId &&
    existingGroupId.toLowerCase() === String(verifiedGroupId || '').trim().toLowerCase()
  );
  const reconciledFromDocId = String(profileData?.reconciledFromDocId || '').trim();
  const autoActivate = canAutoActivateOnOnboarding({
    hasVerifiedPendingPayment,
    reconciledFromDocId,
    isAssociationOwner,
    isNewAssociation,
    hasExistingProfile,
    existingGroupId
  });
  const safeRole = ALLOWED_SELF_CREATED_ROLES.includes(profileData?.role) ? profileData.role : 'membre';

  const userDoc = {
    nom: formData.lastName || '',
    prenom: formData.firstName || '',
    email: cleanEmail || user?.email || '',
    telephone: isFieldVisible('telephone') ? (formData.phone || '') : '',
    adresseRue: isFieldVisible('adresse') ? (formData.adresseRue || '') : '',
    adresseCP: isFieldVisible('adresse') ? (formData.adresseCP || '') : '',
    adresseVille: isFieldVisible('adresse') ? (formData.adresseVille || '') : '',
    surnom: isFieldVisible('surnom') ? (formData.surnom || '') : '',
    tailleTshirt: isFieldVisible('tailleTshirt') ? (formData.tailleTshirt || 'M') : 'M',
    taillePantalon: isFieldVisible('taillePantalon') ? (formData.taillePantalon || 'M') : 'M',
    droitImage: demanderDroitImage ? Boolean(formData.droitImage) : false,
    lateralite: isFieldVisible('lateralite') ? (formData.lateralite || 'droitier') : 'droitier',
    dateNaissance: isFieldVisible('dateNaissance') ? (formData.dateNaissance || '') : '',
    pratiquePercussion: isPercussion || Boolean(pendingPaymentInfo?.pratiquePercussion),
    pratiqueDanse: isDanse || Boolean(pendingPaymentInfo?.pratiqueDanse),
    estAncienMembre: isAncien,
    souhaiteChangerInstrument: Boolean(formData.souhaiteChangerInstrument),
    volontaireAncienInstrument: Boolean(formData.volontaireAncienInstrument),
    accordRenfortAncienInstrument: Boolean(formData.volontaireAncienInstrument),
    voeuxInstruments: cleanVoeux,
    voeuPrincipal: cleanVoeux[0] || '',
    voeuSecondaire: cleanVoeux[1] || '',
    voeuTertiaire: cleanVoeux[2] || '',
    instrument: currentInstVal,
    instrumentPrincipal: currentInstVal,
    instrumentSecondaire: '',
    instrumentsJoues: cleanVoeux,
    genre: formData.genre || 'femme',
    afficherTelephone: Boolean(formData.afficherTelephone),
    afficherDateNaissance: Boolean(formData.afficherDateNaissance),
    visibiliteAdresse: formData.visibiliteAdresse || 'ville',
    publierTelephone: Boolean(formData.afficherTelephone),
    publierDateNaissance: Boolean(formData.afficherDateNaissance),
    onboardingCompleted: true
  };

  if (demanderDroitImage && formData.droitImage) {
    userDoc.dateSignatureDroitImage = now;
  }
  if (demanderAttestationSante && formData.aptitudeMedicale) {
    userDoc.dateSignatureAttestationSante = now;
  }

  // Lors d'un update sur un brouillon qui possède déjà le même groupId, ne pas toucher aux clés verrouillées
  if (!sameExistingGroup) {
    userDoc.groupId = verifiedGroupId;
    userDoc.role = safeRole;
    userDoc.tags = [];
    userDoc.adhesionBase = true;
    userDoc.selectedOptions = [];
    userDoc.isNew = !autoActivate;
    userDoc.status = autoActivate ? 'active' : 'pending';
    userDoc.statutActuel = autoActivate ? 'active' : 'pending';
    if (reconciledFromDocId) {
      userDoc.reconciledFromDocId = reconciledFromDocId;
    }
  }

  const sanitized = sanitizeUserDocPayload(userDoc);
  for (const key of FORBIDDEN_SELF_WRITE_KEYS) {
    delete sanitized[key];
  }
  if (sameExistingGroup) {
    for (const key of LOCKED_USER_PRIVILEGE_KEYS) {
      delete sanitized[key];
    }
  }
  return sanitized;
}
