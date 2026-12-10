/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * O Girador — Passerelle SSOT entre `sequencer-decoder` et les rendus de tablature
 * (catalogue d'instruments, libellés de pupitres, jetons de pas scindés `[s0, s1]`
 * et résolution des pistes percussives / mesures).
 */
import {
  CANONICAL_INSTRUMENTS,
  resolveCanonicalInstrument
} from './sequencer-decoder/sequencerInstrumentCatalog.js';
import { migrateSequencerPreset } from './sequencer-decoder/sequencerVersionMigrator.js';
import {
  filterPlayableTracks,
  resolveTrackMeasureSequence
} from './sequencer-decoder/sequencerTrackInheritance.js';
import {
  computeTotalMeasures,
  normalizeTimeSig
} from './sequencer-decoder/sequencerBarGeometry.js';

const ROLE_TO_LEGACY_TYPE = {
  gongue: 'gongue',
  semente: 'shake',
  voice: 'voice'
};

const EXCLUDED_INSTRUMENT_IDS = new Set(['apito', 'puxador', 'coro', 'toada']);
const EXCLUDED_TRACK_LABEL_RE = /\b(apito|puxador|coro|toada|voix|chant|vocal)\b/i;

/**
 * Catalogue standard des instruments dérivé en SSOT depuis `CANONICAL_INSTRUMENTS`.
 */
export const INSTRUMENTS_CATALOG = CANONICAL_INSTRUMENTS.map((inst) => ({
  id: inst.id,
  name: inst.name,
  type: ROLE_TO_LEGACY_TYPE[inst.role] || 'hands'
}));

/**
 * Détermine le libellé d'un instrument pour l'affichage de la tablature.
 *
 * @param {Object} track - Groupe de piste (brut ou migré)
 * @param {boolean} isFirstBlock - Vrai s'il s'agit du tout premier bloc de la partition
 * @returns {string} Nom complet ou abrégé
 */
export const getInstrumentLabel = (track, isFirstBlock) => {
  const hasHint =
    Boolean(track?.instrumentId || track?.instrumentName || track?.instrument || track?.name) ||
    (track?.instrumentIdx !== undefined && track?.instrumentIdx !== null && track?.instrumentIdx !== '');
  const resolvedName = track?.instrumentName || (hasHint ? resolveCanonicalInstrument(track).name : '');
  const customLabel = track?.customName || resolvedName || (track?.id ? `Piste ${track.id}` : 'Instrument');

  if (isFirstBlock || customLabel.length <= 4) {
    return customLabel;
  }
  return customLabel.substring(0, 3);
};

function normalizeHitSymbol(raw) {
  if (raw === 0 || raw === '0' || raw === '' || raw === undefined || raw === null || raw === false) {
    return null;
  }
  if (raw === true) {
    return 'X';
  }
  const text = String(raw).trim();
  return text && text !== '-' ? text : null;
}

/**
 * Formate un pas (scalaire ou tuple scindé `[s0, s1]`) sans jamais jeter `s1`.
 * Retourne `-`, `X`, `D/E`, `-/E` ou `D/-`.
 */
export const formatTablatureStepToken = (rawStep) => {
  if (Array.isArray(rawStep)) {
    const first = normalizeHitSymbol(rawStep[0]);
    const second = normalizeHitSymbol(rawStep[1]);
    if (!first && !second) {
      return '-';
    }
    return `${first || '-'}/${second || '-'}`;
  }
  return normalizeHitSymbol(rawStep) || '-';
};

/**
 * Formate une séquence de pas en chaîne monospace séparée par des espaces.
 */
export const formatStepsSequence = (steps = [], stepCount = 16) => {
  const tokens = [];
  for (let s = 0; s < stepCount; s++) {
    tokens.push(formatTablatureStepToken(steps[s]));
  }
  return tokens.join(' ');
};

/**
 * Indique si une piste migrée appartient aux percussions instrumentales (hors Apito et Voix).
 */
export const isInstrumentalPercussionTrack = (track, { checkLabelRegex = false } = {}) => {
  if (!track || track.family !== 'percussion' || track.type === 'voice') {
    return false;
  }
  if (EXCLUDED_INSTRUMENT_IDS.has(String(track.instrumentId || '').toLowerCase())) {
    return false;
  }
  if (checkLabelRegex) {
    const label = String(track.displayName || '').trim();
    return Boolean(label) && !EXCLUDED_TRACK_LABEL_RE.test(label);
  }
  return true;
};

function readMeasureSlot(container, measureIndex) {
  if (!container) {
    return undefined;
  }
  if (Array.isArray(container)) {
    return container[measureIndex];
  }
  return container[measureIndex] !== undefined
    ? container[measureIndex]
    : container[String(measureIndex)];
}

/**
 * Résout les tableaux mesure par mesure de signatures rythmiques et de BPM (propagation avant).
 */
export function buildResolvedMeasureArrays(totalMeasures, measureTimeSigs, measureBpms, baseTimeSig, baseBpm) {
  const resolvedTimeSigs = [];
  const resolvedBpms = [];
  let currentSig = normalizeTimeSig(baseTimeSig);
  let currentBpm = Number(baseBpm) > 0 ? Number(baseBpm) : 120;

  for (let m = 0; m < totalMeasures; m++) {
    const rawSig = readMeasureSlot(measureTimeSigs, m);
    if (rawSig) {
      currentSig = normalizeTimeSig(rawSig);
    }
    const rawBpm = readMeasureSlot(measureBpms, m);
    if (Number.isFinite(Number(rawBpm)) && Number(rawBpm) > 0) {
      currentBpm = Number(rawBpm);
    }
    resolvedTimeSigs.push(currentSig);
    resolvedBpms.push(currentBpm);
  }

  return { resolvedTimeSigs, resolvedBpms };
}

/**
 * Prépare le contexte percussif résolu d'un preset Sequenciador pour les tablatures et aperçus.
 */
export function resolvePercussionTablatureContext(parsedData, { checkLabelRegex = false } = {}) {
  if (!parsedData || typeof parsedData !== 'object') {
    return {
      migrated: null,
      allTracks: [],
      percussionTracks: [],
      trackEntries: [],
      totalMeasures: 0,
      resolvedTimeSigs: [],
      resolvedBpms: []
    };
  }

  const migrated = migrateSequencerPreset(parsedData);
  const allTracks = migrated.rawTracks || [];
  const percussionTracks = filterPlayableTracks(allTracks).filter((track) =>
    isInstrumentalPercussionTrack(track, { checkLabelRegex })
  );
  const totalMeasures = computeTotalMeasures(parsedData, allTracks);
  const trackEntries = percussionTracks.map((track) => ({
    track,
    ...resolveTrackMeasureSequence(track, totalMeasures, allTracks, parsedData)
  }));
  const { resolvedTimeSigs, resolvedBpms } = buildResolvedMeasureArrays(
    totalMeasures,
    parsedData.measureTimeSigs,
    parsedData.measureBpms,
    migrated.timeSig || parsedData.timeSig || '4/4',
    migrated.bpm || 120
  );

  return {
    migrated,
    allTracks,
    percussionTracks,
    trackEntries,
    totalMeasures,
    resolvedTimeSigs,
    resolvedBpms
  };
}
