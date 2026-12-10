/**
 * Découpage binaire (`2/4`, `3/4`, `4/4`) et quantification d'un temps en triolet (`tripletSlot`)
 * pour le quantificateur vocal `rhythmQuantizerToFigures.js`.
 */
import { spellMidiPitch } from './scoreTheoryHelper.js';
import { isSoundingVocalStep } from './compoundVocalQuantizer.js';

const BINARY_TABLE = [
  { steps: 16, type: 'whole', dotted: false, div12: 48, validStart: (s) => s === 0 },
  { steps: 12, type: 'half', dotted: true, div12: 36, validStart: (s) => s === 0 || s === 4 },
  { steps: 8, type: 'half', dotted: false, div12: 24, validStart: (s) => s % 8 === 0 || s === 4 },
  { steps: 6, type: 'quarter', dotted: true, div12: 18, validStart: (s) => s % 4 === 0 || s % 4 === 2 },
  { steps: 4, type: 'quarter', dotted: false, div12: 12, validStart: (s) => s % 4 === 0 },
  { steps: 3, type: 'eighth', dotted: true, div12: 9, validStart: (s) => s % 4 === 0 || s % 4 === 1 },
  { steps: 2, type: 'eighth', dotted: false, div12: 6, validStart: (s) => s % 2 === 0 },
  { steps: 1, type: '16th', dotted: false, div12: 3, validStart: () => true },
];

/**
 * Découpe un intervalle binaire (en 16es) en figures solfégiques propres respectant les temps.
 */
export function splitBinaryVocalSpan(startStep, lenSteps, isRest) {
  const parts = [];
  let cur = startStep;
  let rem = lenSteps;
  while (rem > 0) {
    const beatRem = 4 - (cur % 4);
    const match =
      BINARY_TABLE.find((cand) => {
        if (cand.steps > rem) return false;
        if (isRest && cand.steps < 8 && cand.steps > beatRem) return false;
        if (!isRest && cur % 4 !== 0 && cand.steps > beatRem) return false;
        return cand.validStart(cur);
      }) || BINARY_TABLE[BINARY_TABLE.length - 1];
    parts.push({ step: cur, len: match.steps, type: match.type, dotted: match.dotted, div12: match.div12 });
    cur += match.steps;
    rem -= match.steps;
  }
  return parts;
}

/**
 * Émet les 3 croches d'un temps vocal en triolet (`actual: 3, normal: 2`, `div12: 4`, `div144: 48`).
 */
export function pushBinaryTripletBeatFigures({ beatSlice, beatIdx, fifths, clef, isRhythmOnly, figures, attachLyric }) {
  [1, 2, 3]
    .map((sn, idx) => beatSlice.find((s) => s.tripletSlot === sn) || beatSlice[idx])
    .forEach((st, tIdx) => {
      const act = isSoundingVocalStep(st);
      const isTieCont = Boolean(act && (st.isTie || st.note === '───'));
      if (isTieCont && figures.length > 0 && !figures[figures.length - 1].isRest) {
        figures[figures.length - 1].tieStart = true;
      }
      const fig = {
        isRest: !act,
        figureType: 'eighth',
        dotted: false,
        divisions12: 4,
        divisions144: 48,
        beatIndex: beatIdx,
        beamGroupId: act ? beatIdx * 10 + 1 : null,
        tuplet: { actual: 3, normal: 2, start: tIdx === 0, stop: tIdx === 2 },
        tieStart: false,
        tieStop: isTieCont,
        slurStart: false,
        slurStop: false,
        pitch: act ? spellMidiPitch(st.midiNumber || 60, fifths, clef) : undefined,
        isRhythmOnly,
      };
      if (act && !isTieCont) attachLyric(fig, st);
      figures.push(fig);
    });
}
