/**
 * Résolution vivante et liaisons dynamiques des morceaux du Répertoire
 * (presets Sequenciador, Toadas, fiches culturelles, Dançador, Cantador et tablature paresseuse).
 */
import { formatPieceTablature } from './tablatureFormatter.js';
import { normalizeString, isCantadorValidated } from './repertoireFinders.js';
import { resolvePieceMediaAndMeta } from './repertoireMediaResolver.js';

export { resolvePieceTrainings } from './resolvePieceTrainings.js';
export {
  normalizeString,
  findMatchingPreset,
  findMatchingToada,
  findMatchingCultureDoc,
  findMatchingChoreography,
  isCantadorValidated,
  findMatchingCantadorPack
} from './repertoireFinders.js';
export { buildResolutionDictionaries } from './repertoireDictionaries.js';

/**
 * Résout dynamiquement l'intégralité des données techniques et artistiques vivantes d'un morceau
 * depuis la mémoire vive, sans recalculer la tablature lourde (calcul paresseux).
 *
 * @param {Object} piece - Fiche morceau issue de Firestore
 * @param {Object} dicts - Dictionnaires d'indexation construits par buildResolutionDictionaries
 * @returns {Object|null} Objet résolu avec toutes les liaisons actives et indicateurs
 */
export function resolvePieceLiveTechnicalData(piece, dicts) {
  if (!piece) return null;

  const d = dicts || {};
  const normTitre = normalizeString(piece.titre);

  // 1. Résolution du preset Sequenciador
  let preset = null;
  if (piece.sequenceurId && d.seqById?.has(piece.sequenceurId)) {
    preset = d.seqById.get(piece.sequenceurId);
  } else if (piece.sequenceurFileUrl && d.seqById?.has(piece.sequenceurFileUrl)) {
    preset = d.seqById.get(piece.sequenceurFileUrl);
  } else if (normTitre && d.seqByNormTitle?.has(normTitre)) {
    preset = d.seqByNormTitle.get(normTitre);
  }

  // 2. Résolution de la Toada du Varal
  let activeToada = null;
  if (piece.toadaDocId && d.toadasById?.has(piece.toadaDocId)) {
    activeToada = d.toadasById.get(piece.toadaDocId);
  } else if (normTitre && d.toadasByNormTitle?.has(normTitre)) {
    activeToada = d.toadasByNormTitle.get(normTitre);
  }

  // 3. Résolution des Fiches Culturelles du Varal (multi-liaison dynamique avec rétrocompatibilité)
  const ids = Array.isArray(piece.cultureDocIds)
    ? piece.cultureDocIds
    : (piece.cultureDocId ? [piece.cultureDocId] : []);

  let activeCultureDocs = [];
  if (ids.length > 0 && d.cultureById) {
    activeCultureDocs = ids.map((id) => d.cultureById.get(id)).filter(Boolean);
  } else if (normTitre && d.cultureByNormTitle?.has(normTitre)) {
    const match = d.cultureByNormTitle.get(normTitre);
    if (match) activeCultureDocs = [match];
  }

  const activeCultureDoc = activeCultureDocs[0] || null;

  // 4. Résolution de la Chorégraphie Dançador
  let activeChoreography = null;
  if (piece.dancadorChoreoId && d.choreosById?.has(piece.dancadorChoreoId)) {
    activeChoreography = d.choreosById.get(piece.dancadorChoreoId);
  } else if (piece.id && d.choreosByPieceId?.has(piece.id)) {
    activeChoreography = d.choreosByPieceId.get(piece.id);
  } else if (piece.sequenceurId && d.choreosBySeqId?.has(piece.sequenceurId)) {
    activeChoreography = d.choreosBySeqId.get(piece.sequenceurId);
  } else if (preset?.id && d.choreosBySeqId?.has(preset.id)) {
    activeChoreography = d.choreosBySeqId.get(preset.id);
  } else if (normTitre && d.choreosByNormTitle?.has(normTitre)) {
    activeChoreography = d.choreosByNormTitle.get(normTitre);
  }

  // 5. Résolution du Pack Cantador (Atelier Vocal)
  let activeCantadorPack = null;
  const targetCantadorId = piece.cantadorToadaId || activeToada?.cantadorToadaId;
  if (targetCantadorId && d.cantadorById?.has(targetCantadorId)) {
    activeCantadorPack = d.cantadorById.get(targetCantadorId);
  } else if (normTitre && d.cantadorByNormTitle?.has(normTitre)) {
    activeCantadorPack = d.cantadorByNormTitle.get(normTitre);
  }

  const resolvedCantadorToadaId =
    piece.cantadorToadaId ||
    activeToada?.cantadorToadaId ||
    activeCantadorPack?.id ||
    null;

  const hasCantador = isCantadorValidated({ ...piece, activeToada }, activeCantadorPack);

  // 6. Résolution des médias, signaux, tempo et histoire
  const mediaMeta = resolvePieceMediaAndMeta({
    piece,
    preset,
    activeToada,
    activeCultureDoc,
    activeCultureDocs,
    signalsCatalog: d.signalsCatalog || []
  });

  return {
    ...piece,
    preset,
    activeToada,
    activeCultureDoc,
    activeCultureDocs,
    activeChoreography,
    activeCantadorPack,
    cantadorToadaId: resolvedCantadorToadaId,
    ...mediaMeta,
    sequenceurType: preset?._collection || piece.sequenceurType || (preset ? 'presets' : null),
    sequenceurId: piece.sequenceurId || preset?.id || null,
    hasSequencer: Boolean(preset || piece.sequenceurId || piece.sequenceurFileUrl),
    hasAudio: Boolean(mediaMeta.activeAudioUrl),
    hasChoreography: Boolean(activeChoreography || piece.dancadorChoreoId),
    hasToada: Boolean(activeToada || piece.toadaDocId),
    hasCulture:
      activeCultureDocs.length > 0 ||
      Boolean(piece.cultureDocId) ||
      (Array.isArray(piece.cultureDocIds) && piece.cultureDocIds.length > 0),
    hasCantador
  };
}

/**
 * Calcul paresseux (lazy) de la tablature textuelle complète.
 * N'est exécuté qu'à la demande explicite (ex. ouverture de la modale Tablature).
 *
 * @param {Object} resolvedPiece - Morceau résolu par resolvePieceLiveTechnicalData
 * @returns {string} Partition textuelle formatée
 */
export function getPieceTablature(resolvedPiece) {
  if (!resolvedPiece) return '';
  if (resolvedPiece.preset?.parsedData) {
    try {
      const generated = formatPieceTablature(resolvedPiece.preset.parsedData);
      if (generated) return generated;
    } catch (e) {
      console.warn('Erreur lors du calcul dynamique de la tablature :', e);
    }
  }
  return resolvedPiece.tablature || '';
}
