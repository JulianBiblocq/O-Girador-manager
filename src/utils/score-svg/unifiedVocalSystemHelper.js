/**
 * Pont SVG vectoriel dédié aux 2 portées vocales (`Puxador` + `Coro`) au sein du graveur unifié :
 * réutilise les primitives vocales existantes (`twoStaffSvgPrimitives`, `twoStaffHyphenRenderer`)
 * tout en alignant chaque syllabe/note sur les ticks `tickMaps` partagés avec les percussions.
 * Module pur (0 dépendance React/DOM).
 */
import {
  escXml,
  renderClefKeyTimeSvg,
  renderMeasureFiguresDetailed,
} from '../vocal-score/twoStaffSvgPrimitives.js';
import { renderSystemChoralHyphensSvg } from '../vocal-score/twoStaffHyphenRenderer.js';

export const VOCAL_STAVES_OFFSET = 86;

function drawFiveStaffLines(x0, x1, topY, ls) {
  let out = '';
  for (let l = 0; l < 5; l++) {
    const ly = topY + l * ls;
    out += `<line x1="${x0}" y1="${ly}" x2="${x1}" y2="${ly}" stroke="#000" stroke-width="0.9"/>`;
  }
  return out;
}

/**
 * Calcule la largeur de clé + armure + signature pour l'en-tête des portées vocales.
 */
export function measureVocalHeaderWidth(vocalParts = [], showTimeSig = false, meta = {}) {
  if (!vocalParts.length) return 0;
  let maxW = 0;
  for (const vp of vocalParts) {
    const head = renderClefKeyTimeSvg(0, 0, 6.5, vp.clef || 'treble', vp.keySig?.fifths || 0, showTimeSig, meta.beats || 4, meta.beatType || 4);
    if (head.widthUsed > maxW) maxW = head.widthUsed;
  }
  return maxW;
}

function buildDiv12ToXMap(figures = [], tickMap = null) {
  const xByDiv12 = new Map();
  if (!tickMap?.xByTick144) return xByDiv12;
  let cur12 = 0;
  let cur144 = 0;
  for (const fig of figures) {
    if (!fig.isWholeMeasureRest) {
      const x = tickMap.xByTick144.get(Math.round(cur144));
      if (x !== undefined) xByDiv12.set(cur12, x);
    }
    cur12 += fig.divisions12 || 0;
    cur144 += fig.durationDiv ?? (fig.divisions12 || 0) * 12;
  }
  return xByDiv12;
}

/**
 * Dessine les portées `Puxador` et `Coro` d'un système unifié avec crochet choral et tirets.
 */
