/**
 * Construction des dictionnaires mémoïsés pour une résolution instantanée O(1)
 * des ressources liées aux morceaux du Répertoire.
 */
import { normalizeString } from './repertoireFinders.js';
import {
  getChoreoPresetId,
  getChoreoRepertoirePieceId,
  getChoreoTitle,
} from './dancadorChoreoNormalizer.js';

/**
 * Construit un ensemble de dictionnaires indexés pour une résolution en temps constant.
 *
 * @param {Object} params
 * @param {Array} [params.catalogRhythms]
 * @param {Array} [params.toadasList]
 * @param {Array} [params.cultureDocsList]
 * @param {Array} [params.choreographies]
 * @param {Array} [params.toadaPacks]
 * @returns {Object} Index mémoïsés
 */
export function buildResolutionDictionaries({
  catalogRhythms = [],
  toadasList = [],
  cultureDocsList = [],
  choreographies = [],
  toadaPacks = [],
  signalsCatalog = []
} = {}) {
  // Index Sequenciador
  const seqById = new Map();
  const seqByNormTitle = new Map();
  (catalogRhythms || []).forEach((r) => {
    if (r.id) seqById.set(r.id, r);
    if (r.presetId) seqById.set(r.presetId, r);
    if (r.jsonUrl) seqById.set(r.jsonUrl, r);

    const norm = normalizeString(r.titre || r.name || r.displayTitle);
    if (norm && (!seqByNormTitle.has(norm) || r._collection === 'presets')) {
      seqByNormTitle.set(norm, r);
    }
  });

  // Index Toadas
  const toadasById = new Map();
  const toadasByNormTitle = new Map();
  (toadasList || []).forEach((t) => {
    if (t.id) toadasById.set(t.id, t);
    const norm = normalizeString(t.titre);
    if (norm && !toadasByNormTitle.has(norm)) {
      toadasByNormTitle.set(norm, t);
    }
  });

  // Index Fiches Culture
  const cultureById = new Map();
  const cultureByNormTitle = new Map();
  (cultureDocsList || []).forEach((c) => {
    if (c.id) cultureById.set(c.id, c);
    const norm = normalizeString(c.titre || c.name);
    if (norm && !cultureByNormTitle.has(norm)) {
      cultureByNormTitle.set(norm, c);
    }
  });

  // Index Chorégraphies Dançador
  const choreosById = new Map();
  const choreosBySeqId = new Map();
  const choreosByPieceId = new Map();
  const choreosByNormTitle = new Map();
  (choreographies || []).forEach((ch) => {
    if (ch.id) choreosById.set(ch.id, ch);
    const presetRef = getChoreoPresetId(ch);
    if (presetRef) choreosBySeqId.set(presetRef, ch);
    if (ch.sequenceurId) choreosBySeqId.set(ch.sequenceurId, ch);
    if (ch.presetId) choreosBySeqId.set(ch.presetId, ch);
    if (ch.audioMasterId) choreosBySeqId.set(ch.audioMasterId, ch);
    if (ch.audioId) choreosBySeqId.set(ch.audioId, ch);
    const linkedPieceId = getChoreoRepertoirePieceId(ch);
    if (linkedPieceId && !choreosByPieceId.has(linkedPieceId)) {
      choreosByPieceId.set(linkedPieceId, ch);
    }

    const norm = normalizeString(getChoreoTitle(ch));
    if (norm && !choreosByNormTitle.has(norm)) {
      choreosByNormTitle.set(norm, ch);
    }
  });

  // Index Cantador (toada_packs)
  const cantadorById = new Map();
  const cantadorByNormTitle = new Map();
  (toadaPacks || []).forEach((p) => {
    if (p.id) cantadorById.set(p.id, p);
    const norm = normalizeString(
      p.title || p.titre || p.nom || p.metadata?.title || p.metadata?.toada || p.project?.title
    );
    if (norm && !cantadorByNormTitle.has(norm)) {
      cantadorByNormTitle.set(norm, p);
    }
  });

  return {
    seqById,
    seqByNormTitle,
    toadasById,
    toadasByNormTitle,
    cultureById,
    cultureByNormTitle,
    choreosById,
    choreosBySeqId,
    choreosByPieceId,
    choreosByNormTitle,
    cantadorById,
    cantadorByNormTitle,
    signalsCatalog: Array.isArray(signalsCatalog) ? signalsCatalog : []
  };
}
