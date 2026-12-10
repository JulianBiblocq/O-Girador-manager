/**
 * Migration des presets Sequenciador (`tracks[]` modernes, repli legacy `circles[]`
 * et motifs isolés `activeSteps[]`) vers des pistes et variations normalisées.
 */
import {
  DEFAULT_VOLUME,
  DEFAULT_PERCUSSION_DECAY,
  DEFAULT_VOICE_DECAY,
  resolveCanonicalInstrument,
  normalizeScaleArray,
  convertCircleToTrack
} from './sequencerInstrumentCatalog.js';

export {
  DEFAULT_VOLUME,
  DEFAULT_PERCUSSION_DECAY,
  DEFAULT_VOICE_DECAY,
  CANONICAL_INSTRUMENTS,
  resolveCanonicalInstrument,
  normalizeScaleArray
} from './sequencerInstrumentCatalog.js';

function normalizeVariation(v, patternIdx, varIdx, defaultDecay, isLegacyVersion) {
  const varSteps = Array.isArray(v?.steps)
    ? v.steps
    : (Array.isArray(v?.activeSteps) ? v.activeSteps : []);
  return {
    ...v,
    id: v?.id ?? `var_${patternIdx}_${varIdx}`,
    name: String(v?.name || `Variation ${varIdx + 1}`).trim(),
    steps: varSteps,
    activeSteps: varSteps,
    volumes: normalizeScaleArray(v?.volumes ?? v?.stepVolumes, DEFAULT_VOLUME, isLegacyVersion),
    decays: normalizeScaleArray(v?.decays ?? v?.stepDecays, defaultDecay, isLegacyVersion),
    playFirstTimeOnly: Boolean(v?.playFirstTimeOnly),
    probability:
      v?.probability !== undefined && v?.probability !== null ? Number(v.probability) : 100
  };
}

function normalizePattern(rawPattern = {}, index, defaultDecay, isLegacyVersion) {
  const activeSteps = Array.isArray(rawPattern.activeSteps)
    ? rawPattern.activeSteps
    : (Array.isArray(rawPattern.steps) ? rawPattern.steps : []);
  const stepCount =
    typeof rawPattern.steps === 'number' && rawPattern.steps > 0
      ? rawPattern.steps
      : activeSteps.length;
  const variations = Array.isArray(rawPattern.variations)
    ? rawPattern.variations.map((v, vIdx) =>
        normalizeVariation(v, index, vIdx, defaultDecay, isLegacyVersion)
      )
    : [];

  return {
    ...rawPattern,
    id: rawPattern.id ?? `pat_${index}`,
    name: String(rawPattern.name || `Motif ${index + 1}`).trim(),
    steps: stepCount,
    stepCount,
    activeSteps,
    volumes: normalizeScaleArray(rawPattern.volumes ?? rawPattern.stepVolumes, DEFAULT_VOLUME, isLegacyVersion),
    decays: normalizeScaleArray(rawPattern.decays ?? rawPattern.stepDecays, defaultDecay, isLegacyVersion),
    beatResolutions: Array.isArray(rawPattern.beatResolutions) ? rawPattern.beatResolutions : null,
    measureAssignments: rawPattern.measureAssignments || {},
    variations
  };
}

/**
 * Migre un preset Sequenciador (moderne `tracks[]`, legacy `circles[]` ou motif isolé)
 * vers une structure canonique unifiée prête pour la résolution d'héritage et de timeline.
 */
export function migrateSequencerPreset(presetDocOrParsedData) {
  const parsedData = presetDocOrParsedData?.parsedData || presetDocOrParsedData || {};
  if (!parsedData || typeof parsedData !== 'object') {
    return {
      version: 3,
      isLegacyVersion: false,
      source: 'empty',
      rawTracks: [],
      metadata: {},
      bpm: 120,
      timeSig: '4/4'
    };
  }

  const hasExplicitVersion =
    parsedData.version !== undefined && parsedData.version !== null && parsedData.version !== '';
  const parsedVersion = hasExplicitVersion ? Number(parsedData.version) : null;

  let source = 'empty';
  let sourceTracks = [];
  if (Array.isArray(parsedData.tracks) && parsedData.tracks.length > 0) {
    source = 'tracks';
    sourceTracks = parsedData.tracks;
  } else if (Array.isArray(parsedData.circles) && parsedData.circles.length > 0) {
    source = 'circles';
    sourceTracks = parsedData.circles.map((c, idx) =>
      convertCircleToTrack(c, idx, parsedData.totalMeasures || 1)
    );
  } else if (Array.isArray(parsedData.activeSteps) && parsedData.activeSteps.length > 0) {
    source = 'single_pattern';
    sourceTracks = [convertCircleToTrack(parsedData, 0, parsedData.totalMeasures || 1)];
  }

  const isLegacyVersion =
    (parsedVersion !== null && Number.isFinite(parsedVersion) && parsedVersion < 3) ||
    (source === 'circles' && parsedVersion === null);

  const rawTracks = sourceTracks.map((track, idx) => {
    const inst = resolveCanonicalInstrument(track, { isLegacyVersion });
    const defaultDecay = inst.family === 'voice' ? DEFAULT_VOICE_DECAY : DEFAULT_PERCUSSION_DECAY;
    const customName = String(track?.customName || '').trim() || null;
    const rawPatterns = Array.isArray(track?.patterns)
      ? track.patterns
      : (Array.isArray(track?.activeSteps) || Array.isArray(track?.steps)
          ? [convertCircleToTrack(track, idx, parsedData.totalMeasures || 1).patterns[0]]
          : []);

    return {
      ...track,
      id: track?.id ?? `track_${idx}`,
      instrumentIdx: inst.idx,
      instrumentId: inst.id,
      instrumentName: inst.name,
      family: inst.family,
      role: inst.role,
      customName,
      displayName: customName || inst.name,
      defaultDecay,
      preRollActiveSteps: Array.isArray(track?.preRollActiveSteps) ? track.preRollActiveSteps : [],
      patterns: rawPatterns.map((p, pIdx) => normalizePattern(p, pIdx, defaultDecay, isLegacyVersion))
    };
  });

  const bpm =
    Number(
      parsedData.metadata?.officialBpm ||
        parsedData.bpm ||
        parsedData.metadata?.bpm ||
        presetDocOrParsedData?.bpm
    ) || 120;

  return {
    version: parsedVersion ?? 3,
    isLegacyVersion,
    source,
    rawTracks,
    metadata: parsedData.metadata || {},
    bpm,
    timeSig: parsedData.timeSig || '4/4'
  };
}
