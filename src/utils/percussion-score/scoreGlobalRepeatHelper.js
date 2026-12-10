/**
 * Factorisation globale par barres de reprise (`𝄆 ... 𝄇 ×N`) et Voltas (`1., 2.`)
 * exploitant `loopRegion` finie ou la détection de blocs multi-pupitres contigus.
 */
import { fingerprintGlobalMeasure } from './scoreRepeatFingerprintHelper.js';

function blocksEqual(fps, a, b, len) {
  for (let k = 0; k < len; k++) {
    if (fps[a + k] !== fps[b + k]) return false;
  }
  return true;
}

function sameMetricAndBpm(metas, start, end) {
  const baseSig = metas[start]?.timeSig;
  const baseBpm = metas[start]?.bpm;
  for (let i = start + 1; i <= end; i++) {
    if (metas[i]?.timeSig !== baseSig || metas[i]?.bpm !== baseBpm) return false;
  }
  return true;
}

/**
 * Factorise les répétitions globales multi-pupitres (`𝄆 ... 𝄇 ×N` et Voltas `1., 2.`)
 * sans jamais replier l'anacrouse M0 ni franchir de changement de signature ou de BPM.
 */
export function applyGlobalRepeatFactorization(scoreIR) {
  const metas = scoreIR.measureMetas || [];
  const parts = scoreIR.parts || [];
  const total = metas.length;
  if (total === 0) return { measureMetas: [], keptIndices: [] };

  const loop = scoreIR.loopRegion;
  const finiteLoopCount = Number(loop?.repeatCount || loop?.times || 0);
  if (
    loop?.isLoopRegionActive &&
    finiteLoopCount > 1 &&
    loop.loopStartMeasure != null &&
    loop.loopEndMeasure != null
  ) {
    const startIdx = metas.findIndex((m) => !m.isPickup && m.measureNumber - 1 === Number(loop.loopStartMeasure));
    const endIdx = metas.findIndex((m) => !m.isPickup && m.measureNumber - 1 === Number(loop.loopEndMeasure));
    if (startIdx >= 0 && endIdx >= startIdx) {
      const cloned = metas.map((m) => ({ ...m }));
      cloned[startIdx].repeatStart = true;
      cloned[endIdx].repeatEnd = { times: finiteLoopCount };
      return { measureMetas: cloned, keptIndices: metas.map((_, idx) => idx) };
    }
  }

  const fps = metas.map((m, idx) => fingerprintGlobalMeasure(parts, m, idx));
  const newMetas = [];
  const keptIndices = [];
  let i = 0;

  while (i < total) {
    if (metas[i].isPickup) {
      newMetas.push({ ...metas[i] });
      keptIndices.push(i);
      i++;
      continue;
    }

    let matched = false;
    const maxLen = Math.floor((total - i) / 2);
    for (let len = Math.min(maxLen, 8); len >= 2; len--) {
      if (!sameMetricAndBpm(metas, i, i + len * 2 - 1)) continue;

      if (len >= 4 && blocksEqual(fps, i, i + len, len)) {
        let count = 2;
        while (
          i + (count + 1) * len <= total &&
          sameMetricAndBpm(metas, i, i + (count + 1) * len - 1) &&
          blocksEqual(fps, i, i + count * len, len)
        ) {
          count++;
        }
        for (let k = 0; k < len; k++) {
          const item = { ...metas[i + k] };
          if (k === 0) item.repeatStart = true;
          if (k === len - 1) item.repeatEnd = { times: count };
          newMetas.push(item);
          keptIndices.push(i + k);
        }
        i += count * len;
        matched = true;
        break;
      }

      const allowVolta = len >= 3 || (len === 2 && i === 0 && total === 4);
      if (
        allowVolta &&
        blocksEqual(fps, i, i + len, len - 1) &&
        fps[i + len - 1] !== fps[i + len * 2 - 1] &&
        fps[i] !== fps[i + len - 1]
      ) {
        for (let k = 0; k < len; k++) {
          const item = { ...metas[i + k] };
          if (k === 0) item.repeatStart = true;
          if (k === len - 1) {
            item.ending = { number: '1', type: 'start_stop' };
            item.repeatEnd = { times: 2 };
          }
          newMetas.push(item);
          keptIndices.push(i + k);
        }
        newMetas.push({ ...metas[i + len * 2 - 1], ending: { number: '2', type: 'start_discontinue' } });
        keptIndices.push(i + len * 2 - 1);
        i += len * 2;
        matched = true;
        break;
      }
    }

    if (!matched) {
      newMetas.push({ ...metas[i] });
      keptIndices.push(i);
      i++;
    }
  }

  return { measureMetas: newMetas, keptIndices };
}
