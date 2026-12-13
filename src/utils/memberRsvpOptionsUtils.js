/**
 * Helpers purs de dédoublonnage et de calcul des options de pupitre au RSVP
 * (pupitre principal en tête, secondaire, renfort ancien membre, autres joués et Danse).
 */
import { computePupitresList, resolvePupitreForInstrument } from './tagUtils.js';
import { normalizePupitreKey } from './pupitreSpecialtiesUtils.js';
import { hasAssociationDanceSection } from './associationSectionsHelper.js';
import { resolveMemberArtisticProfile, isConcreteRsvpChoice } from './memberArtisticProfileUtils.js';

const PENDING_VALUES = new Set(['en attente', 'en_attente', 'aucun']);

/**
 * Vérifie qu'une valeur représente un pupitre non vide et non en attente.
 * @param {string} value
 * @returns {boolean}
 */
export function isConcretePupitre(value) {
  if (!value || typeof value !== 'string') return false;
  const lower = value.trim().toLowerCase();
  return Boolean(lower) && !PENDING_VALUES.has(lower);
}

/**
 * Vérifie qu'une valeur représente un pupitre principal musical assignable (hors Danse).
 * @param {string} value
 * @returns {boolean}
 */
export function isValidPrimaryMusicPupitre(value) {
  if (!isConcretePupitre(value)) return false;
  return value.trim().toLowerCase() !== 'danse';
}

/**
 * Dédoublonne une liste d'instruments en conservant l'ordre et en fusionnant
 * les variantes singulier/pluriel via la clé canonique de pupitre.
 * @param {string[]} items
 * @returns {string[]}
 */
export function dedupePupitresByKey(items = []) {
  const seenKeys = new Set();
  const result = [];
  items.forEach((raw) => {
    if (!isConcretePupitre(raw)) return;
    const clean = raw.trim();
    const key = normalizePupitreKey(clean) || clean.toLowerCase();
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    result.push(clean);
  });
  return result;
}

/**
 * Construit la liste ordonnée et dédoublonnée des pupitres sélectionnables au RSVP
 * (pupitre principal en tête, puis secondaire, renfort ancien membre, autres joués et Danse).
 *
 * @param {Object} memberDoc Document membre
 * @param {Object} [associationSettings] Paramètres de l'association
 * @returns {string[]}
 */
export function computeMemberRsvpInstrumentOptions(memberDoc = {}, associationSettings = {}) {
  if (!memberDoc || typeof memberDoc !== 'object') return [];
  const linkedInstruments = Array.isArray(associationSettings?.linkedInstruments)
    ? associationSettings.linkedInstruments
    : [];
  const hasExplicitPupitres = Array.isArray(associationSettings?.pupitresList)
    && associationSettings.pupitresList.length > 0;
  const hasInstruments = Array.isArray(associationSettings?.instrumentsDisponibles)
    && associationSettings.instrumentsDisponibles.length > 0;
  const pupitresList = hasExplicitPupitres
    ? associationSettings.pupitresList
    : ((hasInstruments || linkedInstruments.length > 0)
      ? computePupitresList(associationSettings.instrumentsDisponibles || [], linkedInstruments)
      : []);

  const resolveLabel = (rawInst) => {
    if (!isConcretePupitre(rawInst)) return '';
    const clean = rawInst.trim();
    if (clean.toLowerCase() === 'danse') return 'Danse';
    if (pupitresList.length > 0 || linkedInstruments.length > 0) {
      return resolvePupitreForInstrument(clean, pupitresList, linkedInstruments) || clean;
    }
    return clean;
  };

  const danceSectionActive = hasAssociationDanceSection(associationSettings);
  const artisticProfile = resolveMemberArtisticProfile(memberDoc, associationSettings);
  const isDanseOnly = artisticProfile.isPureDancer;
  const rawPercCandidates = [];

  if (!isDanseOnly) {
    const primary = memberDoc.instrumentPrincipal || memberDoc.instrument || '';
    if (isValidPrimaryMusicPupitre(primary)) rawPercCandidates.push(primary);

    if (isValidPrimaryMusicPupitre(memberDoc.instrumentSecondaire)) {
      rawPercCandidates.push(memberDoc.instrumentSecondaire);
    }

    const renfortEnabled = memberDoc.volontaireAncienInstrument === true
      || memberDoc.accordRenfortAncienInstrument === true;
    if (renfortEnabled && isValidPrimaryMusicPupitre(memberDoc.ancienInstrumentRenfort)) {
      rawPercCandidates.push(memberDoc.ancienInstrumentRenfort);
    }

    if (memberDoc.isNew !== true && Array.isArray(memberDoc.instrumentsJoues)) {
      memberDoc.instrumentsJoues.forEach((inst) => {
        if (isValidPrimaryMusicPupitre(inst)) rawPercCandidates.push(inst);
      });
    }
  }

  const options = dedupePupitresByKey(rawPercCandidates.map(resolveLabel));

  // Combinaisons autorisées pour les polyvalents possédant tous les instruments d'un groupe lié
  if (options.length > 1 && linkedInstruments.length > 0) {
    linkedInstruments.forEach((link) => {
      const groupInsts = Array.isArray(link?.instruments)
        ? link.instruments
        : (Array.isArray(link) ? link : [link?.inst1, link?.inst2].filter(Boolean));
      if (groupInsts.length > 1 && groupInsts.every((inst) => options.includes(inst))) {
        const combined = groupInsts.join(' + ');
        if (!options.includes(combined)) options.push(combined);
      }
    });
  }

  const hasDanseAlready = options.some((opt) => opt.toLowerCase() === 'danse');
  if (danceSectionActive && artisticProfile.practicesDance && !hasDanseAlready) {
    options.push('Danse');
  }

  return options;
}

/**
 * Retourne le pupitre par défaut pour une nouvelle inscription RSVP (premier choix).
 * @param {Object} memberDoc
 * @param {Object} [associationSettings]
 * @returns {string}
 */
export function resolveDefaultRsvpInstrument(memberDoc = {}, associationSettings = {}) {
  const options = computeMemberRsvpInstrumentOptions(memberDoc, associationSettings);
  if (options.length > 0) return options[0];
  const profile = resolveMemberArtisticProfile(memberDoc, associationSettings);
  if (profile.isPureDancer) return 'Danse';
  return profile.isAwaitingPercussionOrientation ? 'En attente' : 'Autre';
}

/**
 * Conserve un choix RSVP concret déjà sélectionné ou retombe sur le pupitre par défaut du membre.
 *
 * @param {*} rawChoice Valeur brute (`instrumentChoisi`)
 * @param {Object} memberDoc Profil du membre
 * @param {Object} [associationSettings] Paramètres de l'association
 * @returns {string}
 */
export function pickConcreteRsvpInstrument(rawChoice, memberDoc = {}, associationSettings = {}) {
  return isConcreteRsvpChoice(rawChoice)
    ? String(rawChoice).trim()
    : resolveDefaultRsvpInstrument(memberDoc, associationSettings);
}
