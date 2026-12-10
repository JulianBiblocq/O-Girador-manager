/**
 * Primitives vectorielles SVG N&B pour les têtes de notes percussives définitives
 * (`normal`, `ghost` petit point `•` sans parenthèses, `slash`, `slashed`, `x`,
 * `circle-x`, `diamond`, `triangle`, `inverted triangle`, `tri-left`, `tri-right`).
 * Module pur (0 dépendance React/DOM).
 */
export {
  percussionNoteToY,
  renderPercussionRestSvg,
  renderPercussionOrnamentsSvg,
} from './scoreSvgOrnaments.js';

/**
 * Dessine une tête de note vectorielle (avec petit point plein `•` sans parenthèse pour les ghost notes).
 */
export function renderNoteheadGlyphSvg(notehead = 'normal', x = 0, y = 0, options = {}) {
  const { isOpen = false, ghost = false, filled = null, scale = 1 } = options;
  const fx = Number(x).toFixed(2);
  const fy = Number(y).toFixed(2);

  if (ghost && notehead === 'normal') {
    const r = (2.35 * scale).toFixed(2);
    return `<circle data-notehead="normal" data-ghost="true" cx="${fx}" cy="${fy}" r="${r}" fill="#000"/>`;
  }

  const isFilled = filled !== null && filled !== undefined ? Boolean(filled) : !isOpen;
  const shapeFill = isFilled ? '#000' : '#fff';

  if (notehead === 'x') {
    const r = 3.8 * scale;
    return `<g data-notehead="x"><line x1="${(x - r).toFixed(2)}" y1="${(y - r).toFixed(2)}" x2="${(x + r).toFixed(2)}" y2="${(y + r).toFixed(2)}" stroke="#000" stroke-width="1.45"/><line x1="${(x - r).toFixed(2)}" y1="${(y + r).toFixed(2)}" x2="${(x + r).toFixed(2)}" y2="${(y - r).toFixed(2)}" stroke="#000" stroke-width="1.45"/></g>`;
  }
  if (notehead === 'circle-x') {
    const r = 4.1 * scale;
    const xr = 2.9 * scale;
    return `<g data-notehead="circle-x"><circle cx="${fx}" cy="${fy}" r="${r.toFixed(2)}" fill="#fff" stroke="#000" stroke-width="1.25"/><line x1="${(x - xr).toFixed(2)}" y1="${(y - xr).toFixed(2)}" x2="${(x + xr).toFixed(2)}" y2="${(y + xr).toFixed(2)}" stroke="#000" stroke-width="1.25"/><line x1="${(x - xr).toFixed(2)}" y1="${(y + xr).toFixed(2)}" x2="${(x + xr).toFixed(2)}" y2="${(y - xr).toFixed(2)}" stroke="#000" stroke-width="1.25"/></g>`;
  }
  if (notehead === 'slash') {
    const sx = 3.8 * scale;
    const sy = 4.4 * scale;
    return `<line data-notehead="slash" x1="${(x - sx).toFixed(2)}" y1="${(y + sy).toFixed(2)}" x2="${(x + sx).toFixed(2)}" y2="${(y - sy).toFixed(2)}" stroke="#000" stroke-width="2.1" stroke-linecap="round"/>`;
  }
  if (notehead === 'slashed') {
    const rx = 4.3 * scale;
    const ry = 3.1 * scale;
    const sx = 5.4 * scale;
    const sy = 4.5 * scale;
    return `<g data-notehead="slashed"><ellipse cx="${fx}" cy="${fy}" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" transform="rotate(-18 ${fx} ${fy})" fill="${shapeFill}" stroke="#000" stroke-width="1.2"/><line x1="${(x - sx).toFixed(2)}" y1="${(y + sy).toFixed(2)}" x2="${(x + sx).toFixed(2)}" y2="${(y - sy).toFixed(2)}" stroke="#000" stroke-width="1.5" stroke-linecap="round"/></g>`;
  }
  if (notehead === 'diamond') {
    const dx = 4.5 * scale;
    const dy = 3.6 * scale;
    return `<polygon data-notehead="diamond" data-filled="${isFilled}" points="${(x - dx).toFixed(2)},${fy} ${fx},${(y - dy).toFixed(2)} ${(x + dx).toFixed(2)},${fy} ${fx},${(y + dy).toFixed(2)}" fill="${shapeFill}" stroke="#000" stroke-width="1.2"/>`;
  }
  if (notehead === 'triangle') {
    const dx = 4.2 * scale;
    const dy = 3.6 * scale;
    return `<polygon data-notehead="triangle" data-filled="${isFilled}" points="${fx},${(y - dy).toFixed(2)} ${(x + dx).toFixed(2)},${(y + dy).toFixed(2)} ${(x - dx).toFixed(2)},${(y + dy).toFixed(2)}" fill="${shapeFill}" stroke="#000" stroke-width="1.2"/>`;
  }
  if (notehead === 'inverted triangle') {
    const dx = 4.2 * scale;
    const dy = 3.6 * scale;
    return `<polygon data-notehead="inverted triangle" data-filled="${isFilled}" points="${(x - dx).toFixed(2)},${(y - dy).toFixed(2)} ${(x + dx).toFixed(2)},${(y - dy).toFixed(2)} ${fx},${(y + dy).toFixed(2)}" fill="${shapeFill}" stroke="#000" stroke-width="1.2"/>`;
  }
  if (notehead === 'tri-left') {
    const dx = 4.4 * scale;
    const dy = 3.9 * scale;
    return `<polygon data-notehead="tri-left" data-filled="${isFilled}" points="${(x - dx).toFixed(2)},${fy} ${(x + dx).toFixed(2)},${(y - dy).toFixed(2)} ${(x + dx).toFixed(2)},${(y + dy).toFixed(2)}" fill="${shapeFill}" stroke="#000" stroke-width="1.2"/>`;
  }
  if (notehead === 'tri-right') {
    const dx = 4.4 * scale;
    const dy = 3.9 * scale;
    return `<polygon data-notehead="tri-right" data-filled="${isFilled}" points="${(x + dx).toFixed(2)},${fy} ${(x - dx).toFixed(2)},${(y - dy).toFixed(2)} ${(x - dx).toFixed(2)},${(y + dy).toFixed(2)}" fill="${shapeFill}" stroke="#000" stroke-width="1.2"/>`;
  }

  const rx = 4.3 * scale;
  const ry = 3.1 * scale;
  return `<ellipse data-notehead="normal" cx="${fx}" cy="${fy}" rx="${rx.toFixed(2)}" ry="${ry.toFixed(2)}" transform="rotate(-18 ${fx} ${fy})" fill="${shapeFill}" stroke="#000" stroke-width="1.2"/>`;
}
