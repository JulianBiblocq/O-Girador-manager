/**
 * Constructeur SVG d'un système complet (barre de liaison, crochet percussion,
 * directions de haut de système, portées vocales + percussives alignées et barres de mesure).
 * Module pur (0 dépendance React/DOM).
 */
import { escXml } from '../vocal-score/twoStaffSvgPrimitives.js';
import {
  PAGE_W,
  LEFT_M,
  RIGHT_M,
  LS,
  computeUnifiedSystemWidths,
} from './unifiedSystemLayoutHelper.js';
import { computeUnifiedMeasureTickXMap } from './unifiedTickXAligner.js';
import { measureVocalHeaderWidth, renderVocalPartsSystemSvg } from './unifiedVocalSystemHelper.js';
import { measurePercussionHeaderWidth } from './percussionStaffHeaderSvg.js';
import { renderPercussionPartSystemSvg } from './percussionStaffSvgRenderer.js';
import {
  renderRepeatBarlinesAndVoltasSvg,
  renderTopSystemDirectionsSvg,
} from './scoreRepeatAndDirectionSvg.js';
import { renderScoreBulaSvg } from './scoreBulaSvgRenderer.js';

/**
 * Dessine l'en-tête de page A4 Portrait (titre + métadonnées + Bula sur Page 1, pied courant sur 2..N).
 */
export function renderUnifiedPageHeaderSvg(scoreIR, pIdx, totalPages, bula, showBula) {
  let out = '';
  if (pIdx === 0) {
    out += `<text x="${PAGE_W / 2}" y="40" text-anchor="middle" font-family="Georgia,serif" font-size="20" font-weight="900" fill="#000">${escXml((scoreIR.title || 'Partition').toUpperCase())}</text>`;
    const parts = [`Tempo : &#9833; = ${scoreIR.bpm || 100} BPM`];
    if (scoreIR.troupeKeyLabel) parts.push(`Tonalité : ${escXml(scoreIR.troupeKeyLabel)}`);
    parts.push(escXml(scoreIR.baseTimeSig || '4/4'));
    if (scoreIR.diapasonLabel) parts.push(escXml(scoreIR.diapasonLabel));
    out += `<text x="${PAGE_W / 2}" y="58" text-anchor="middle" font-family="monospace" font-size="10.5" font-weight="700" fill="#000">${parts.join('  •  ')}</text>`;
    out += `<line x1="${LEFT_M}" y1="68" x2="${RIGHT_M}" y2="68" stroke="#000" stroke-width="1.4"/>`;
    if (showBula && bula?.parts?.length > 0) {
      out += renderScoreBulaSvg(bula, { x: LEFT_M, y: 76, width: RIGHT_M - LEFT_M });
    }
  } else {
    out += `<text x="${RIGHT_M}" y="32" text-anchor="end" font-family="monospace" font-size="9.5" font-weight="700" fill="#000">${escXml(scoreIR.title)} — Page ${pIdx + 1}/${totalPages}</text>`;
  }
  return out;
}

/**
 * Dessine un système multi-portées complet à l'ordonnée `originY`.
 */
