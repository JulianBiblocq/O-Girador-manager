/**
 * Calcul de la grille horizontale commune `tickToX` (base `144` ticks/noire)
 * sur l'union des positions rythmiques de toutes les portées (chant + percussions),
 * avec solveur anti-collision des syllabes et tirets choraux.
 * Module pur (0 dépendance React/DOM).
 */
import {
  DEFAULT_LYRIC_FONT_SIZE,
  MIN_HYPHEN_GAP,
  MIN_WORD_GAP,
  estimateLyricTextWidth,
} from '../vocal-score/twoStaffHyphenRenderer.js';

function collectLyricConstraintsForVocalPart(figures, slotByTick, fontSize, constraints, leftHalf, rightHalf) {
  const placed = [];
  let cur144 = 0;
  for (const fig of figures) {
    const slotIdx = slotByTick.get(Math.round(cur144));
    cur144 += fig.durationDiv ?? (fig.divisions12 || 0) * 12;
    if (slotIdx === undefined || !fig.lyricText) continue;
    placed.push({ slotIdx, w: estimateLyricTextWidth(fig.lyricText, fontSize), syllabic: fig.syllabic || 'single' });
  }
  for (let i = 0; i < placed.length; i++) {
    const a = placed[i];
    leftHalf[a.slotIdx] = Math.max(leftHalf[a.slotIdx], a.w / 2);
    const eolHyphen = i === placed.length - 1 && (a.syllabic === 'begin' || a.syllabic === 'middle');
    rightHalf[a.slotIdx] = Math.max(rightHalf[a.slotIdx], a.w / 2 + (eolHyphen ? 11 : 2));
    if (i + 1 < placed.length) {
      const b = placed[i + 1];
      const gap = a.syllabic === 'begin' || a.syllabic === 'middle' ? MIN_HYPHEN_GAP : MIN_WORD_GAP;
      constraints.push([a.slotIdx, b.slotIdx, a.w / 2 + gap + b.w / 2]);
    }
  }
}

function collectUnifiedMeasureTicks(parts, gIdx) {
  const tickSet = new Set();
  for (const part of parts) {
    if (part.kind === 'vocal') {
      let cur144 = 0;
      for (const fig of part.measures[gIdx]?.figures || []) {
        if (!fig.isWholeMeasureRest) tickSet.add(Math.round(cur144));
        cur144 += fig.durationDiv ?? (fig.divisions12 || 0) * 12;
      }
    } else {
      const pm = part.measures[gIdx];
      if (pm?.measureRepeat) continue;
      for (const n of pm?.notes || []) {
        if (!n.isFullMeasureRest) tickSet.add(Math.round(n.startDiv || 0));
      }
    }
  }
  return Array.from(tickSet).sort((a, b) => a - b);
}

/**
 * Calcule la table `tickToX` commune à TOUTES les portées sur une mesure donnée.
 */
export function computeUnifiedMeasureTickXMap(scoreIR, gIdx, mx, mw, tsOff = 0) {
  const meta = scoreIR.measureMetas[gIdx] || {};
  const totalDiv = Math.max(12, meta.measureDivisions || 576);
  const parts = scoreIR.parts || [];
  const slots = collectUnifiedMeasureTicks(parts, gIdx);
  if (slots.length === 0) return { xByTick144: new Map(), lyricFontSize: DEFAULT_LYRIC_FONT_SIZE };

  const vocalParts = parts.filter((p) => p.kind === 'vocal');
  const x0 = mx + tsOff;
  const effW = Math.max(30, mw - tsOff);
  const slotByTick = new Map(slots.map((t, idx) => [t, idx]));
  const fonts = vocalParts.length > 0 ? [DEFAULT_LYRIC_FONT_SIZE, 7.8, 7.2, 6.6] : [DEFAULT_LYRIC_FONT_SIZE];
  let chosen = null;
  let chosenFont = fonts[0];

  for (const fs of fonts) {
    const leftHalf = Array(slots.length).fill(6);
    const rightHalf = Array(slots.length).fill(6);
    const constraints = [];
    for (let i = 0; i + 1 < slots.length; i++) constraints.push([i, i + 1, 10.5]);
    for (const vp of vocalParts) {
      collectLyricConstraintsForVocalPart(vp.measures[gIdx]?.figures || [], slotByTick, fs, constraints, leftHalf, rightHalf);
    }
    const minX = leftHalf.map((lh) => x0 + 5 + lh);
    const maxX = rightHalf.map((rh) => x0 + effW - 5 - rh);
    const padL = Math.max(12, minX[0] - x0);
    const padR = Math.max(12, x0 + effW - maxX[slots.length - 1]);
    const usableW = Math.max(20, effW - padL - padR);
    const xs = slots.map((t, idx) => Math.max(minX[idx], x0 + padL + (t / totalDiv) * usableW));

    constraints.sort((a, b) => a[1] - b[1]);
    for (const [a, b, d] of constraints) {
      if (xs[b] < xs[a] + d) xs[b] = xs[a] + d;
    }
    if (xs.some((x, idx) => x > maxX[idx])) {
      for (let i = slots.length - 1; i >= 0; i--) xs[i] = Math.min(xs[i], maxX[i]);
      for (const [a, b, d] of [...constraints].sort((u, v) => v[0] - u[0])) {
        if (xs[a] > xs[b] - d) xs[a] = xs[b] - d;
      }
    }
    const fits = xs[0] >= minX[0] - 0.5;
    if (xs[0] < minX[0]) xs[0] = minX[0];
    chosen = xs;
    chosenFont = fs;
    if (fits) break;
  }

  return { xByTick144: new Map(slots.map((t, idx) => [t, chosen[idx]])), lyricFontSize: chosenFont };
}
