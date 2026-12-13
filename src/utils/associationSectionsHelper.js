/**
 * Résolution dynamique et multi-univers des sections, pupitres et disciplines
 * configurés sur une association (`/associations/{groupId}`).
 * Remplace les listes Maracatu codées en dur tout en préservant les pupitres
 * déjà enregistrés sur les associations existantes.
 */

import { filterPublicPercussionInstruments, computePupitresList } from './tagUtils.js';
import { getUniverseDefaultInstruments, normalizeUniverseId } from '../constants/universeDefaults.js';
export { getUniverseDefaultInstruments };

/**
 * Extrait la liste ordonnée des sections / pupitres configurés par l'association.
 * Retourne un tableau vide (zéro liste Maracatu en dur) si rien n'est configuré.
 */
export function resolveAssociationSections(associationData = null) {
  const rawList = Array.isArray(associationData?.instrumentsDisponibles) && associationData.instrumentsDisponibles.length > 0
    ? associationData.instrumentsDisponibles
    : (Array.isArray(associationData?.sections) ? associationData.sections : []);

  if (rawList.length === 0) {
    return {
      sections: [],
      hasConfiguredSections: false
    };
  }

  const filtered = filterPublicPercussionInstruments(rawList);
  const computed = computePupitresList(filtered, associationData?.linkedInstruments || []);
  const uniqueSections = Array.from(new Set(computed.map((item) => String(item || '').trim()).filter(Boolean)));

  return {
    sections: uniqueSections,
    hasConfiguredSections: uniqueSections.length > 0
  };
}

/**
 * Détermine si la section Danse est active pour une association donnée.
 * Ordre de résolution strict :
 * 1. `hasDanceSection` (interrupteur explicite)
 * 2. `sections.danse` (configuration structurée des sections)
 * 3. `poles.danse` (configuration issue de l'assistant de création)
 * 4. Repli multi-univers : `false` pour `batucada` et `capoeira`,
 *    `true` pour `maracatu`, `samba`, `sambareggae` ou absence d'`universeId`.
 *
 * @param {Object|null} assocConfig Configuration de l'association
 * @returns {boolean} Vrai si la section Danse est active
 */
export function hasAssociationDanceSection(assocConfig = null) {
  if (assocConfig?.hasDanceSection !== undefined) {
    return Boolean(assocConfig.hasDanceSection);
  }
  if (assocConfig?.sections?.danse !== undefined) {
    return Boolean(assocConfig.sections.danse);
  }
  if (assocConfig?.poles?.danse !== undefined) {
    return Boolean(assocConfig.poles.danse);
  }
  const rawUniverse = assocConfig?.universeId || assocConfig?.universe;
  if (!rawUniverse) return true;
  const normalized = normalizeUniverseId(rawUniverse);
  if (normalized === 'batucada' || normalized === 'capoeira') {
    return false;
  }
  return true;
}

/**
 * Initialise les champs de configuration de la section Danse depuis Firestore.
 *
 * @param {Object|null} data Document Firestore `/associations/{groupId}`
 * @returns {{ hasDanceSection: boolean, sections: Object }}
 */
export function mapDanceSectionSettingsFromDoc(data = null) {
  const active = hasAssociationDanceSection(data);
  const existingSections = data?.sections && typeof data.sections === 'object' && !Array.isArray(data.sections)
    ? data.sections
    : {};
  return {
    hasDanceSection: active,
    sections: {
      ...existingSections,
      danse: active
    }
  };
}

/**
 * Construit le sous-objet de persistance de la section Danse vers Firestore.
 *
 * @param {Object|null} formData État courant du formulaire d'association
 * @returns {{ hasDanceSection: boolean, sections: Object }}
 */
export function buildDanceSectionSettingsPayload(formData = null) {
  const active = hasAssociationDanceSection(formData);
  const existingSections = formData?.sections && typeof formData.sections === 'object' && !Array.isArray(formData.sections)
    ? formData.sections
    : {};
  return {
    hasDanceSection: active,
    sections: {
      ...existingSections,
      danse: active
    }
  };
}