export function renderUnifiedSystemSvg({
  sysGlobalIndices,
  originY,
  scoreIR,
  vLayout,
  isVeryFirstSys,
  totalMeasures,
  lang,
  equipEmittedSet,
  wedgeStates,
}) {
  const parts = scoreIR.parts || [];
  const vocalParts = parts.filter((p) => p.kind === 'vocal');
  const firstMeta = scoreIR.measureMetas[sysGlobalIndices[0]] || {};
  const vocalHeadW = measureVocalHeaderWidth(vocalParts, isVeryFirstSys, firstMeta);
  const percHeadW = vLayout.percLayouts.length > 0 ? measurePercussionHeaderWidth(isVeryFirstSys) : 0;
  const contentX0 = LEFT_M + Math.max(vocalHeadW, percHeadW);
  const widths = computeUnifiedSystemWidths(scoreIR, sysGlobalIndices, RIGHT_M - contentX0);

  const timeSigOffsets = sysGlobalIndices.map((gIdx, idx) => {
    if (idx === 0 && isVeryFirstSys) return 0;
    const prev = gIdx > 0 ? scoreIR.measureMetas[gIdx - 1] : null;
    const cur = scoreIR.measureMetas[gIdx];
    return prev && cur && prev.timeSig !== cur.timeSig ? 22 : 0;
  });

  let mx = contentX0;
  const tickMaps = sysGlobalIndices.map((gIdx, localIdx) => {
    const map = computeUnifiedMeasureTickXMap(scoreIR, gIdx, mx, widths[localIdx], timeSigOffsets[localIdx]);
    mx += widths[localIdx];
    return map;
  });

  const topAnchorY = originY + (vLayout.vocalTopY !== null ? vLayout.vocalTopY : (vLayout.percLayouts[0]?.topY ?? 36));
  const bottomAnchorY = vLayout.percLayouts.length > 0
    ? originY + vLayout.percLayouts[vLayout.percLayouts.length - 1].bottomY
    : originY + vLayout.vocalTopY + (vocalParts.length > 1 ? 86 : 0) + 4 * LS;

  let out = `<g data-system-y="${originY}">`;
  out += `<line x1="${LEFT_M}" y1="${topAnchorY}" x2="${LEFT_M}" y2="${bottomAnchorY}" stroke="#000" stroke-width="1.6"/>`;

  if (vLayout.percLayouts.length > 1) {
    const pTop = originY + vLayout.percLayouts[0].topY - 4;
    const pBot = originY + vLayout.percLayouts[vLayout.percLayouts.length - 1].bottomY + 4;
    out += `<path d="M${LEFT_M - 5},${pTop - 3} L${LEFT_M - 1},${pTop - 3} L${LEFT_M - 5},${pTop} L${LEFT_M - 5},${pBot} L${LEFT_M - 1},${pBot + 3} L${LEFT_M - 5},${pBot + 3}" fill="none" stroke="#000" stroke-width="2.1"/>`;
  }

  let dirX = contentX0;
  for (let localIdx = 0; localIdx < sysGlobalIndices.length; localIdx++) {
    const gIdx = sysGlobalIndices[localIdx];
    const meta = scoreIR.measureMetas[gIdx] || {};
    const prevMeta = gIdx > 0 ? scoreIR.measureMetas[gIdx - 1] : null;
    out += renderTopSystemDirectionsSvg(meta, prevMeta, dirX, widths[localIdx], topAnchorY, { isVeryFirstMeasure: gIdx === 0 });
    dirX += widths[localIdx];
  }

  if (vocalParts.length > 0) {
    out += renderVocalPartsSystemSvg({
      vocalParts,
      scoreIR,
      sysGlobalIndices,
      widths,
      contentX0,
      leftM: LEFT_M,
      rightM: RIGHT_M,
      topY: originY + vLayout.vocalTopY,
      ls: LS,
      isVeryFirstSys,
      tickMaps,
      timeSigOffsets,
    }).svg;
  }

  const percSuppSets = [];
  for (const pl of vLayout.percLayouts) {
    if (!wedgeStates.has(pl.part.id)) wedgeStates.set(pl.part.id, { kind: null });
    const pRes = renderPercussionPartSystemSvg({
      part: pl.part,
      scoreIR,
      sysGlobalIndices,
      widths,
      contentX0,
      leftM: LEFT_M,
      rightM: RIGHT_M,
      staffTopY: originY + pl.topY,
      ls: LS,
      isVeryFirstSys,
      tickMaps,
      timeSigOffsets,
      lang,
      equipEmittedSet,
      wedgeState: wedgeStates.get(pl.part.id),
    });
    out += pRes.svg;
    percSuppSets.push(pRes.suppressedRightBars);
  }

  let barX = contentX0;
  const allPercSuppressed = (idx) => percSuppSets.length > 0 && vocalParts.length === 0 && percSuppSets.every((s) => s.has(idx));
  for (let localIdx = 0; localIdx < sysGlobalIndices.length; localIdx++) {
    const gIdx = sysGlobalIndices[localIdx];
    const meta = scoreIR.measureMetas[gIdx] || {};
    out += renderRepeatBarlinesAndVoltasSvg(meta, barX, widths[localIdx], topAnchorY, bottomAnchorY, {
      isFinalMeasure: gIdx === totalMeasures - 1,
      suppressRightBarlineOnStaves: allPercSuppressed(localIdx),
    });
    barX += widths[localIdx];
  }
  return `${out}</g>`;
}
