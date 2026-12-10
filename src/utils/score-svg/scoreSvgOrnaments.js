/**
 * Primitives vectorielles SVG N&B pour les silences, accents `>`, staccatos `.`,
 * flams (`grace slash`) et barres de trémolo `///` percussifs.
 * Module pur (0 dépendance React/DOM).
 */

const TIMBAL_STAFF_POS = {
  E4: 0,
  F4: 1,
  G4: 2,
  A4: 3,
  B4: 4,
  C5: 5,
  D5: 6,
  E5: 7,
  F5: 8,
  G5: 9,
};

const SINGLE_LINE_STEP_HALF = 5.5;

/**
 * Calcule la coordonnée verticale Y d'une note percussive sur portée 1 ligne ou 5 lignes (Timbal).
 */
export function percussionNoteToY(note, staffTopY, staffLines = 1, ls = 6.5) {
  if (staffLines === 5) {
    const key = `${note?.displayStep || 'C'}${note?.displayOctave ?? 5}`;
    const pos = TIMBAL_STAFF_POS[key] ?? 5;
    return staffTopY + 4 * ls - pos * (ls / 2);
  }
  const offset = Number(note?.lineOffset ?? 0);
  if (offset > 0) return staffTopY - SINGLE_LINE_STEP_HALF;
  if (offset < 0) return staffTopY + SINGLE_LINE_STEP_HALF;
  return staffTopY;
}

/**
 * Dessine un silence percussif vectoriel (mesure entière, blanche, noire, croche, double/triple).
 */
export function renderPercussionRestSvg(note, x, centerY, staffLines = 1, ls = 6.5) {
  let svg = '';
  if (note.isFullMeasureRest || note.figureType === 'whole') {
    const wy = staffLines === 5 ? centerY - ls : centerY - 3.6;
    svg = `<rect x="${(x - 6).toFixed(2)}" y="${wy.toFixed(2)}" width="12" height="3.6" fill="#000"/>`;
  } else if (note.figureType === 'half') {
    svg = `<rect x="${(x - 6).toFixed(2)}" y="${(centerY - 3.6).toFixed(2)}" width="12" height="3.6" fill="#000"/>`;
  } else if (note.figureType === 'quarter') {
    svg = `<path d="M${(x - 2).toFixed(2)},${(centerY - 8).toFixed(2)} L${(x + 3).toFixed(2)},${(centerY - 3).toFixed(2)} L${(x - 2).toFixed(2)},${(centerY + 2).toFixed(2)} L${(x + 2).toFixed(2)},${(centerY + 7).toFixed(2)} C${(x - 3).toFixed(2)},${(centerY + 7).toFixed(2)} ${(x - 4).toFixed(2)},${(centerY + 10).toFixed(2)} ${(x - 1).toFixed(2)},${(centerY + 12).toFixed(2)}" fill="none" stroke="#000" stroke-width="1.5"/>`;
  } else {
    const flags = note.figureType === '16th' ? 2 : (note.figureType === '32nd' || note.figureType === '64th' ? 3 : 1);
    svg = `<line x1="${(x + 2).toFixed(2)}" y1="${(centerY - 5).toFixed(2)}" x2="${(x - 2).toFixed(2)}" y2="${(centerY + 7).toFixed(2)}" stroke="#000" stroke-width="1.35"/>`;
    for (let f = 0; f < flags; f++) {
      svg += `<circle cx="${(x - 1.5 - f * 1.1).toFixed(2)}" cy="${(centerY - 3 + f * 3.8).toFixed(2)}" r="1.8" fill="#000"/>`;
    }
  }
  if (note.dotted) {
    svg += `<circle cx="${(x + 8).toFixed(2)}" cy="${(centerY - 1.5).toFixed(2)}" r="1.4" fill="#000"/>`;
  }
  return svg;
}

/**
 * Dessine les ornements et nuances percussives : point, accent `>` (uniquement si volume > 85),
 * staccato `.`, grace flam (`grace slash`) avec mini-liaison et barres de trémolo `///`.
 */
