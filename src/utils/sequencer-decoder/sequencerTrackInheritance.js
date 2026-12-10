/**
 * Résolution complète de l'héritage Maître / Esclave mesure par mesure
 * et résolution déterministe des variations (`[1ª VEZ]` et `probability >= 100`).
 */
import {
  isPlayableTrack,
  filterPlayableTracks,
  hasMeasureKey,
  getMeasureValue,
  resolveTrackMaster
} from './sequencerMasterResolver.js';

export { isPlayableTrack, filterPlayableTracks, resolveTrackMaster };

function findPatternById(patterns, patternId) {
  const target = String(patternId);
  const idx = patterns.findIndex((p) => String(p.id) === target);
  if (idx !== -1) return { pattern: patterns[idx], patternIndex: idx };

  const byNameIdx = patterns.findIndex((p) => p.name && p.name === target);
  if (byNameIdx !== -1) return { pattern: patterns[byNameIdx], patternIndex: byNameIdx };
  return { pattern: null, patternIndex: -1 };
}

function matchPatternFromMaster(slavePatterns, masterPattern, masterPatternIndex) {
  if (!Array.isArray(slavePatterns) || slavePatterns.length === 0 || !masterPattern) {
    return { pattern: null, patternIndex: -1 };
  }

  if (masterPattern.id !== undefined && masterPattern.id !== null) {
    const byId = slavePatterns.findIndex((p) => String(p.id) === String(masterPattern.id));
    if (byId !== -1) return { pattern: slavePatterns[byId], patternIndex: byId };
  }

  const masterName = String(masterPattern.name || '').trim().toLowerCase();
  if (masterName) {
    const byName = slavePatterns.findIndex(
      (p) => String(p.name || '').trim().toLowerCase() === masterName
    );
    if (byName !== -1) return { pattern: slavePatterns[byName], patternIndex: byName };
  }

  if (masterPatternIndex >= 0 && masterPatternIndex < slavePatterns.length) {
    return { pattern: slavePatterns[masterPatternIndex], patternIndex: masterPatternIndex };
  }

  return { pattern: null, patternIndex: -1 };
}

/**
 * Résout le motif actif d'une piste à la mesure `measureIndex` (0-indexée) :
 * `patternOverrides[m] === null` (silence) > `patternOverrides[m] === patternId` > `measureAssignments[m]` > Maître.
 */
export function resolveTrackPatternForMeasure(track, measureIndex, masterTrack = null) {
  const patterns = Array.isArray(track?.patterns) ? track.patterns : [];

  if (hasMeasureKey(track?.patternOverrides, measureIndex)) {
    const overrideVal = getMeasureValue(track.patternOverrides, measureIndex);
    if (overrideVal === null || overrideVal === '' || overrideVal === false) {
      return { pattern: null, patternIndex: -1, source: 'override_silence' };
    }
    const found = findPatternById(patterns, overrideVal);
    if (found.pattern) return { ...found, source: 'override' };
  }

  for (let i = 0; i < patterns.length; i++) {
    if (getMeasureValue(patterns[i]?.measureAssignments, measureIndex)) {
      return { pattern: patterns[i], patternIndex: i, source: 'direct' };
    }
  }
  if (hasMeasureKey(track?.measureAssignments, measureIndex)) {
    const directId = getMeasureValue(track.measureAssignments, measureIndex);
    if (directId !== null && directId !== false && directId !== '') {
      const found = findPatternById(patterns, directId);
      if (found.pattern) return { ...found, source: 'direct' };
    }
  }

  if (masterTrack) {
    const masterRes = resolveTrackPatternForMeasure(masterTrack, measureIndex, null);
    if (!masterRes.pattern) {
      return { pattern: null, patternIndex: -1, source: 'master_silence' };
    }
    const inherited = matchPatternFromMaster(patterns, masterRes.pattern, masterRes.patternIndex);
    return { ...inherited, source: inherited.pattern ? 'inherited' : 'inherited_missing' };
  }

  return { pattern: null, patternIndex: -1, source: 'empty' };
}

/**
 * Résout de manière déterministe la variation active d'un motif sur une mesure donnée :
 * `[1ª VEZ]` (`playFirstTimeOnly`) sur la 1re mesure d'un bloc contigu, ou `probability >= 100`.
 */
export function resolveDeterministicVariation(
  pattern,
  { isFirstInBlock = false, allowVariations = true } = {}
) {
  const variations = Array.isArray(pattern?.variations) ? pattern.variations : [];
  if (!allowVariations || variations.length === 0) return null;

  if (isFirstInBlock) {
    const firstTimeVar = variations.find(
      (v) => v && v.playFirstTimeOnly === true && v.enabled !== false
    );
    if (firstTimeVar) return firstTimeVar;
  }

  return (
    variations.find(
      (v) =>
        v &&
        v.enabled !== false &&
        (!v.playFirstTimeOnly || isFirstInBlock) &&
        Number(v.probability) >= 100
    ) || null
  );
}

/**
 * Construit la séquence mesure par mesure d'une piste (blocs contigus, offsets et variations).
 */
export function resolveTrackMeasureSequence(track, totalMeasures, allTracks = [], parsedData = {}) {
  const masterTrack = resolveTrackMaster(track, allTracks);
  const sequence = [];
  let prevPatternKey = null;
  let blockOffset = 0;

  for (let m = 0; m < totalMeasures; m++) {
    const resolved = resolveTrackPatternForMeasure(track, m, masterTrack);
    const pat = resolved.pattern;
    const patKey = pat ? `${pat.id}::${resolved.patternIndex}` : null;

    if (patKey && patKey === prevPatternKey) {
      blockOffset += 1;
    } else {
      blockOffset = 0;
      prevPatternKey = patKey;
    }

    const allowVars =
      getMeasureValue(track?.measureAllowVariations, m) !== false &&
      getMeasureValue(parsedData?.measureAllowVariations, m) !== false;
    const appliedVariation = pat
      ? resolveDeterministicVariation(pat, { isFirstInBlock: blockOffset === 0, allowVariations: allowVars })
      : null;

    sequence.push({
      measureIndex: m,
      pattern: pat,
      patternIndex: resolved.patternIndex,
      source: resolved.source,
      masterTrackId: masterTrack?.id ?? null,
      blockOffset,
      isFirstInBlock: blockOffset === 0,
      appliedVariation,
      activeSteps: appliedVariation?.steps ?? pat?.activeSteps ?? [],
      volumes: appliedVariation?.volumes?.length ? appliedVariation.volumes : (pat?.volumes || []),
      decays: appliedVariation?.decays?.length ? appliedVariation.decays : (pat?.decays || []),
      beatResolutions: appliedVariation?.beatResolutions || pat?.beatResolutions || null
    });
  }

  return { masterTrackId: masterTrack?.id ?? null, sequence };
}
