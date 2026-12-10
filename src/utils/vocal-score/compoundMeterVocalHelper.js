/**
 * Utilitaires purs de métrique composée (`6/8`, `9/8`, `12/8`) pour le moteur vocal :
 * capacité exacte en divisions (`12` et `144` par noire), détection proportionnelle de la
 * densité réelle d'un pattern Cantador et découpage rythmique respectant les noires pointées.
 */

const COMPOUND_TABLE_144 = [
  { div144: 864, type: 'whole', dotted: true, validStart: (d) => d === 0 },
  { div144: 432, type: 'half', dotted: true, validStart: (d) => d % 216 === 0 },
  { div144: 216, type: 'quarter', dotted: true, validStart: (d) => d % 216 === 0 },
  {
    div144: 144,
    type: 'quarter',
    dotted: false,
    validStart: (d, isRest) => (isRest ? d % 216 === 0 : d % 72 === 0 && (d % 216) + 144 <= 216),
  },
  {
    div144: 108,
    type: 'eighth',
    dotted: true,
    validStart: (d, isRest) =>
      d % 36 === 0 && (d % 216) + 108 <= 216 && (!isRest || d % 72 === 0),
  },
  {
    div144: 72,
    type: 'eighth',
    dotted: false,
    validStart: (d, isRest) =>
      d % 36 === 0 && (d % 216) + 72 <= 216 && (!isRest || d % 72 === 0),
  },
  {
    div144: 54,
    type: '16th',
    dotted: true,
    validStart: (d, isRest) => !isRest && d % 18 === 0 && (d % 72) + 54 <= 72,
  },
  {
    div144: 36,
    type: '16th',
    dotted: false,
    validStart: (d) => d % 18 === 0 && (d % 72) + 36 <= 72,
  },
  { div144: 18, type: '32nd', dotted: false, validStart: () => true },
];

/**
 * Indique si la signature rythmique est une mesure composée ternaire (`6/8`, `9/8`, `12/8`).
 */
export function isCompoundVocalMeter(beatsPerMeasure, beatType) {
  return Number(beatType) === 8 && Number(beatsPerMeasure) > 0 && Number(beatsPerMeasure) % 3 === 0;
}

/**
 * Calcule la capacité exacte d'une mesure (complète ou anacrouse) en bases `12` et `144` par noire.
 */
export function getVocalMeasureCapacity(beatsCount, beatType = 4) {
  const safeBeats = Math.max(1, Number(beatsCount) || 1);
  const safeType = Number(beatType) || 4;
  return {
    divisions12: (safeBeats * 48) / safeType,
    divisions144: Math.round((safeBeats * 576) / safeType),
  };
}

function clampStepsPerEighth(ratio) {
  if (ratio <= 1.25) return 1;
  if (ratio <= 2.5) return 2;
  return 4;
}

/**
 * Infère le nombre de pas Cantador par croche (`1`, `2` ou `4`) selon la densité réelle des patterns.
 */
export function inferCompoundStepsPerEighth(patterns = [], beatsPerMeasure = 6) {
  const safeBeats = Math.max(3, Number(beatsPerMeasure) || 6);
  for (const pat of patterns) {
    if (!pat || typeof pat !== 'object') continue;
    if (Number(pat.stepsPerMeasure) > 0) {
      return clampStepsPerEighth(Number(pat.stepsPerMeasure) / safeBeats);
    }
    const main = Array.isArray(pat.mainSteps) ? pat.mainSteps : pat.pack?.grid?.steps;
    if (Array.isArray(main) && main.length > 0) {
      const mCount = Math.max(1, Number(pat.measuresCount) || 1);
      const hasTail = Boolean(pat.hasTailBeat || pat.exitBeat === 1);
      for (const candidate of [1, 2, 4]) {
        const expected = mCount * safeBeats * candidate;
        if (main.length === expected || (hasTail && main.length === expected + 3 * candidate)) {
          return candidate;
        }
      }
      return clampStepsPerEighth(main.length / (mCount * safeBeats));
    }
    const ana = Array.isArray(pat.anacrusisSteps) ? pat.anacrusisSteps : pat.pack?.alignment?.anacrusis?.steps;
    if (Array.isArray(ana) && ana.length > 0) {
      return clampStepsPerEighth(ana.length / safeBeats);
    }
  }
  return 2;
}

/**
 * Infère le nombre de pas par croche depuis la longueur d'un tableau de pas isolé en métrique composée.
 */
export function inferStepsPerEighthFromArray(stepsLength, beatsCount) {
  if (!stepsLength || stepsLength <= 0) return 2;
  return clampStepsPerEighth(stepsLength / Math.max(1, Number(beatsCount) || 1));
}

/**
 * Détermine la figure de silence de mesure complète pour une métrique binaire ou composée.
 */
export function resolveWholeMeasureRestFigure(beatsCount, beatType = 4) {
  const { divisions12, divisions144 } = getVocalMeasureCapacity(beatsCount, beatType);
  if (Number(beatType) === 8) {
    if (divisions144 === 864) return { figureType: 'whole', dotted: true, divisions12, divisions144 };
    if (divisions144 === 648) return { figureType: 'whole', dotted: false, divisions12, divisions144 };
    if (divisions144 === 432) return { figureType: 'half', dotted: true, divisions12, divisions144 };
    const figureType = divisions144 >= 288 ? 'half' : divisions144 >= 144 ? 'quarter' : 'eighth';
    return {
      figureType,
      dotted: divisions144 === 216 || divisions144 === 108,
      divisions12,
      divisions144,
    };
  }
  return {
    figureType: beatsCount >= 4 ? 'whole' : beatsCount >= 2 ? 'half' : 'quarter',
    dotted: beatsCount === 3,
    divisions12,
    divisions144,
  };
}

/**
 * Découpe un intervalle `[startDiv144, startDiv144 + lenDiv144)` en figures composées valides
 * sans jamais masquer les frontières de noires pointées (`216` div).
 */
export function splitCompoundSpan144(startDiv144, lenDiv144, isRest) {
  const parts = [];
  let cur = startDiv144;
  let rem = lenDiv144;
  while (rem > 0) {
    const pulseRem = 216 - (cur % 216);
    const match =
      COMPOUND_TABLE_144.find((cand) => {
        if (cand.div144 > rem) return false;
        if (cur % 216 !== 0 && cand.div144 > pulseRem) return false;
        return cand.validStart(cur, isRest);
      }) || COMPOUND_TABLE_144[COMPOUND_TABLE_144.length - 1];
    parts.push({
      startDiv144: cur,
      div144: match.div144,
      div12: match.div144 / 12,
      type: match.type,
      dotted: match.dotted,
      pulseIndex: Math.floor(cur / 216),
    });
    cur += match.div144;
    rem -= match.div144;
  }
  return parts;
}