export function renderPercussionOrnamentsSvg(note, x, y, stemX, stemTipY, staffTopY, staffLines = 1, ls = 6.5) {
  let out = '';
  const fx = Number(x).toFixed(2);
  if (note.dotted) {
    out += `<circle cx="${(x + 7.5).toFixed(2)}" cy="${(y - 1.5).toFixed(2)}" r="1.45" fill="#000"/>`;
  }
  if (note.accent) {
    const ay = note.stem === 'up'
      ? (staffLines === 1 ? Math.max(staffTopY + 13.5, y + 10) : Math.max(staffTopY + 4 * ls + 8, y + 10))
      : (staffLines === 1 ? Math.min(staffTopY - 13.5, y - 10) : Math.min(staffTopY - 6, y - 9));
    out += `<path data-accent="true" d="M${(x - 4.2).toFixed(2)},${(ay - 2.6).toFixed(2)} L${(x + 4.2).toFixed(2)},${ay.toFixed(2)} L${(x - 4.2).toFixed(2)},${(ay + 2.6).toFixed(2)}" fill="none" stroke="#000" stroke-width="1.35"/>`;
  }
  if (note.staccato) {
    const sy = note.stem === 'up' ? y + 7.5 : y - 7.5;
    out += `<circle cx="${fx}" cy="${sy.toFixed(2)}" r="1.5" fill="#000"/>`;
  }
  if (note.hasGraceFlam) {
    const gx = x - 11.5;
    const gy = staffLines === 1
      ? (note.graceDisplayStep === 'D' ? staffTopY + SINGLE_LINE_STEP_HALF : staffTopY - SINGLE_LINE_STEP_HALF)
      : percussionNoteToY({ displayStep: note.graceDisplayStep || note.displayStep, displayOctave: note.graceDisplayOctave ?? note.displayOctave }, staffTopY, staffLines, ls);
    out += `<g data-grace-flam="true">`;
    out += `<ellipse cx="${gx.toFixed(2)}" cy="${gy.toFixed(2)}" rx="2.7" ry="2" transform="rotate(-18 ${gx.toFixed(2)} ${gy.toFixed(2)})" fill="#000"/>`;
    out += `<line x1="${(gx + 2.5).toFixed(2)}" y1="${gy.toFixed(2)}" x2="${(gx + 2.5).toFixed(2)}" y2="${(gy - 11).toFixed(2)}" stroke="#000" stroke-width="1"/>`;
    out += `<line x1="${(gx - 0.5).toFixed(2)}" y1="${(gy - 5).toFixed(2)}" x2="${(gx + 6).toFixed(2)}" y2="${(gy - 10).toFixed(2)}" stroke="#000" stroke-width="1"/>`;
    out += `<path d="M${gx.toFixed(2)},${(gy + 3.5).toFixed(2)} Q${((gx + x) / 2).toFixed(2)},${(Math.max(gy, y) + 7).toFixed(2)} ${(x - 3).toFixed(2)},${(y + 3.5).toFixed(2)}" fill="none" stroke="#000" stroke-width="0.95"/>`;
    out += `</g>`;
  }
  if (note.tremoloMarks > 0) {
    const count = Math.min(3, Number(note.tremoloMarks));
    const tx = note.figureType === 'whole' ? x : stemX;
    const baseY = note.figureType === 'whole' ? y - 10 : (y + stemTipY) / 2;
    out += `<g data-tremolo="${count}">`;
    for (let t = 0; t < count; t++) {
      const ty = baseY + (t - (count - 1) / 2) * 3.6;
      out += `<line x1="${(tx - 4).toFixed(2)}" y1="${(ty + 2.2).toFixed(2)}" x2="${(tx + 4).toFixed(2)}" y2="${(ty - 2.2).toFixed(2)}" stroke="#000" stroke-width="1.3"/>`;
    }
    out += `</g>`;
  }
  return out;
}
