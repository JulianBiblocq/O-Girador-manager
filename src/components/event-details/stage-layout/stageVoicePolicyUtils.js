/**
 * Règles pures d'attribution des sous-rôles sur le Plan de scène :
 * - verrouillage strict selon les compétences validées sur la fiche membre ;
 * - déverrouillage intégral pour les joueurs invités (`isGuest` / `isInvite`) ;
 * - préservation de l'état neutre lorsque `allowNeutralOnStage === true`.
 */

import { normalizePupitreKey, matchRoleId } from '../../../utils/pupitreKeyUtils.js';
import { readMemberPupitreRoles } from '../../../utils/pupitreSpecialtiesUtils.js';
import { resolvePupitreForInstrument } from '../../../utils/tagUtils.js';

/**
 * Résout le pupitre actif d'un participant en consolidant `linkedInstruments`.
 *
 * @param {string} rawInstrument Instrument choisi au RSVP ou issu du profil/invité
 * @param {Object} [options]
 * @param {string[]} [options.pupitresList=[]] Pupitres configurés de l'association
 * @param {Array} [options.linkedInstruments=[]] Groupes d'instruments liés
 * @returns {string} Libellé de pupitre résolu
 */
export function resolveParticipantStagePupitre(rawInstrument, { pupitresList = [], linkedInstruments = [] } = {}) {
  const clean = String(rawInstrument || '').trim();
  if (!clean) return '';
  if (clean.toLowerCase() === 'en attente') return clean;
  return resolvePupitreForInstrument(clean, pupitresList, linkedInstruments) || clean;
}

/**
 * Calcule la politique complète de sélection de sous-rôle pour un participant sur la scène.
 *
 * @param {Object} params
 * @param {Object} params.participant Participant présent (`id`, `name`, `instrument`, `isGuest`, `isInvite`)
 * @param {Object|null} [params.memberDoc=null] Fiche membre complète (`/users/{uid}`)
 * @param {Record<string, Object>} [params.specialtiesMap={}] Carte résolue par `resolvePupitreSpecialtiesMap`
 * @param {string|null} [params.existingVoice=null] Voix déjà enregistrée sur le placement
 * @returns {Object} Politique `{ enabled, pupitreKey, pupitreName, isGuest, allowNeutral, allowedRoleIds, options, defaultVoice, specConfig }`
 */
export function resolveStageVoicePolicy({
  participant,
  memberDoc = null,
  specialtiesMap = {},
  existingVoice = null
} = {}) {
  const pupitreName = String(participant?.instrument || '').trim();
  const pupitreKey = normalizePupitreKey(pupitreName);
  const specConfig = pupitreKey ? specialtiesMap?.[pupitreKey] : null;
  const roles = Array.isArray(specConfig?.roles) ? specConfig.roles : [];

  if (!specConfig || specConfig.enabled !== true || roles.length === 0) {
    return {
      enabled: false,
      pupitreKey,
      pupitreName,
      isGuest: Boolean(participant?.isGuest || participant?.isInvite),
      allowNeutral: false,
      allowedRoleIds: [],
      options: [],
      defaultVoice: null,
      specConfig: null
    };
  }

  const isGuest = Boolean(participant?.isGuest || participant?.isInvite);
  const allowNeutral = specConfig.allowNeutralOnStage === true;
  const fallbackRoleId = matchRoleId(specConfig.defaultOnValidate, roles) || roles[0].id;

  let allowedRoleIds = isGuest
    ? roles.map((role) => role.id)
    : readMemberPupitreRoles(memberDoc || {}, pupitreName, specialtiesMap);

  if (!isGuest && !allowNeutral && allowedRoleIds.length === 0 && fallbackRoleId) {
    allowedRoleIds = [fallbackRoleId];
  }

  const options = [];
  if (allowNeutral) {
    options.push({
      value: null,
      id: null,
      label: pupitreName,
      abbr: null,
      isNeutral: true,
      disabled: false
    });
  }

  roles.forEach((role) => {
    options.push({
      value: role.id,
      id: role.id,
      label: role.label,
      abbr: role.abbr,
      isNeutral: false,
      disabled: !isGuest && !allowedRoleIds.includes(role.id)
    });
  });

  const matchedExisting = existingVoice ? matchRoleId(existingVoice, roles) : null;
  const canUseExisting = Boolean(matchedExisting && (isGuest || allowedRoleIds.includes(matchedExisting)));

  let defaultVoice = null;
  if (allowNeutral) {
    defaultVoice = canUseExisting ? matchedExisting : null;
  } else if (canUseExisting) {
    defaultVoice = matchedExisting;
  } else if (fallbackRoleId && (isGuest || allowedRoleIds.includes(fallbackRoleId))) {
    defaultVoice = fallbackRoleId;
  } else {
    defaultVoice = allowedRoleIds[0] || roles[0].id;
  }

  return {
    enabled: true,
    pupitreKey,
    pupitreName,
    isGuest,
    allowNeutral,
    allowedRoleIds,
    options,
    defaultVoice,
    specConfig
  };
}
