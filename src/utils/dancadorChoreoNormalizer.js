/**
 * dancadorChoreoNormalizer.js — Normalisation partagée du schéma Firestore `/choreographies`
 * entre Dançador (`title`, `blocks`, `pasId`, `repertoirePieceId`) et le format legacy
 * (`titre` / `nom`, `elements`, `stepId`).
 */

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Retourne le titre d'une chorégraphie (`title` Dançador prioritaire, replis `titre` / `nom`).
 */
export function getChoreoTitle(choreo, fallback = '') {
  if (!choreo || typeof choreo !== 'object') return fallback;
  return cleanString(choreo.title) || cleanString(choreo.titre) || cleanString(choreo.nom) || fallback;
}

/**
 * Retourne la liste des blocs/éléments d'une chorégraphie (`blocks` Dançador ou `elements` legacy).
 */
export function getChoreoBlocks(choreo) {
  if (!choreo || typeof choreo !== 'object') return [];
  if (Array.isArray(choreo.blocks)) return choreo.blocks;
  if (Array.isArray(choreo.elements)) return choreo.elements;
  return [];
}

/**
 * Extrait les identifiants uniques des pas de danse référencés dans une chorégraphie.
 */
export function extractChoreoStepIds(choreo) {
  const blocks = getChoreoBlocks(choreo);
  const stepIds = new Set();

  for (const item of blocks) {
    if (!item || typeof item !== 'object') continue;
    const pasId = cleanString(item.pasId);
    if (pasId) {
      stepIds.add(pasId);
      continue;
    }
    const legacyStepId = cleanString(item.stepId);
    if (legacyStepId && (!item.type || item.type === 'step')) {
      stepIds.add(legacyStepId);
    }
  }

  return Array.from(stepIds);
}

/**
 * Retourne l'identifiant du morceau du Répertoire lié (`repertoirePieceId` ou repli `pieceId`).
 */
export function getChoreoRepertoirePieceId(choreo) {
  if (!choreo || typeof choreo !== 'object') return '';
  return cleanString(choreo.repertoirePieceId) || cleanString(choreo.pieceId);
}

/**
 * Retourne l'identifiant de preset / master audio associé à la chorégraphie.
 */
export function getChoreoPresetId(choreo) {
  if (!choreo || typeof choreo !== 'object') return '';
  return (
    cleanString(choreo.presetId) ||
    cleanString(choreo.sequenceurId) ||
    cleanString(choreo.audioMasterId) ||
    cleanString(choreo.audioId)
  );
}

/**
 * Normalise un document `/choreographies` en exposant à la fois les champs Dançador
 * (`title`, `blocks`, `stepIds`, `blocksCount`, `repertoirePieceId`, `presetId`)
 * et les alias legacy (`nom`, `titre`, `elements`).
 */
export function normalizeDancadorChoreography(choreo) {
  if (!choreo || typeof choreo !== 'object') return null;

  const title = getChoreoTitle(choreo);
  const blocks = getChoreoBlocks(choreo);
  const stepIds = extractChoreoStepIds(choreo);
  const repertoirePieceId = getChoreoRepertoirePieceId(choreo);
  const presetId = getChoreoPresetId(choreo);

  return {
    ...choreo,
    title,
    nom: cleanString(choreo.nom) || title,
    titre: cleanString(choreo.titre) || title,
    blocks,
    elements: Array.isArray(choreo.elements) ? choreo.elements : blocks,
    stepIds,
    blocksCount: blocks.length,
    repertoirePieceId: repertoirePieceId || null,
    presetId: presetId || null,
  };
}
