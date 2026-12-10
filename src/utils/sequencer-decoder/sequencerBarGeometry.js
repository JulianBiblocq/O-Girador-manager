/**
 * Géométrie rythmique canonique par mesure en base `DIVISIONS_PER_QUARTER = 144`
 * (1 tick Sequenciador = 6 divisions), calcul du nombre total de mesures et découpage multi-mesures.
 */

export const DIVISIONS_PER_QUARTER = 144;
export const DIVISIONS_PER_TICK = 6;

const VALID_TIME_SIGS = new Set(['2/4', '3/4', '4/4', '6/8', '9/8', '12/8']);

/**
 * Normalise une signature rythmique vers les 6 métriques canoniques de Sequenciador.
 */
export function normalizeTimeSig(raw) {
  const cleaned = String(raw || '').replace(/\s+/g, '');
  return VALID_TIME_SIGS.has(cleaned) ? cleaned : '4/4';
}

/**
 * Calcule la géométrie exacte d'une mesure :
 * - Binaire (`2/4`, `3/4`, `4/4`) : `ticksPerBeat = 24` (144 div/temps), `defaultSubdivisions = 4`.
 * - Composé (`6/8`, `9/8`, `12/8`) : `ticksPerBeat = 36` (216 div/temps), `defaultSubdivisions = 3`.
 */
export function getMeasureGeometry(rawTimeSig = '4/4') {
  const timeSig = normalizeTimeSig(rawTimeSig);
  const [numStr, denStr] = timeSig.split('/');
  const numerator = Number(numStr);
  const denominator = Number(denStr);
  const isCompound = denominator === 8;
  const beatsCount = isCompound ? numerator / 3 : numerator;
  const ticksPerBeat = isCompound ? 36 : 24;
  const divisionsPerBeat = ticksPerBeat * DIVISIONS_PER_TICK;
  const defaultSubdivisions = isCompound ? 3 : 4;
  const measureDivisions = beatsCount * divisionsPerBeat;
  const nominalBarSteps = beatsCount * defaultSubdivisions;

  return {
    timeSig,
    numerator,
    denominator,
    beatsCount,
    isCompound,
    ticksPerBeat,
    divisionsPerBeat,
    defaultSubdivisions,
    measureDivisions,
    nominalBarSteps
  };
}

function maxKeyIndex(container) {
  if (!container) return -1;
  if (Array.isArray(container)) return container.length - 1;
  return Object.keys(container).reduce((max, key) => {
    const num = Number(key);
    return Number.isInteger(num) && num >= 0 && container[key] !== undefined ? Math.max(max, num) : max;
  }, -1);
}

/**
 * Détermine le nombre total de mesures du morceau depuis l'ensemble des pistes, sections et signaux.
 */
export function computeTotalMeasures(parsedData = {}, tracks = []) {
  let total = Math.max(0, Math.trunc(Number(parsedData.totalMeasures) || 0));

  for (const track of tracks) {
    total = Math.max(total, maxKeyIndex(track.patternOverrides) + 1);
    total = Math.max(total, maxKeyIndex(track.measureAssignments) + 1);
    for (const pat of track.patterns || []) {
      const assign = pat?.measureAssignments;
      if (Array.isArray(assign)) {
        for (let i = 0; i < assign.length; i++) {
          if (assign[i]) total = Math.max(total, i + 1);
        }
      } else if (assign && typeof assign === 'object') {
        for (const [k, v] of Object.entries(assign)) {
          const n = Number(k);
          if (v && Number.isInteger(n) && n >= 0) total = Math.max(total, n + 1);
        }
      }
    }
  }

  for (const sec of parsedData.songSections || []) {
    if (Number.isFinite(Number(sec?.endMeasure))) {
      total = Math.max(total, Math.trunc(Number(sec.endMeasure)) + 1);
    }
  }

  total = Math.max(total, maxKeyIndex(parsedData.measureSignals) + 1);
  if (total === 0 && tracks.some((t) => (t.patterns || []).length > 0)) return 1;
  return total;
}

/**
 * Calcule la tranche de pas (`stepOffset`, `barSpan`) et les `beatResolutions` d'une mesure
 * au sein d'un motif simple ou multi-mesures (`pattern.steps >= nominalBarSteps * 2`).
 */
export function resolveBarSliceConfig(barExecution, geometry) {
  const { beatsCount, defaultSubdivisions } = geometry;
  const rawBeatRes = Array.isArray(barExecution.beatResolutions) ? barExecution.beatResolutions : null;
  const sanitizeRes = (val) => {
    const n = Math.trunc(Number(val));
    return Number.isFinite(n) && n > 0 ? n : defaultSubdivisions;
  };

  const firstBarRes =
    rawBeatRes && rawBeatRes.length >= beatsCount
      ? rawBeatRes.slice(0, beatsCount).map(sanitizeRes)
      : Array(beatsCount).fill(defaultSubdivisions);
  const firstBarSteps = firstBarRes.reduce((acc, n) => acc + n, 0);

  const activeLen = Array.isArray(barExecution.activeSteps) ? barExecution.activeSteps.length : 0;
  const declaredSteps = barExecution.appliedVariation
    ? activeLen
    : (barExecution.pattern?.stepCount || activeLen);
  const totalSteps = Math.max(declaredSteps, activeLen);
  const isMultiMeasure = totalSteps >= firstBarSteps * 2;
  const barSpan = isMultiMeasure ? Math.max(1, Math.floor(totalSteps / firstBarSteps)) : 1;
  const barInPattern = barSpan > 1 ? barExecution.blockOffset % barSpan : 0;

  if (barSpan > 1) {
    if (rawBeatRes && rawBeatRes.length >= (barInPattern + 1) * beatsCount) {
      const startBeat = barInPattern * beatsCount;
      let stepOffset = 0;
      for (let b = 0; b < startBeat; b++) stepOffset += sanitizeRes(rawBeatRes[b]);
      return {
        barSpan,
        stepOffset,
        barBeatResolutions: rawBeatRes.slice(startBeat, startBeat + beatsCount).map(sanitizeRes)
      };
    }
    return { barSpan, stepOffset: barInPattern * firstBarSteps, barBeatResolutions: firstBarRes };
  }

  if (rawBeatRes && rawBeatRes.length >= beatsCount) {
    return { barSpan: 1, stepOffset: 0, barBeatResolutions: firstBarRes };
  }
  if (totalSteps > 0 && totalSteps < firstBarSteps * 2 && totalSteps % beatsCount === 0) {
    return {
      barSpan: 1,
      stepOffset: 0,
      barBeatResolutions: Array(beatsCount).fill(totalSteps / beatsCount)
    };
  }
  return { barSpan: 1, stepOffset: 0, barBeatResolutions: firstBarRes };
}
