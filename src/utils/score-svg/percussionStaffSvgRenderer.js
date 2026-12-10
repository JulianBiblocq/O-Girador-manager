/**
 * Graveur SVG vectoriel des portées percussives 1 ligne (dessus / sur / dessous, hampes
 * unifiées vers le bas, ligatures par temps) et 5 lignes (Timbal + mains D/E),
 * avec équipement Alfaia sur M1 et remplacement visuel complet par `%` et `//`.
 * Module pur (0 dépendance React/DOM).
 */
import { escXml } from '../vocal-score/twoStaffSvgPrimitives.js';
import {
  percussionNoteToY,
  renderNoteheadGlyphSvg,
  renderPercussionRestSvg,
  renderPercussionOrnamentsSvg,
} from './scoreSvgNoteheads.js';
import {
  renderPercussionBeamsAndFlagsSvg,
  renderPercussionTiesTupletsWedgesSvg,
} from './percussionBeamsAndSpansSvg.js';
import {
  resolveSystemMeasureRepeatPlan,
  renderMeasureRepeatGlyphSvg,
} from './scoreRepeatAndDirectionSvg.js';
import {
  measurePercussionHeaderWidth,
  renderPercussionClefAndTimeSvg,
  renderPercussionPartLabelSvg,
  resolveAlfaiaEquipmentText,
} from './percussionStaffHeaderSvg.js';

export { measurePercussionHeaderWidth };

/**
 * Dessine une portée percussive complète (1 ligne ou 5 lignes) sur un système donné.
 */
export function renderPercussionPartSystemSvg({
  part,
  scoreIR,
  sysGlobalIndices,
  widths,
  contentX0,
  leftM,
  rightM,
  staffTopY,
  ls = 6.5,
  isVeryFirstSys = false,
  tickMaps = [],
  timeSigOffsets = [],
  lang = 'fr',
  equipEmittedSet = new Set(),
  wedgeState = { kind: null },
}) {
  const staffLines = part.staffLines === 5 ? 5 : 1;
  const centerY = staffLines === 5 ? staffTopY + 2 * ls : staffTopY;
  const bottomY = staffLines === 5 ? staffTopY + 4 * ls : staffTopY;
  let out = `<g data-part-staff="${escXml(part.id)}" data-staff-lines="${staffLines}">`;

  if (staffLines === 5) {
    for (let l = 0; l < 5; l++) {
      const ly = staffTopY + l * ls;
      out += `<line x1="${leftM}" y1="${ly}" x2="${rightM}" y2="${ly}" stroke="#000" stroke-width="0.9"/>`;
    }
  } else {
    out += `<line x1="${leftM}" y1="${staffTopY}" x2="${rightM}" y2="${staffTopY}" stroke="#000" stroke-width="1.15"/>`;
  }

  out += renderPercussionPartLabelSvg(leftM, centerY, part, isVeryFirstSys);
  const firstMeta = scoreIR.measureMetas[sysGlobalIndices[0]] || {};
  out += renderPercussionClefAndTimeSvg(leftM, staffTopY, staffLines, ls, isVeryFirstSys, firstMeta.beats || 4, firstMeta.beatType || 4);

  const repeatPlan = resolveSystemMeasureRepeatPlan(part.measures, sysGlobalIndices);
  const suppressedRightBars = new Set();
  const eqText = resolveAlfaiaEquipmentText(part, scoreIR, lang);
  let mx = contentX0;

  for (let localIdx = 0; localIdx < sysGlobalIndices.length; localIdx++) {
    const gIdx = sysGlobalIndices[localIdx];
    const mw = widths[localIdx];
    const meta = scoreIR.measureMetas[gIdx] || {};
    const pMeas = part.measures[gIdx] || { notes: [] };
    const tsOff = timeSigOffsets[localIdx] || 0;
    const planItem = repeatPlan[localIdx];

    if (tsOff > 0) {
      out += renderPercussionClefAndTimeSvg(mx + 2, staffTopY, staffLines, ls, true, meta.beats, meta.beatType);
    }
    if (!equipEmittedSet.has(part.id) && !meta.isPickup && eqText) {
      out += `<text x="${(mx + tsOff + 4).toFixed(2)}" y="${(staffTopY - 12).toFixed(2)}" font-family="Georgia,serif" font-style="italic" font-size="8" fill="#000">${escXml(eqText)}</text>`;
      equipEmittedSet.add(part.id);
    }

    out += `<g data-part-id="${escXml(part.id)}" data-measure-idx="${gIdx}">`;
    if (planItem) {
      out += renderMeasureRepeatGlyphSvg(planItem, mx, mw, centerY);
      if (planItem.mode === 'two_bar_left') suppressedRightBars.add(localIdx);
    } else {
      const tickMap = tickMaps[localIdx]?.xByTick144;
      const coords = [];
      for (const note of pMeas.notes || []) {
        const tickKey = Math.round(note.startDiv || 0);
        const nx = note.isFullMeasureRest
          ? mx + tsOff + (mw - tsOff) / 2
          : (tickMap?.get(tickKey) ?? (mx + tsOff + 10));

        if (note.isRest) {
          out += renderPercussionRestSvg(note, nx, centerY, staffLines, ls);
          coords.push({ x: nx, y: centerY, stemX: nx, note });
          continue;
        }
        const ny = percussionNoteToY(note, staffTopY, staffLines, ls);
        const isOpen = note.figureType === 'whole' || note.figureType === 'half';
        const stemDir = note.stem || part.defaultStem || 'down';
        const stemX = stemDir === 'up' ? nx + 4 : nx - 4;
        const tipY = stemDir === 'up'
          ? (staffLines === 1 ? Math.min(staffTopY - 25, ny - 20) : ny - 23)
          : (staffLines === 1 ? Math.max(staffTopY + 25, ny + 20) : ny + 23);
        out += `<g data-tick-div="${tickKey}" data-note-x="${nx.toFixed(2)}">`;
        out += renderNoteheadGlyphSvg(note.svgNotehead || note.notehead || 'normal', nx, ny, {
          isOpen,
          ghost: Boolean(note.ghost),
          filled: note.svgFilled ?? note.noteheadFilled,
        });
        out += renderPercussionOrnamentsSvg(note, nx, ny, stemX, tipY, staffTopY, staffLines, ls);
        if (staffLines === 5 && note.handSymbol) {
          const handY = bottomY + 14;
          out += note.handSymbol === 'square'
            ? `<rect data-hand-symbol="square" x="${(nx - 2.6).toFixed(2)}" y="${(handY - 2.6).toFixed(2)}" width="5.2" height="5.2" fill="#fff" stroke="#000" stroke-width="1"/>`
            : `<circle data-hand-symbol="dot" cx="${nx.toFixed(2)}" cy="${handY.toFixed(2)}" r="2.35" fill="#000"/>`;
        }
        out += `</g>`;
        coords.push({ x: nx, y: ny, stemX, note });
      }
      out += renderPercussionBeamsAndFlagsSvg(coords, staffLines, staffTopY, part.defaultStem || 'down');
      out += renderPercussionTiesTupletsWedgesSvg(coords, mx, mw, staffTopY, bottomY, wedgeState);
    }
    out += `</g>`;
    mx += mw;
  }

  return { svg: `${out}</g>`, suppressedRightBars };
}
