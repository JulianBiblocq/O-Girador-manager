/**
 * Résolveur artistique unique (SSOT) pour qualifier la situation Percussion / Danse
 * d'un membre en cohérence avec l'interrupteur global `hasAssociationDanceSection`.
 *
 * Éradique définitivement le classement erroné des danseurs/danseuses purs
 * en « En attente » dans l'agenda RSVP, l'émargement, l'administration,
 * le trombinoscope et le casting Mestria.
 */
import { hasAssociationDanceSection } from './associationSectionsHelper.js';

const INVALID_PERCUSSION_VALUES = new Set([
  '',
  'en attente',
  'en_attente',
  'aucun',
  'autre',
  'sans instrument',
  'danse',
  'non défini',
  'non defini'
]);

const INVALID_RSVP_VALUES = new Set([
  '',
  'en attente',
  'en_attente',
  'aucun',
  'autre',
  'sans instrument',
  'non défini',
  'non defini'
]);

/**
 * Indique si une chaîne correspond à un véritable instrument de percussion validé.
 *
 * @param {*} value Valeur brute issue d'un profil ou d'un vœu
 * @returns {boolean}
 */
export function isValidPercussionInstrument(value) {
  if (!value || typeof value !== 'string') return false;
  return !INVALID_PERCUSSION_VALUES.has(value.trim().toLowerCase());
}

/**
 * Indique si une valeur d'inscription RSVP désigne un choix concret (percussion ou Danse).
 *
 * @param {*} value Valeur brute (`instrumentChoisi` ou `assignedInstrument`)
 * @returns {boolean}
 */
export function isConcreteRsvpChoice(value) {
  if (!value || typeof value !== 'string') return false;
  return !INVALID_RSVP_VALUES.has(value.trim().toLowerCase());
}

/**
 * Détecte si le membre possède au moins un vœu actif d'instrument de percussion.
 *
 * @param {Object|null} memberDoc Document profil membre
 * @returns {boolean}
 */
export function hasActivePercussionWishes(memberDoc = null) {
  if (!memberDoc || typeof memberDoc !== 'object') return false;
  const rawWishes = Array.isArray(memberDoc.voeuxInstruments) && memberDoc.voeuxInstruments.length > 0
    ? memberDoc.voeuxInstruments.map((w) => (typeof w === 'string' ? w : w?.instrument))
    : [];
  const legacyWishes = [memberDoc.voeuPrincipal, memberDoc.voeuSecondaire, memberDoc.voeuTertiaire];
  return [...rawWishes, ...legacyWishes].some((wish) => isValidPercussionInstrument(wish));
}

/**
 * Résout le profil artistique canonique d'un membre.
 *
 * @param {Object|null} memberDoc Document membre Firestore
 * @param {Object|null} [assocConfig=null] Configuration d'association (pour `hasAssociationDanceSection`)
 * @returns {{
 *   hasValidatedPercussion: boolean,
 *   validatedPercussion: string,
 *   practicesDance: boolean,
 *   isPureDancer: boolean,
 *   isAwaitingPercussionOrientation: boolean,
 *   hasActivePercussionWishes: boolean,
 *   displayInstrument: string
 * }}
 */
export function resolveMemberArtisticProfile(memberDoc = null, assocConfig = null) {
  const safe = memberDoc && typeof memberDoc === 'object' ? memberDoc : {};
  const danceSectionActive = assocConfig ? hasAssociationDanceSection(assocConfig) : true;

  const rawPrimary = String(safe.instrumentPrincipal || safe.instrument || '').trim();
  const rawInst = String(safe.instrument || '').trim();
  let validatedPercussion = '';

  if (isValidPercussionInstrument(rawPrimary)) {
    validatedPercussion = rawPrimary;
  } else if (Array.isArray(safe.instrumentsJoues)) {
    const firstValid = safe.instrumentsJoues.find((item) => isValidPercussionInstrument(item));
    if (firstValid) validatedPercussion = String(firstValid).trim();
  }
  if (!validatedPercussion && isValidPercussionInstrument(safe.instrumentSecondaire)) {
    validatedPercussion = String(safe.instrumentSecondaire).trim();
  }

  const hasValidatedPercussion = Boolean(validatedPercussion);
  const rawNiveauDanse = String(safe.niveauDanse || '').trim().toLowerCase();
  const rawPracticesDance = Boolean(
    safe.pratiqueDanse === true ||
    rawPrimary.toLowerCase() === 'danse' ||
    rawInst.toLowerCase() === 'danse' ||
    (rawNiveauDanse && rawNiveauDanse !== 'aucun') ||
    (Array.isArray(safe.instrumentsJoues) && safe.instrumentsJoues.some((i) => String(i || '').trim().toLowerCase() === 'danse'))
  );
  const practicesDance = Boolean(danceSectionActive && rawPracticesDance);
  const activePercussionWishes = hasActivePercussionWishes(safe);

  const isPureDancer = Boolean(
    practicesDance &&
    !hasValidatedPercussion &&
    !activePercussionWishes &&
    safe.pratiquePercussion !== true
  );

  const isAwaitingPercussionOrientation = Boolean(
    !hasValidatedPercussion &&
    !isPureDancer &&
    (activePercussionWishes || safe.pratiquePercussion !== false)
  );

  const displayInstrument = isPureDancer
    ? 'Danse'
    : (validatedPercussion || (isAwaitingPercussionOrientation ? 'En attente' : ''));

  return {
    hasValidatedPercussion,
    validatedPercussion,
    practicesDance,
    isPureDancer,
    isAwaitingPercussionOrientation,
    hasActivePercussionWishes: activePercussionWishes,
    displayInstrument
  };
}