/**
 * Détermine si l'association active utilise un pôle Danse / Corps / Mouvement distinct.
 * Délègue exclusivement à `hasAssociationDanceSection` (découplé de `enabledModules.vestiaire`).
 */
export function associationHasSecondaryMovementDiscipline(associationData = null) {
  if (!associationData) return false;
  return hasAssociationDanceSection(associationData);
}

/**
 * Retourne une icône neutre adaptée au libellé d'une section ou pratique
 * (sans présupposer un tambour pour toute pratique hors danse).
 */
export function resolveSectionBadgeIcon(practiceLabel = '') {
  const normalized = String(practiceLabel || '').toLowerCase();
  if (/danse|passista|chor[eé]|mouvement/.test(normalized)) return '🎭';
  if (/chant|voix|choeur|chœur|soprano|alto|t[eé]nor|basse/.test(normalized)) return '🎤';
  return '🏷️';
}

/**
 * Résout l'identifiant de catégorie Varal par défaut à partir des cordes actives
 * de l'association (sans imposer une corde spécifique en dur lorsqu'il existe des cordes configurées).
 */
export function resolveDefaultVaralCategoryId(varalCategories = [], fallbackId = 'Administratif') {
  if (Array.isArray(varalCategories) && varalCategories.length > 0) {
    const firstActive = varalCategories.find((cat) => cat && cat.actif !== false && cat.id);
    if (firstActive) return firstActive.id;
    const firstAny = varalCategories.find((cat) => cat && cat.id);
    if (firstAny) return firstAny.id;
  }
  return fallbackId;
}

/**
 * Résout dynamiquement la liste des pupitres disponibles pour un événement ou un sondage
 * à partir des sections configurées de l'association, puis en repli sur les instruments
 * par défaut de l'univers culturel (`getUniverseDefaultInstruments(universeId)`).
 */
export function resolveDynamicPupitresList({
  pupitresList = [],
  associationData = null,
  instrumentsDisponibles = [],
  linkedInstruments = [],
  universeId = 'maracatu',
  includeDance = false,
  hasDanceSection = undefined,
  maxItems = null
} = {}) {
  let resolved = [];
  if (Array.isArray(pupitresList) && pupitresList.length > 0) {
    resolved = pupitresList.map((p) => String(p || '').trim()).filter(Boolean);
  } else if (associationData) {
    const { sections, hasConfiguredSections } = resolveAssociationSections(associationData);
    if (hasConfiguredSections) resolved = sections;
  }

  if (resolved.length === 0 && Array.isArray(instrumentsDisponibles) && instrumentsDisponibles.length > 0) {
    resolved = computePupitresList(instrumentsDisponibles, linkedInstruments);
  }

  const normalizedUniverse = normalizeUniverseId(
    associationData?.universeId || associationData?.universe || universeId
  );
  if (resolved.length === 0) {
    const universeDefaults = getUniverseDefaultInstruments(normalizedUniverse);
    resolved = normalizedUniverse === 'maracatu' || (Array.isArray(linkedInstruments) && linkedInstruments.length > 0)
      ? computePupitresList(universeDefaults, linkedInstruments)
      : universeDefaults;
  }

  const danceAllowed = hasDanceSection !== undefined
    ? Boolean(hasDanceSection)
    : hasAssociationDanceSection(associationData || { universeId: normalizedUniverse });

  const unique = Array.from(new Set(resolved.map((p) => String(p || '').trim()).filter(Boolean)))
    .filter((p) => danceAllowed || p.toLowerCase() !== 'danse');

  if (includeDance && danceAllowed && normalizedUniverse !== 'capoeira' && !unique.some((p) => p.toLowerCase() === 'danse')) {
    unique.push('Danse');
  }
  return typeof maxItems === 'number' && maxItems > 0 ? unique.slice(0, maxItems) : unique;
}
