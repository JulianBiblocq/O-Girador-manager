/**
 * Helper centralisé de validation d'inscription, changement de pupitre,
 * préservation automatique du renfort (Piste A) et options RSVP.
 * Partagé par SystemAdminPanel, MemberProfileEditModal, MestreOrientationCasting,
 * EventDetails et useEventRSVP.
 */
import {
  normalizePupitreKey,
  readMemberPupitreRoles,
  buildMemberPupitreRolesPatch,
  getInitialRolesOnMemberValidation
} from './pupitreSpecialtiesUtils.js';
import {
  isConcretePupitre,
  isValidPrimaryMusicPupitre,
  dedupePupitresByKey,
  computeMemberRsvpInstrumentOptions,
  resolveDefaultRsvpInstrument,
  pickConcreteRsvpInstrument
} from './memberRsvpOptionsUtils.js';

export {
  computeMemberRsvpInstrumentOptions,
  resolveDefaultRsvpInstrument,
  pickConcreteRsvpInstrument
};

/**
 * Détermine le pupitre secondaire effectif lors d'une validation ou réorientation,
 * en promouvant automatiquement l'ancien pupitre principal si le membre accepte le renfort.
 */
function resolveEffectiveSecondary({
  safeDoc,
  nextSecondary,
  nextKey,
  oldPrimary,
  isRenfortSwitch
}) {
  if (nextSecondary !== undefined) {
    const cleanExplicitSec = String(nextSecondary || '').trim();
    if (isConcretePupitre(cleanExplicitSec) && normalizePupitreKey(cleanExplicitSec) !== nextKey) {
      return cleanExplicitSec;
    }
    return isRenfortSwitch ? oldPrimary : '';
  }
  if (isRenfortSwitch) return oldPrimary;
  const existingSec = String(safeDoc.instrumentSecondaire || '').trim();
  if (isConcretePupitre(existingSec) && normalizePupitreKey(existingSec) !== nextKey) {
    return existingSec;
  }
  return '';
}

/**
 * Construit le patch Firestore complet lors de la validation d'une inscription,
 * d'une réorientation de pupitre ou de l'édition d'une fiche membre.
 *
 * @param {Object} params
 * @param {Object} params.memberDoc Document Firestore actuel du membre
 * @param {string} params.nextPrimary Pupitre principal cible
 * @param {string} [params.nextSecondary] Pupitre secondaire explicite (modale)
 * @param {string[]} [params.explicitPrimaryRoles] Sous-rôles explicites du pupitre principal
 * @param {string[]} [params.explicitSecondaryRoles] Sous-rôles explicites du pupitre secondaire
 * @param {Record<string, Object>} [params.specialtiesMap] Carte résolue des spécialités
 * @param {boolean} [params.clearWishes=true] Purge les vœux et sort du sas nouveau membre
 * @returns {Object} Patch Firestore prêt pour updateDoc
 */
export function buildMemberInstrumentValidationPatch({
  memberDoc = {},
  nextPrimary = '',
  nextSecondary,
  explicitPrimaryRoles,
  explicitSecondaryRoles,
  specialtiesMap = {},
  clearWishes = true
} = {}) {
  const safeDoc = memberDoc && typeof memberDoc === 'object' ? memberDoc : {};
  const oldPrimary = String(safeDoc.instrumentPrincipal || safeDoc.instrument || '').trim();
  const cleanNextPrimary = String(nextPrimary || '').trim();
  const oldKey = normalizePupitreKey(oldPrimary);
  const nextKey = normalizePupitreKey(cleanNextPrimary);

  const isSwitchingPrimary = isValidPrimaryMusicPupitre(oldPrimary)
    && isValidPrimaryMusicPupitre(cleanNextPrimary)
    && oldKey !== nextKey;
  const acceptsRenfort = safeDoc.volontaireAncienInstrument === true
    || safeDoc.accordRenfortAncienInstrument === true;
  const isRenfortSwitch = isSwitchingPrimary && acceptsRenfort;

  const workingDoc = {
    ...safeDoc,
    specialitesPupitres: { ...(safeDoc.specialitesPupitres || {}) }
  };
  const patch = {
    instrument: cleanNextPrimary,
    instrumentPrincipal: cleanNextPrimary
  };

  const applyRolesForPupitre = (pupitreName, rolesList) => {
    const rolePatch = buildMemberPupitreRolesPatch(workingDoc, pupitreName, rolesList, specialtiesMap);
    Object.assign(patch, rolePatch);
    Object.assign(workingDoc, rolePatch);
  };

  // Piste A : préservation des sous-rôles acquis sur l'ancien pupitre avant bascule
  if (isRenfortSwitch) {
    const preservedOldRoles = readMemberPupitreRoles(safeDoc, oldPrimary, specialtiesMap);
    applyRolesForPupitre(oldPrimary, preservedOldRoles);
    patch.ancienInstrumentRenfort = oldPrimary;
  }

  const effectiveSecondary = resolveEffectiveSecondary({
    safeDoc,
    nextSecondary,
    nextKey,
    oldPrimary,
    isRenfortSwitch
  });
  patch.instrumentSecondaire = effectiveSecondary;

  // Initialisation ou application des sous-rôles du pupitre principal
  if (isConcretePupitre(cleanNextPrimary) && nextKey) {
    if (Array.isArray(explicitPrimaryRoles)) {
      applyRolesForPupitre(cleanNextPrimary, explicitPrimaryRoles);
    } else {
      const storedRoles = readMemberPupitreRoles(workingDoc, cleanNextPrimary, specialtiesMap);
      const targetRoles = storedRoles.length > 0
        ? storedRoles
        : getInitialRolesOnMemberValidation(cleanNextPrimary, specialtiesMap);
      applyRolesForPupitre(cleanNextPrimary, targetRoles);
    }
  }

  // Application des sous-rôles explicites du pupitre secondaire (si distinct du principal)
  const secKey = normalizePupitreKey(effectiveSecondary);
  if (Array.isArray(explicitSecondaryRoles) && secKey && secKey !== nextKey) {
    applyRolesForPupitre(effectiveSecondary, explicitSecondaryRoles);
  }

  // Consolidation propre de instrumentsJoues sans doublon singulier/pluriel ni 'En attente'
  const existingPlayed = Array.isArray(safeDoc.instrumentsJoues) ? safeDoc.instrumentsJoues : [];
  const retainedExisting = existingPlayed.filter((inst) => {
    if (!isConcretePupitre(inst)) return false;
    if (isSwitchingPrimary && !acceptsRenfort && normalizePupitreKey(inst) === oldKey) {
      return false;
    }
    return true;
  });
  patch.instrumentsJoues = dedupePupitresByKey([
    cleanNextPrimary,
    effectiveSecondary,
    isRenfortSwitch ? oldPrimary : '',
    ...retainedExisting
  ]);

  // Sortie du sas nouveau membre et purge des vœux d'orientation
  if (clearWishes) {
    patch.isNew = false;
    patch.pending = false;
    patch.statutActuel = 'active';
    patch.status = 'active';
    patch.voeuxInstruments = [];
    patch.voeuPrincipal = '';
    patch.voeuSecondaire = '';
    patch.voeuTertiaire = '';
    patch.souhaiteChangerInstrument = false;
  }

  return patch;
}
