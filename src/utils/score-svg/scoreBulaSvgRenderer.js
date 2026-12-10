/**
 * Graveur SVG du cartouche « Bula » (Légende dynamique bilingue FR / PT-BR) :
 * n'affiche que les familles cochées (regroupées sans doublon `Caixa / Tarol`, `Alfaias`)
 * et les techniques réellement rencontrées dans le morceau, avec micro-portée fidèle.
 * Module pur (0 dépendance React/DOM).
 */
import { escXml } from '../vocal-score/twoStaffSvgPrimitives.js';
import {
  percussionNoteToY,
  renderNoteheadGlyphSvg,
  renderPercussionOrnamentsSvg,
} from './scoreSvgNoteheads.js';

const ROW_H = 26;
const PART_HEADER_H = 18;
const HAND_LEGEND_H = 14;
const BOX_PAD_TOP = 28;
const BOX_PAD_BOTTOM = 10;

/**
 * Calcule la hauteur exacte requise par le cartouche Bula (retourne `0` si aucune percussion).
 */
export function measureBulaBoxHeight(bula) {
  const parts = Array.isArray(bula?.parts) ? bula.parts : [];
  if (parts.length === 0) return 0;

  let h = BOX_PAD_TOP + BOX_PAD_BOTTOM;
  for (const part of parts) {
    const rows = Math.max(1, Math.ceil((part.entries?.length || 0) / 2));
    const perRow = part.staffLines === 5 ? ROW_H + 6 : ROW_H;
    const legendExtra = part.handLegend ? HAND_LEGEND_H : 0;
    h += PART_HEADER_H + legendExtra + rows * perRow + 6;
  }
  return h;
}

function renderMiniBulaEntrySvg(entry, x, y, colW, staffLines, defaultStem = 'down') {
  const staffX0 = x + 4;
  const staffX1 = x + 44;
  const ls = 3.4;
  const staffTopY = staffLines === 5 ? y - 2 * ls : y;
  let out = '';

  if (staffLines === 5) {
    for (let l = 0; l < 5; l++) {
      const ly = staffTopY + l * ls;
      out += `<line x1="${staffX0}" y1="${ly.toFixed(2)}" x2="${staffX1}" y2="${ly.toFixed(2)}" stroke="#000" stroke-width="0.65"/>`;
    }
  } else {
    out += `<line x1="${staffX0}" y1="${y.toFixed(2)}" x2="${staffX1}" y2="${y.toFixed(2)}" stroke="#000" stroke-width="0.9"/>`;
  }

  const noteY = staffLines === 5
    ? percussionNoteToY(entry, staffTopY, 5, ls)
    : (entry.lineOffset > 0 ? y - 4.2 : (entry.lineOffset < 0 ? y + 4.2 : y));
  const nx = x + 24;
  const stemDir = defaultStem === 'auto' ? (entry.lineOffset >= 0 ? 'down' : 'up') : (defaultStem || 'down');
  const stemX = stemDir === 'up' ? nx + 3.4 : nx - 3.4;
  const stemTipY = stemDir === 'up' ? noteY - 11.5 : noteY + 11.5;

  out += renderNoteheadGlyphSvg(entry.svgNotehead || entry.notehead || 'normal', nx, noteY, {
    isOpen: Boolean(entry.isOpen),
    ghost: Boolean(entry.ghost),
    filled: entry.svgFilled ?? entry.noteheadFilled,
    scale: 0.8,
  });
  out += `<line x1="${stemX.toFixed(2)}" y1="${noteY.toFixed(2)}" x2="${stemX.toFixed(2)}" y2="${stemTipY.toFixed(2)}" stroke="#000" stroke-width="0.95"/>`;
  out += renderPercussionOrnamentsSvg(
    {
      stem: stemDir,
      accent: entry.accent,
      hasGraceFlam: entry.hasGraceFlam,
      graceDisplayStep: entry.graceDisplayStep || entry.displayStep,
      graceDisplayOctave: entry.graceDisplayOctave ?? entry.displayOctave,
      tremoloMarks: entry.tremoloMarks,
      staccato: entry.staccato,
      figureType: 'quarter',
    },
    nx,
    noteY,
    stemX,
    stemTipY,
    staffTopY,
    staffLines,
    ls
  );

  const symText = entry.symbols?.length ? ` (${entry.symbols.join('/')})` : '';
  const maxChars = Math.max(18, Math.floor((colW - 56) / 4.7));
  const rawLabel = `${entry.label || entry.techniqueId}${symText}`;
  const clipped = rawLabel.length > maxChars ? `${rawLabel.slice(0, maxChars - 1)}…` : rawLabel;
  out += `<text x="${(x + 50).toFixed(2)}" y="${(y + 3).toFixed(2)}" font-family="Arial,sans-serif" font-size="8.2" font-weight="600" fill="#000">${escXml(clipped)}</text>`;
  return out;
}

