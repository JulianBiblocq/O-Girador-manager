/**
 * Moteur pur de résolution et normalisation des sous-rôles par pupitre.
 * Stocké sur /associations/{groupId} sous pupitreSpecialties sans jamais altérer
 * instrumentsDisponibles, linkedInstruments ni pupitresColors.
 */
import { normalizeUniverseId, getUniverseDefaultPupitreSpecialties } from '../constants/universeDefaults.js';
import { computePupitresList } from './tagUtils.js';
import {
  stripAccentsLower,
  normalizePupitreKey,
  buildRoleAbbr,
  slugifyRoleId,
  matchRoleId
} from './pupitreKeyUtils.js';
import {
  readMemberPupitreRoles,
  buildMemberPupitreRolesPatch,
  getInitialRolesOnMemberValidation
} from './memberPupitreRolesUtils.js';

export {
  normalizePupitreKey,
  buildRoleAbbr,
  slugifyRoleId,
  readMemberPupitreRoles,
  buildMemberPupitreRolesPatch,
  getInitialRolesOnMemberValidation
};

/**
 * Crée une configuration désactivée neutre par défaut pour un pupitre sans sous-rôles.
 * @returns {{ enabled: boolean, allowNeutralOnStage: boolean, defaultOnValidate: null, roles: Array }}
 */
export function createDisabledPupitreSpecialtyConfig() {
  return {
    enabled: false,
    allowNeutralOnStage: true,
    defaultOnValidate: null,
    roles: []
  };
}

/**
 * Normalise une entrée de spécialités de pupitre en respectant explicitement
 * les booléens enregistrés par l'administrateur (y compris enabled: false).
 * @param {Object} rawEntry
 * @param {Object | null} fallback
 * @returns {Object}
 */
function normalizeSpecialtyEntry(rawEntry = {}, fallback = null) {
  const base = fallback || createDisabledPupitreSpecialtyConfig();
  const rawRoles = Array.isArray(rawEntry.roles) ? rawEntry.roles : base.roles;
  const seenIds = new Set();
  const roles = [];

  rawRoles.forEach((role) => {
    if (!role || typeof role !== 'object') return;
    const label = String(role.label || role.id || '').trim();
    if (!label) return;
    const rawId = String(role.id || '').trim();
    const id = rawId || slugifyRoleId(label, Array.from(seenIds));
    const normId = stripAccentsLower(id);
    if (seenIds.has(normId)) return;
    seenIds.add(normId);
    const abbr = String(role.abbr || '').trim() || buildRoleAbbr(label);
    roles.push({ id, label, abbr });
  });

  const enabled = typeof rawEntry.enabled === 'boolean'
    ? rawEntry.enabled
    : Boolean(base.enabled);
  const allowNeutralOnStage = typeof rawEntry.allowNeutralOnStage === 'boolean'
    ? rawEntry.allowNeutralOnStage
    : Boolean(base.allowNeutralOnStage);
  const rawDefault = rawEntry.defaultOnValidate !== undefined
    ? rawEntry.defaultOnValidate
    : base.defaultOnValidate;
  const defaultOnValidate = rawDefault ? matchRoleId(rawDefault, roles) : null;

  return {
    enabled,
    allowNeutralOnStage,
    defaultOnValidate,
    roles
  };
}

/**
 * Résout la carte complète des spécialités par pupitre d'une association,
 * avec garantie rétrocompatible pour les groupes Maracatu (Alfaia & Caixas) et respect strict
 * de toute désactivation explicite (enabled: false) par un administrateur.
 * @param {Object} associationSettings
 * @returns {Record<string, Object>}
 */
export function resolvePupitreSpecialtiesMap(associationSettings = {}) {
  const safeSettings = associationSettings || {};
  const universeId = normalizeUniverseId(safeSettings.universeId || safeSettings.universe);
  const universeDefaults = getUniverseDefaultPupitreSpecialties(universeId);
  const hasInstruments = Array.isArray(safeSettings.instrumentsDisponibles)
    && safeSettings.instrumentsDisponibles.length > 0;
  const result = {};

  if (hasInstruments) {
    const activePupitres = computePupitresList(
      safeSettings.instrumentsDisponibles,
      safeSettings.linkedInstruments || []
    );
    activePupitres.forEach((pupitreName) => {
      const key = normalizePupitreKey(pupitreName);
      if (!key || result[key]) return;
      result[key] = universeDefaults[key]
        ? normalizeSpecialtyEntry(universeDefaults[key])
        : createDisabledPupitreSpecialtyConfig();
    });
  } else {
    Object.entries(universeDefaults).forEach(([key, config]) => {
      result[key] = normalizeSpecialtyEntry(config);
    });
  }

  const savedMap = safeSettings.pupitreSpecialties;
  if (savedMap && typeof savedMap === 'object') {
    Object.entries(savedMap).forEach(([rawKey, rawEntry]) => {
      const key = normalizePupitreKey(rawKey);
      if (!key || !rawEntry || typeof rawEntry !== 'object') return;
      const fallback = universeDefaults[key] || createDisabledPupitreSpecialtyConfig();
      result[key] = normalizeSpecialtyEntry(rawEntry, fallback);
    });
  }

  return result;
}

/**
 * Assainit la carte pupitreSpecialties avant écriture Firestore (zéro undefined).
 * @param {Record<string, Object>} rawMap
 * @returns {Record<string, Object>}
 */
export function sanitizePupitreSpecialtiesForSave(rawMap = {}) {
  if (!rawMap || typeof rawMap !== 'object') return {};
  const clean = {};
  Object.entries(rawMap).forEach(([rawKey, entry]) => {
    const key = normalizePupitreKey(rawKey);
    if (!key || !entry || typeof entry !== 'object') return;
    clean[key] = normalizeSpecialtyEntry(entry);
  });
  return clean;
}
