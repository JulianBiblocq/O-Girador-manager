/**
 * twoStaffLayoutHelper.js
 * Moteur pur de mise en page A4 Portrait à 2 mesures par système (`MEASURES_PER_SYSTEM = 2`),
 * pondération des largeurs `[36 %..64 %]` et espacement anti-collision des syllabes/mots.
 */
import {
  DEFAULT_LYRIC_FONT_SIZE,
  MIN_HYPHEN_GAP,
  MIN_WORD_GAP,
  estimateLyricTextWidth,
  renderSystemChoralHyphensSvg,
} from './twoStaffHyphenRenderer.js';

export const MEASURES_PER_SYSTEM = 2;
export {
  DEFAULT_LYRIC_FONT_SIZE,
  MIN_HYPHEN_GAP,
  MIN_WORD_GAP,
  estimateLyricTextWidth,
  renderSystemChoralHyphensSvg,
};

function computeStaffDensity(figs = [], beatsCount = 4) {
  let attacks = 0;
  let lyricSpan = 0;
  for (const fig of figs) {
    if (!fig.isRest && !fig.tieStop) attacks++;
    if (fig.lyricText) {
      const w = estimateLyricTextWidth(fig.lyricText);
      const gap = fig.syllabic === 'begin' || fig.syllabic === 'middle' ? MIN_HYPHEN_GAP : MIN_WORD_GAP;
      lyricSpan += w + gap;
    }
  }
  const rhythmDemand = Math.max(1, beatsCount) * 28 + attacks * 18;
  return Math.max(rhythmDemand, lyricSpan + 28);
}

/**
 * Répartit la largeur utile d'un système entre ses mesures selon leur densité réelle.
 * Pour 2 mesures par ligne, chaque mesure est strictement bornée dans `[36 %, 64 %]`.
 */
export function computeSystemMeasureWidths(sysEntries = [], availW = 680) {
  if (sysEntries.length <= 1) return [availW];
  const demands = sysEntries.map(({ meas, puxFigs, corFigs }) => {
    const base = Math.max(
      computeStaffDensity(puxFigs, meas.beatsCount),
      computeStaffDensity(corFigs, meas.beatsCount)
    );
    return meas.isPickup ? Math.max(70, base * 0.85) : base;
  });
  if (sysEntries.length === 2) {
    const sum = demands[0] + demands[1] || 1;
    const share0 = Math.max(0.36, Math.min(0.64, demands[0] / sum));
    return [share0 * availW, (1 - share0) * availW];
  }
  const total = demands.reduce((a, b) => a + b, 0) || 1;
  return demands.map((d) => (d / total) * availW);
}

function collectStaffLyricConstraints(figs, slotIndexByDiv, fontSize, constraints, leftHalf, rightHalf) {
  const placed = [];
  let curDiv = 0;
  for (const fig of figs) {
    const slotIdx = slotIndexByDiv.get(curDiv);
    curDiv += fig.divisions12;
    if (slotIdx === undefined || !fig.lyricText) continue;
    placed.push({ slotIdx, w: estimateLyricTextWidth(fig.lyricText, fontSize), syllabic: fig.syllabic || 'single' });
  }
  for (let i = 0; i < placed.length; i++) {
    const a = placed[i];
    const half = a.w / 2;
    leftHalf[a.slotIdx] = Math.max(leftHalf[a.slotIdx], half);
    const needsRightHyphen = i === placed.length - 1 && (a.syllabic === 'begin' || a.syllabic === 'middle');
    rightHalf[a.slotIdx] = Math.max(rightHalf[a.slotIdx], half + (needsRightHyphen ? 11 : 2));
    if (i + 1 < placed.length) {
      const b = placed[i + 1];
      const gap = a.syllabic === 'begin' || a.syllabic === 'middle' ? MIN_HYPHEN_GAP : MIN_WORD_GAP;
      constraints.push([a.slotIdx, b.slotIdx, half + gap + b.w / 2]);
    }
  }
}

function solveSlotPositionsForFont(slots, puxFigs, corFigs, x0, mw, totalDiv12, fontSize) {
  const n = slots.length;
  const slotIndexByDiv = new Map(slots.map((d, idx) => [d, idx]));
  const leftHalf = Array(n).fill(5);
  const rightHalf = Array(n).fill(6);
  const constraints = [];
  for (let i = 0; i + 1 < n; i++) constraints.push([i, i + 1, 11]);
  collectStaffLyricConstraints(puxFigs, slotIndexByDiv, fontSize, constraints, leftHalf, rightHalf);
  collectStaffLyricConstraints(corFigs, slotIndexByDiv, fontSize, constraints, leftHalf, rightHalf);

  const minX = leftHalf.map((lh) => x0 + 5 + lh);
  const maxX = rightHalf.map((rh) => x0 + mw - 5 - rh);
  const padL = Math.max(12, minX[0] - x0);
  const padR = Math.max(12, x0 + mw - maxX[n - 1]);
  const usableW = Math.max(20, mw - padL - padR);
  const xs = slots.map((d, idx) => Math.max(minX[idx], x0 + padL + (d / Math.max(12, totalDiv12)) * usableW));

  constraints.sort((a, b) => a[1] - b[1]);
  for (const [a, b, dist] of constraints) {
    if (xs[b] < xs[a] + dist) xs[b] = xs[a] + dist;
  }
  if (xs.some((x, idx) => x > maxX[idx])) {
    for (let idx = n - 1; idx >= 0; idx--) xs[idx] = Math.min(xs[idx], maxX[idx]);
    const rev = [...constraints].sort((a, b) => b[0] - a[0]);
    for (const [a, b, dist] of rev) {
      if (xs[a] > xs[b] - dist) xs[a] = xs[b] - dist;
    }
  }
  const fits = xs[0] >= minX[0] - 0.5;
  if (xs[0] < minX[0]) xs[0] = minX[0];
  for (const [a, b, dist] of constraints) {
    if (xs[b] < xs[a] + dist) xs[b] = xs[a] + dist;
  }
  return { fits, xs };
}

/**
 * Calcule des coordonnées X synchronisées (Puxador + Coro) garantissant l'absence de collision
 * entre mots (`MIN_WORD_GAP`) et la place pour les tirets choraux (`MIN_HYPHEN_GAP`).
 */
export function computeMeasureTimeSlotXMap(puxFigs = [], corFigs = [], x0 = 0, mw = 320, totalDiv12 = 48) {
  const divSet = new Set();
  const collectDivs = (figs) => {
    let cur = 0;
    for (const fig of figs) {
      if (!fig.isWholeMeasureRest) divSet.add(cur);
      cur += fig.divisions12;
    }
  };
  collectDivs(puxFigs);
  collectDivs(corFigs);
  const slots = Array.from(divSet).sort((a, b) => a - b);
  if (slots.length === 0) return { xByDiv: new Map(), lyricFontSize: DEFAULT_LYRIC_FONT_SIZE };

  const fontCandidates = [DEFAULT_LYRIC_FONT_SIZE, 7.8, 7.2, 6.6];
  let chosen = null;
  let chosenFont = DEFAULT_LYRIC_FONT_SIZE;
  for (const fs of fontCandidates) {
    const res = solveSlotPositionsForFont(slots, puxFigs, corFigs, x0, mw, totalDiv12, fs);
    chosen = res.xs;
    chosenFont = fs;
    if (res.fits) break;
  }
  return { xByDiv: new Map(slots.map((d, idx) => [d, chosen[idx]])), lyricFontSize: chosenFont };
}
