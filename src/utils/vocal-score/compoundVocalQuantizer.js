/**
 * Quantificateur vocal dédié aux mesures composées (`6/8`, `9/8`, `12/8`)
 * et fabrique partagée d'attachement des paroles, syllabes et liaisons de mélisme.
 */
import { spellMidiPitch } from './scoreTheoryHelper.js';
import {
  inferStepsPerEighthFromArray,
  resolveWholeMeasureRestFigure,
  splitCompoundSpan144,
} from './compoundMeterVocalHelper.js';

/**
 * Teste si un pas vocal porte une attaque ou une tenue sonore (hors silence `0` / `𝄽`).
 */
export function isSoundingVocalStep(step) {
  return Boolean(
    step &&
      step.tripletSlot !== 'unused' &&
      step.active &&
      step.syllable !== '0' &&
      step.syllable !== '𝄽'
  );
}

/**
 * Construit un attacheur de paroles et de slurs de mélisme (`_`) avec suivi d'état intra-mot.
 */
export function createVocalLyricAttacher(figures) {
  let wordOpen = false;
  return (fig, stepObj) => {
    const rawSyl = stepObj?.syllable || '';
    const trimmed = String(rawSyl).trim().replace(/───/g, '');
    if (Boolean(stepObj?.isMelisma) || trimmed === '_') {
      for (let p = figures.length - 1; p >= 0; p--) {
        if (!figures[p].isRest) {
          figures[p].slurStart = true;
          fig.slurStop = true;
          break;
        }
      }
      for (let p = figures.length - 1; p >= 0; p--) {
        if (figures[p].lyricText) {
          figures[p].hasMelismaExtend = true;
          break;
        }
      }
      fig.isMelisma = true;
      return;
    }
    if (!trimmed || trimmed === '0' || trimmed === '𝄽') return;
    const endsWithHyphen = trimmed.endsWith('-') && trimmed.length > 1;
    const cleanText = (endsWithHyphen ? trimmed.slice(0, -1) : trimmed).replace(/^-+/, '').trim();
    if (!cleanText) return;
    const resolvedSyllabic =
      stepObj?.syllabic ||
      (wordOpen
        ? (endsWithHyphen ? 'middle' : 'end')
        : (endsWithHyphen ? 'begin' : 'single'));
    wordOpen = resolvedSyllabic === 'begin' || resolvedSyllabic === 'middle';
    fig.syllabic = resolvedSyllabic;
    fig.lyricText = cleanText;
    fig.displayLyric = cleanText;
    if (stepObj?.hasMelismaExtend) fig.hasMelismaExtend = true;
  };
}

/**
 * Quantifie une mesure vocale composée (`6/8`, `9/8`, `12/8`) en figures exactes
 * dont la somme vaut `beatsCount * 6` en base 12 (`beatsCount * 72` en base 144).
 */
export function quantizeCompoundMeasureSteps(
  steps = [],
  beatsCount = 6,
  fifths = 0,
  clef = 'treble',
  isRhythmOnly = false,
  options = {}
) {
  const stepsPerEighth = options.stepsPerUnit || inferStepsPerEighthFromArray(steps.length, beatsCount);
  const totalSteps = Math.max(1, beatsCount * stepsPerEighth);
  const stepDiv144 = Math.round(72 / stepsPerEighth);
  const norm = Array.from(
    { length: totalSteps },
    (_, i) => steps[i] || { stepIndex: i, active: false, midiNumber: 0 }
  );

  if (!norm.some(isSoundingVocalStep)) {
    const restMeta = resolveWholeMeasureRestFigure(beatsCount, 8);
    return [
      {
        isRest: true,
        isWholeMeasureRest: !options.isPickup,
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
  let cursor = 0;

  while (cursor < totalSteps) {
    const head = norm[cursor];
    let span = 1;
    if (!isSoundingVocalStep(head)) {
      while (cursor + span < totalSteps && !isSoundingVocalStep(norm[cursor + span])) span++;
      for (const p of splitCompoundSpan144(cursor * stepDiv144, span * stepDiv144, true)) {
        figures.push({
          isRest: true,
          figureType: p.type,
          dotted: p.dotted,
          divisions12: p.div12,
          divisions144: p.div144,
          beatIndex: p.pulseIndex,
          beamGroupId: null,
          tieStart: false,
          tieStop: false,
          slurStart: false,
          slurStop: false,
        });
      }
    } else {
      while (cursor + span < totalSteps) {
        const nx = norm[cursor + span];
        if (!nx.active || !(nx.isTie || nx.note === '───')) break;
        span++;
      }
      const parts = splitCompoundSpan144(cursor * stepDiv144, span * stepDiv144, false);
      const sp = spellMidiPitch(head.midiNumber || 60, fifths, clef);
      const incomingTie = Boolean(head.isTie || head.note === '───');
      if (incomingTie && figures.length > 0 && !figures[figures.length - 1].isRest) {
        figures[figures.length - 1].tieStart = true;
      }
      parts.forEach((p, pIdx) => {
        const beamable = p.type === 'eighth' || p.type === '16th' || p.type === '32nd';
        const fig = {
          isRest: false,
          figureType: p.type,
          dotted: p.dotted,
          divisions12: p.div12,
          divisions144: p.div144,
          beatIndex: p.pulseIndex,
          beamGroupId: beamable ? p.pulseIndex : null,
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
    cursor += span;
  }

  return figures;
}
