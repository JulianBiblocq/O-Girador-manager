/**
 * Expansion de la timeline mesure par mesure d'un preset Sequenciador
 * (signatures binaires/composées, BPM, transitions, héritage et événements datés en 144/noire).
 */
import { filterPlayableTracks, resolveTrackMeasureSequence } from './sequencerTrackInheritance.js';
import {
  DIVISIONS_PER_QUARTER,
  DIVISIONS_PER_TICK,
  normalizeTimeSig,
  getMeasureGeometry,
  computeTotalMeasures
} from './sequencerBarGeometry.js';
import { expandMeasureBarEvents } from './sequencerStepExpander.js';

export {
  DIVISIONS_PER_QUARTER,
  DIVISIONS_PER_TICK,
  normalizeTimeSig,
  getMeasureGeometry,
  computeTotalMeasures,
  expandMeasureBarEvents
};

function readSlot(container, index) {
  if (!container) return undefined;
  if (Array.isArray(container)) return container[index];
  return container[index] !== undefined ? container[index] : container[String(index)];
}

/**
 * Construit la timeline canonique complète (mesures, signatures, BPM, transitions, pistes et événements).
 */
export function expandSequencerTimeline(migratedPreset, rawParsedData = {}) {
  const allTracks = migratedPreset?.rawTracks || [];
  const playableTracks = filterPlayableTracks(allTracks);
  const totalMeasures = computeTotalMeasures(rawParsedData, playableTracks);
  const baseBpm = migratedPreset?.bpm || 120;
  const baseTimeSig = normalizeTimeSig(migratedPreset?.timeSig || rawParsedData?.timeSig);

  const trackResolutions = playableTracks.map((track) => ({
    track,
    ...resolveTrackMeasureSequence(track, totalMeasures, allTracks, rawParsedData)
  }));

  const measures = [];
  let currentSig = baseTimeSig;
  let currentBpm = baseBpm;
  let hasPercussionHits = false;

  for (let m = 0; m < totalMeasures; m++) {
    const rawSig = readSlot(rawParsedData.measureTimeSigs, m);
    if (rawSig) currentSig = normalizeTimeSig(rawSig);
    const rawBpm = readSlot(rawParsedData.measureBpms, m);
    if (Number.isFinite(Number(rawBpm)) && Number(rawBpm) > 0) currentBpm = Number(rawBpm);
    const bpmTransition = readSlot(rawParsedData.measureBpmTransitions, m) ?? null;
    const geometry = getMeasureGeometry(currentSig);

    const trackBars = {};
    for (const { track, sequence } of trackResolutions) {
      const exec = sequence[m];
      const expanded = expandMeasureBarEvents(exec, geometry, track.defaultDecay);
      if (track.family === 'percussion' && expanded.events.length > 0) hasPercussionHits = true;

      trackBars[track.id] = {
        trackId: track.id,
        instrumentId: track.instrumentId,
        patternId: exec.pattern?.id ?? null,
        patternName: exec.pattern?.name ?? null,
        source: exec.source,
        blockOffset: exec.blockOffset,
        barSpan: expanded.barSpan,
        stepOffset: expanded.stepOffset,
        beatResolutions: expanded.beatResolutions,
        appliedVariation: exec.appliedVariation
          ? {
              id: exec.appliedVariation.id,
              name: exec.appliedVariation.name,
              playFirstTimeOnly: exec.appliedVariation.playFirstTimeOnly,
              probability: exec.appliedVariation.probability
            }
          : null,
        events: expanded.events
      };
    }

    measures.push({
      measureIndex: m,
      measureNumber: m + 1,
      ...geometry,
      bpm: currentBpm,
      bpmTransition,
      trackBars
    });
  }

  return {
    totalMeasures,
    divisionsPerQuarter: DIVISIONS_PER_QUARTER,
    divisionsPerTick: DIVISIONS_PER_TICK,
    baseBpm,
    baseTimeSig,
    tracks: trackResolutions.map(({ track, masterTrackId }) => ({
      id: track.id,
      instrumentIdx: track.instrumentIdx,
      instrumentId: track.instrumentId,
      instrumentName: track.instrumentName,
      displayName: track.displayName,
      customName: track.customName,
      family: track.family,
      role: track.role,
      muted: Boolean(track.muted),
      masterTrackId,
      preRollActiveSteps: track.preRollActiveSteps
    })),
    measures,
    hasPercussionHits
  };
}