/**
 * Résout l'instrument / la discipline par défaut pour un pointage RSVP ou émargement.
 *
 * @param {Object|null} memberDoc Profil du membre
 * @param {Object|null} [assocConfig=null] Configuration de l'association
 * @returns {string}
 */
export function resolveDefaultRsvpInstrument(memberDoc = null, assocConfig = null) {
  const profile = resolveMemberArtisticProfile(memberDoc, assocConfig);
  if (profile.isPureDancer) return 'Danse';
  if (profile.hasValidatedPercussion) return profile.validatedPercussion;
  if (profile.practicesDance) return 'Danse';
  if (profile.isAwaitingPercussionOrientation) return 'En attente';
  return 'Autre';
}

/**
 * Résolution en cascade d'une inscription événement existante :
 * requalifie immédiatement en `'Danse'` les inscriptions legacy stockant `'En attente'`,
 * `'Autre'` ou `''` pour une danseuse / un danseur pur.
 *
 * @param {Object|null} participant Entrée d'inscription événement
 * @param {Object|null} userInfo Profil utilisateur associé
 * @param {Object|null} [assocConfig=null] Configuration d'association
 * @returns {string}
 */
export function resolveEffectiveParticipantInstrument(participant = null, userInfo = null, assocConfig = null) {
  const dateInst = participant?.instrumentChoisi || participant?.assignedInstrument;
  if (isConcreteRsvpChoice(dateInst)) {
    return String(dateInst).trim();
  }

  const profile = resolveMemberArtisticProfile(userInfo, assocConfig);
  if (profile.isPureDancer) return 'Danse';
  if (profile.hasValidatedPercussion) return profile.validatedPercussion;
  if (profile.practicesDance) return 'Danse';
  return 'En attente';
}

/**
 * Calcule les champs d'instrument et de pratique à persister lors de la sauvegarde
 * du profil membre (`useUserProfile`), sans jamais forcer `'En attente'` sur un danseur pur.
 *
 * @param {Object} params Contexte de sauvegarde profil
 * @returns {{ pratiquePercussion: boolean, instrument: string, instrumentPrincipal: string }}
 */
export function resolveProfileSaveInstrumentFields({
  profileData = null,
  formData = null,
  cleanVoeux = [],
  isPrivileged = false,
  assocConfig = null
} = {}) {
  const danceActive = assocConfig ? hasAssociationDanceSection(assocConfig) : true;
  const nextDanse = danceActive && Boolean(formData?.pratiqueDanse);
  const nextPercu = formData?.pratiquePercussion !== undefined
    ? Boolean(formData.pratiquePercussion)
    : (profileData?.pratiquePercussion !== undefined ? Boolean(profileData.pratiquePercussion) : !nextDanse);
  const profile = resolveMemberArtisticProfile(
    { ...profileData, ...formData, pratiquePercussion: nextPercu, pratiqueDanse: nextDanse, voeuxInstruments: cleanVoeux },
    assocConfig
  );
  if (profile.isPureDancer) {
    return { pratiquePercussion: false, instrument: '', instrumentPrincipal: '' };
  }
  const instrument = profileData?.instrument || (isPrivileged ? (formData?.instrument || 'En attente') : 'En attente');
  return {
    pratiquePercussion: nextPercu,
    instrument,
    instrumentPrincipal: profileData?.instrumentPrincipal || instrument
  };
}
