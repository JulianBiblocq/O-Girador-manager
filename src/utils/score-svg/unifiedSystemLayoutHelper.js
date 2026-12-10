/**
 * Moteur pur de mise en page verticale, découpe en systèmes, pondération des largeurs
 * et pagination A4 Portrait pour le conducteur multi-portées (Chant + Percussions / Percussions seules).
 * Module pur (0 dépendance React/DOM).
 */
import {
  MIN_HYPHEN_GAP,
  estimateLyricTextWidth,
} from '../vocal-score/twoStaffHyphenRenderer.js';
import { VOCAL_STAVES_OFFSET } from './unifiedVocalSystemHelper.js';
import { computeUnifiedMeasureTickXMap } from './unifiedTickXAligner.js';

export const PAGE_W = 794;
export const PAGE_H = 1123;
export const LEFT_M = 74;
export const RIGHT_M = 768;
export const LS = 6.5;

export { computeUnifiedMeasureTickXMap };

/**
 * Calcule les offsets verticaux de chaque portée dans un système ainsi que sa hauteur totale.
 */
export function computeSystemVerticalLayout(parts = []) {
  const vocalParts = parts.filter((p) => p.kind === 'vocal');
  const percParts = parts.filter((p) => p.kind === 'percussion');
  const hasVocal = vocalParts.length > 0;
  let y = 36;
  const vocalTopY = hasVocal ? y : null;
  if (hasVocal) {
    y += (vocalParts.length > 1 ? VOCAL_STAVES_OFFSET : 0) + 4 * LS + 34;
  }

  const percLayouts = [];
  for (const pp of percParts) {
    if (percLayouts.length === 0 && hasVocal) y += 16;
    const is5 = pp.staffLines === 5;
    const topY = y + (is5 ? 10 : 22);
    const bottomY = is5 ? topY + 4 * LS : topY;
    percLayouts.push({ part: pp, topY, bottomY, centerY: is5 ? topY + 2 * LS : topY });
    y = bottomY + 36;
  }

  return {
    topHeadroom: 36,
    vocalTopY,
    percLayouts,
    systemHeight: y + 12,
  };
}

function hasTwoBarPairAt(parts, gIdx) {
  return parts.some(
    (p) =>
      p.kind === 'percussion' &&
      p.measures[gIdx]?.measureRepeat?.slashes === 2 &&
      p.measures[gIdx]?.measureRepeat?.partIndex === 0
  );
}

/**
 * Regroupe les mesures en systèmes (`2` avec chant ou mesure dense, `3–4` en percussions légères)
 * tout en évitant autant que possible de couper une paire `//` en fin de ligne.
 */
export function groupMeasuresIntoSystems(scoreIR, options = {}) {
  const metas = scoreIR.measureMetas || [];
  const parts = scoreIR.parts || [];
  const total = metas.length;
  if (total === 0) return [];

  let perSys = options.measuresPerSystem;
  if (!perSys) {
    if (scoreIR.hasVocal) {
      perSys = 2;
    } else {
      const maxNotes = Math.max(
        0,
        ...parts.flatMap((p) => (p.measures || []).map((m) => (m.measureRepeat ? 1 : (m.notes?.length || 0))))
      );
      perSys = maxNotes > 12 ? 2 : (scoreIR.repeatMode === 'condensed' ? 4 : 3);
    }
  }

  const systems = [];
  let cursor = 0;
  while (cursor < total) {
    let end = Math.min(total, cursor + perSys);
    if (!options.allowRepeatSplit && end < total && end - cursor > 1 && hasTwoBarPairAt(parts, end - 1)) {
      end -= 1;
    }
    const group = [];
    for (let i = cursor; i < end; i++) group.push(i);
    systems.push(group);
    cursor = end;
  }
  return systems;
}

/**
 * Pondère les largeurs horizontales des mesures d'un système selon leur densité combinée.
 */
export function computeUnifiedSystemWidths(scoreIR, sysGlobalIndices = [], availW = 650) {
  if (sysGlobalIndices.length <= 1) return [availW];
  const parts = scoreIR.parts || [];
  const demands = sysGlobalIndices.map((gIdx) => {
    const meta = scoreIR.measureMetas[gIdx] || {};
    let d = Math.max(1, meta.beats || 4) * 24;
    for (const part of parts) {
      if (part.kind === 'vocal') {
        const figs = part.measures[gIdx]?.figures || [];
        let lyrW = 24;
        for (const f of figs) {
          if (f.lyricText) lyrW += estimateLyricTextWidth(f.lyricText) + MIN_HYPHEN_GAP;
        }
        d = Math.max(d, lyrW + figs.length * 10);
      } else {
        const pm = part.measures[gIdx];
        const count = pm?.measureRepeat ? 2 : (pm?.notes?.length || 1);
        d = Math.max(d, 44 + count * 13);
      }
    }
    return meta.isPickup ? Math.max(70, d * 0.8) : d;
  });

  if (sysGlobalIndices.length === 2) {
    const sum = demands[0] + demands[1] || 1;
    const share0 = Math.max(0.36, Math.min(0.64, demands[0] / sum));
    return [share0 * availW, (1 - share0) * availW];
  }
  const total = demands.reduce((a, b) => a + b, 0) || 1;
  return demands.map((d) => (d / total) * availW);
}

/**
 * Répartit les systèmes entiers sur des pages A4 Portrait sans jamais couper un système.
 */
export function paginateSystemsA4(systems, systemHeight, { page1StartY, otherPageStartY, pageBottomY }) {
  const pages = [];
  let curPage = [];
  let curY = page1StartY;
  let isPage1 = true;

  for (const sys of systems) {
    if (curPage.length > 0 && curY + systemHeight > pageBottomY) {
      pages.push({ isPage1, systems: curPage });
      curPage = [];
      isPage1 = false;
      curY = otherPageStartY;
    } else if (curPage.length === 0 && isPage1 && curY + systemHeight > pageBottomY) {
      pages.push({ isPage1: true, systems: [] });
      isPage1 = false;
      curY = otherPageStartY;
    }
    curPage.push({ sys, originY: curY });
    curY += systemHeight;
  }
  if (curPage.length > 0 || pages.length === 0) {
    pages.push({ isPage1, systems: curPage });
  }
  return pages;
}
