/**
 * rhythmQuantizerToFigures.js
 * Conversion pure des pas 16e, triolets (`3` par temps) et mesures composées (`6/8`, `9/8`, `12/8`)
 * en figures solfégiques propres : soupirs sur `0`, ligatures, ties (`───`) et slurs de mélisme (`_`).
 */
import { spellMidiPitch } from './scoreTheoryHelper.js';
import { resolveWholeMeasureRestFigure } from './compoundMeterVocalHelper.js';
import {
  isSoundingVocalStep,
  createVocalLyricAttacher,
  quantizeCompoundMeasureSteps,
} from './compoundVocalQuantizer.js';
import { splitBinaryVocalSpan, pushBinaryTripletBeatFigures } from './vocalBinarySpanHelper.js';

export function quantizeMeasureStepsToFigures(
  steps = [],
  beatsCount = 4,
  fifths = 0,
  clef = 'treble',
  isRhythmOnly = false,
  options = {}
) {
  if (Number(options?.beatType) === 8) {
    return quantizeCompoundMeasureSteps(steps, beatsCount, fifths, clef, isRhythmOnly, options);
  }

  const totalSteps = Math.max(4, beatsCount * 4);
  const norm = Array.from(
    { length: totalSteps },
    (_, i) => steps[i] || { stepIndex: i, active: false, midiNumber: 0 }
  );
  if (!norm.some(isSoundingVocalStep)) {
    const restMeta = resolveWholeMeasureRestFigure(beatsCount, 4);
    return [
      {
        isRest: true,
        isWholeMeasureRest: true,
        ...restMeta,
        beatIndex: 0,
        beamGroupId: null,
        tieStart: false,
        tieStop: false,
        slurStart: false,
        slurStop: false,
      },
    ];
  }

  const figures = [];
  const attachLyric = createVocalLyricAttacher(figures);
  let stepCursor = 0;

  while (stepCursor < totalSteps) {
    const beatIdx = Math.floor(stepCursor / 4);
    const beatSlice = norm.slice(beatIdx * 4, beatIdx * 4 + 4);
    const isTripletBeat =
      stepCursor % 4 === 0 &&
      beatSlice.some(
        (s) => s.tripletSlot === 1 || s.tripletSlot === 2 || s.tripletSlot === 3 || s.tripletSlot === 'unused'
      );
    if (isTripletBeat) {
      pushBinaryTripletBeatFigures({ beatSlice, beatIdx, fifths, clef, isRhythmOnly, figures, attachLyric });
      stepCursor += 4;
      continue;
    }

    const head = norm[stepCursor];
    let span = 1;
    if (!isSoundingVocalStep(head)) {
      while (stepCursor + span < totalSteps) {
        const nx = norm[stepCursor + span];
        if ((stepCursor + span) % 4 === 0 && norm.slice(stepCursor + span, stepCursor + span + 4).some((s) => s.tripletSlot !== undefined)) break;
        if (isSoundingVocalStep(nx)) break;
        span++;
      }
      for (const p of splitBinaryVocalSpan(stepCursor, span, true)) {
        figures.push({
          isRest: true,
          figureType: p.type,
          dotted: p.dotted,
          divisions12: p.div12,
          divisions144: p.div12 * 12,
          beatIndex: Math.floor(p.step / 4),
          beamGroupId: null,
          tieStart: false,
          tieStop: false,
          slurStart: false,
          slurStop: false,
        });
      }
    } else {
      while (stepCursor + span < totalSteps) {
        const nx = norm[stepCursor + span];
        if (!nx.active || !(nx.isTie || nx.note === '───') || nx.tripletSlot !== undefined) break;
        span++;
      }
      const parts = splitBinaryVocalSpan(stepCursor, span, false);
      const sp = spellMidiPitch(head.midiNumber || 60, fifths, clef);
      const incomingTie = Boolean(head.isTie || head.note === '───');
      if (incomingTie && figures.length > 0 && !figures[figures.length - 1].isRest) {
        figures[figures.length - 1].tieStart = true;
      }
      parts.forEach((p, pIdx) => {
        const bId = Math.floor(p.step / 4);
        const fig = {
          isRest: false,
          figureType: p.type,
          dotted: p.dotted,
          divisions12: p.div12,
          divisions144: p.div12 * 12,
          beatIndex: bId,
          beamGroupId: p.type === 'eighth' || p.type === '16th' ? bId : null,
          tieStart: pIdx < parts.length - 1,
          tieStop: pIdx > 0 || incomingTie,
          slurStart: false,
          slurStop: false,
          pitch: sp,
          isRhythmOnly,
        };
        if (pIdx === 0 && !incomingTie) attachLyric(fig, head);
        figures.push(fig);
      });
    }
    stepCursor += span;
  }

  return figures;
}