export function renderVocalPartsSystemSvg({
  vocalParts = [],
  scoreIR,
  sysGlobalIndices = [],
  widths = [],
  contentX0,
  leftM,
  rightM,
  topY,
  ls = 6.5,
  isVeryFirstSys = false,
  tickMaps = [],
  timeSigOffsets = [],
}) {
  if (vocalParts.length === 0) return { svg: '', bottomY: topY };
  const puxPart = vocalParts[0];
  const corPart = vocalParts[1] || null;
  const puxTopY = topY;
  const corTopY = corPart ? topY + VOCAL_STAVES_OFFSET : topY;
  const bottomY = corTopY + 4 * ls;

  let out = '<g data-vocal-group="true">';
  out += `<path d="M${leftM - 5},${puxTopY - 3} L${leftM - 1},${puxTopY - 3} L${leftM - 5},${puxTopY} L${leftM - 5},${bottomY} L${leftM - 1},${bottomY + 3} L${leftM - 5},${bottomY + 3}" fill="none" stroke="#000" stroke-width="2.4"/>`;
  out += `<text x="${leftM - 10}" y="${(puxTopY + 2.4 * ls).toFixed(2)}" text-anchor="end" font-family="monospace" font-size="9.5" font-weight="900" fill="#000">${escXml(puxPart.abbreviation || 'Pux.')}</text>`;
  out += drawFiveStaffLines(leftM, rightM, puxTopY, ls);

  const firstMeta = scoreIR.measureMetas[sysGlobalIndices[0]] || {};
  out += renderClefKeyTimeSvg(leftM, puxTopY, ls, puxPart.clef || 'treble', puxPart.keySig?.fifths || 0, isVeryFirstSys, firstMeta.beats || 4, firstMeta.beatType || 4).svg;

  if (corPart) {
    out += `<text x="${leftM - 10}" y="${(corTopY + 2.4 * ls).toFixed(2)}" text-anchor="end" font-family="monospace" font-size="9.5" font-weight="900" fill="#000">${escXml(corPart.abbreviation || 'Cor.')}</text>`;
    out += drawFiveStaffLines(leftM, rightM, corTopY, ls);
    out += renderClefKeyTimeSvg(leftM, corTopY, ls, corPart.clef || 'treble', corPart.keySig?.fifths || 0, isVeryFirstSys, firstMeta.beats || 4, firstMeta.beatType || 4).svg;
  }

  const puxPlacedAll = [];
  const corPlacedAll = [];
  let mx = contentX0;
  let sysFontSize = 8.6;

  for (let localIdx = 0; localIdx < sysGlobalIndices.length; localIdx++) {
    const gIdx = sysGlobalIndices[localIdx];
    const mw = widths[localIdx];
    const meta = scoreIR.measureMetas[gIdx] || {};
    const tsOff = timeSigOffsets[localIdx] || 0;
    const tickMap = tickMaps[localIdx];
    sysFontSize = Math.min(sysFontSize, tickMap?.lyricFontSize || 8.6);

    if (tsOff > 0) {
      out += `<text x="${(mx + 10).toFixed(2)}" y="${(puxTopY + ls * 1.85).toFixed(2)}" text-anchor="middle" font-family="serif" font-weight="900" font-size="13" fill="#000">${meta.beats}</text>`;
      out += `<text x="${(mx + 10).toFixed(2)}" y="${(puxTopY + ls * 3.85).toFixed(2)}" text-anchor="middle" font-family="serif" font-weight="900" font-size="13" fill="#000">${meta.beatType}</text>`;
      if (corPart) {
        out += `<text x="${(mx + 10).toFixed(2)}" y="${(corTopY + ls * 1.85).toFixed(2)}" text-anchor="middle" font-family="serif" font-weight="900" font-size="13" fill="#000">${meta.beats}</text>`;
        out += `<text x="${(mx + 10).toFixed(2)}" y="${(corTopY + ls * 3.85).toFixed(2)}" text-anchor="middle" font-family="serif" font-weight="900" font-size="13" fill="#000">${meta.beatType}</text>`;
      }
    }

    if (meta.isBaquePause && meta.pauseLabel && corPart) {
      out += `<text x="${(mx + mw / 2).toFixed(2)}" y="${((puxTopY + 4 * ls + corTopY) / 2 + 4).toFixed(2)}" text-anchor="middle" font-family="monospace" font-size="9" font-weight="900" fill="#000">[ ${escXml(meta.pauseLabel)} ]</text>`;
    }

    const totalDiv12 = Math.round((meta.measureDivisions || 576) / 12);
    const puxFigs = puxPart.measures[gIdx]?.figures || [];
    const puxRes = renderMeasureFiguresDetailed(puxFigs, mx + tsOff, mw - tsOff, puxTopY, ls, totalDiv12, {
      xByDiv: buildDiv12ToXMap(puxFigs, tickMap),
      lyricFontSize: tickMap?.lyricFontSize || 8.6,
      measureIdx: localIdx,
    });
    out += `<g data-vocal-part="puxador" data-measure-idx="${gIdx}">${puxRes.svg}</g>`;
    puxPlacedAll.push(...puxRes.placedLyrics);

    if (corPart) {
      const corFigs = corPart.measures[gIdx]?.figures || [];
      const corRes = renderMeasureFiguresDetailed(corFigs, mx + tsOff, mw - tsOff, corTopY, ls, totalDiv12, {
        xByDiv: buildDiv12ToXMap(corFigs, tickMap),
        lyricFontSize: tickMap?.lyricFontSize || 8.6,
        measureIdx: localIdx,
      });
      out += `<g data-vocal-part="coro" data-measure-idx="${gIdx}">${corRes.svg}</g>`;
      corPlacedAll.push(...corRes.placedLyrics);
    }
    mx += mw;
  }

  out += renderSystemChoralHyphensSvg(puxPlacedAll, puxTopY + 4 * ls + 18, sysFontSize);
  if (corPart) out += renderSystemChoralHyphensSvg(corPlacedAll, corTopY + 4 * ls + 18, sysFontSize);
  return { svg: `${out}</g>`, bottomY };
}
