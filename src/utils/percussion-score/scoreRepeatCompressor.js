/**
 * Compresseur solfégique pur (`repeatMode: 'condensed' | 'unfolded'`) :
 * délègue la factorisation globale (`𝄆 ... 𝄇 ×N`, Voltas `1., 2.`) puis annote par piste
 * percussive les symboles `//` (2 mesures prioritaires) et `%` (1 mesure avec compteur séquentiel).
 */
import {
  fingerprintPartMeasure,
  splitIntoRepeatSegments,
} from './scoreRepeatFingerprintHelper.js';
import { applyGlobalRepeatFactorization } from './scoreGlobalRepeatHelper.js';

function annotatePercussionMeasureRepeats(part, measureMetas) {
  const measures = part.measures.map((m) => ({
    ...m,
    measureRepeat: null,
    measureRepeatControl: null,
  }));
  const fps = measures.map((m) => fingerprintPartMeasure(part, m));
  const segments = splitIntoRepeatSegments(measureMetas);

  for (const [segStart, segEnd] of segments) {
    let m = segStart;
    let oneBarRun = 1;
    let twoBarRun = 1;

    while (m <= segEnd) {
      const canTwoBar =
        m >= segStart + 2 &&
        m + 1 <= segEnd &&
        fps[m] === fps[m - 2] &&
        fps[m + 1] === fps[m - 1] &&
        !(fps[m] === 'REST' && fps[m + 1] === 'REST') &&
        fps[m] !== fps[m - 1];

      if (canTwoBar) {
        twoBarRun = measures[m - 2]?.measureRepeat?.slashes === 2 ? twoBarRun + 1 : 2;
        oneBarRun = 1;
        measures[m].measureRepeat = { slashes: 2, span: 2, partIndex: 0, repeatIndex: twoBarRun };
        measures[m + 1].measureRepeat = { slashes: 2, span: 2, partIndex: 1, repeatIndex: twoBarRun };
        m += 2;
        continue;
      }

      const canOneBar = m >= segStart + 1 && fps[m] !== 'REST' && fps[m] === fps[m - 1];
      if (canOneBar) {
        oneBarRun = measures[m - 1]?.measureRepeat?.slashes === 1 ? oneBarRun + 1 : 2;
        twoBarRun = 1;
        measures[m].measureRepeat = { slashes: 1, span: 1, partIndex: 0, repeatIndex: oneBarRun };
        m += 1;
        continue;
      }

      oneBarRun = 1;
      twoBarRun = 1;
      m += 1;
    }
  }

  let activeSlashes = 0;
  for (let i = 0; i < measures.length; i++) {
    const curSlashes = measures[i].measureRepeat?.slashes || 0;
    if (curSlashes > 0 && activeSlashes === 0) {
      measures[i].measureRepeatControl = 'start';
      activeSlashes = curSlashes;
    } else if (curSlashes === 0 && activeSlashes > 0) {
      measures[i].measureRepeatControl = 'stop';
      activeSlashes = 0;
    } else if (curSlashes > 0 && activeSlashes > 0 && curSlashes !== activeSlashes) {
      measures[i].measureRepeatControl = 'stop_and_start';
      activeSlashes = curSlashes;
    }
  }

  return { ...part, measures };
}

/**
 * Applique la compression solfégique (`repeatMode: 'condensed' | 'unfolded'`) sur un `ScoreDocumentIR`.
 */
export function compressScoreRepeats(scoreIR, { repeatMode = 'condensed' } = {}) {
  if (!scoreIR || repeatMode === 'unfolded') {
    return {
      ...scoreIR,
      repeatMode: 'unfolded',
      parts: (scoreIR?.parts || []).map((p) => ({
        ...p,
        measures: (p.measures || []).map((m) => ({
          ...m,
          measureRepeat: null,
          measureRepeatControl: null,
        })),
      })),
    };
  }

  const { measureMetas, keptIndices } = applyGlobalRepeatFactorization(scoreIR);
  const parts = (scoreIR.parts || []).map((part) => {
    const sliced = { ...part, measures: keptIndices.map((idx) => ({ ...part.measures[idx] })) };
    return part.kind === 'percussion' ? annotatePercussionMeasureRepeats(sliced, measureMetas) : sliced;
  });

  return {
    ...scoreIR,
    repeatMode: 'condensed',
    measureMetas,
    parts,
  };
}