/**
 * Dessine le cartouche Bula complet (encadré Cordel N&B fin) en Page 1.
 */
export function renderScoreBulaSvg(bula, { x = 54, y = 84, width = 714 } = {}) {
  const parts = Array.isArray(bula?.parts) ? bula.parts : [];
  if (parts.length === 0) return '';

  const boxH = measureBulaBoxHeight(bula);
  const title = bula.lang === 'pt' ? 'LEGENDA DE PERCUSSÃO (BULA)' : 'LÉGENDE DES PERCUSSIONS (BULA)';
  let out = `<g data-bula-legend="true">`;
  out += `<rect x="${x}" y="${y}" width="${width}" height="${boxH}" rx="2" fill="#fff" stroke="#000" stroke-width="1.25"/>`;
  out += `<rect x="${x + 2.5}" y="${y + 2.5}" width="${width - 5}" height="${boxH - 5}" rx="1" fill="none" stroke="#000" stroke-width="0.45"/>`;
  out += `<text x="${x + 12}" y="${y + 18}" font-family="Georgia,serif" font-size="10" font-weight="900" letter-spacing="0.6" fill="#000">${escXml(title)}</text>`;
  out += `<line x1="${x + 10}" y1="${y + 23}" x2="${x + width - 10}" y2="${y + 23}" stroke="#000" stroke-width="0.6"/>`;

  let curY = y + BOX_PAD_TOP + 12;
  const colW = (width - 24) / 2;

  for (const bp of parts) {
    const staffLines = bp.staffLines === 5 ? 5 : 1;
    const perRow = staffLines === 5 ? ROW_H + 6 : ROW_H;
    const eqInfo = bp.equipmentLabel ? ` — ${bp.equipmentLabel}` : '';
    out += `<g data-bula-part="${escXml(bp.instrumentId)}">`;
    out += `<text x="${x + 12}" y="${curY}" font-family="monospace" font-size="8.8" font-weight="900" fill="#000">${escXml(bp.displayName)}<tspan font-weight="400" font-style="italic">${escXml(eqInfo)}</tspan></text>`;
    curY += PART_HEADER_H;

    if (bp.handLegend) {
      out += `<text data-bula-hand-legend="true" x="${x + 14}" y="${curY - 4}" font-family="Arial,sans-serif" font-size="8.1" font-weight="700" fill="#000">${escXml(bp.handLegend)}</text>`;
      curY += HAND_LEGEND_H;
    }

    const entries = bp.entries || [];
    for (let i = 0; i < entries.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const ex = x + 12 + col * colW;
      const ey = curY + row * perRow;
      out += renderMiniBulaEntrySvg(entries[i], ex, ey, colW, staffLines, bp.defaultStem);
    }

    const rows = Math.max(1, Math.ceil(entries.length / 2));
    curY += rows * perRow + 6;
    out += `</g>`;
  }

  return `${out}</g>`;
}
