/**
 * Gravure SVG des hampes, ligatures (`beams`), crochets isolés, liaisons de tenue (`tie`),
 * crochets de tuplages (`┌ 3 ┐`, `┌ 6 ┐`) et soufflets dynamiques (`crescendo` / `diminuendo`).
 * Module pur (0 dépendance React/DOM).
 */

const BEAM_DEPTH = { eighth: 1, '16th': 2, '32nd': 3, '64th': 4 };

function renderSingleFlagSvg(stemX, tipY, figureType, stemDir) {
  const depth = BEAM_DEPTH[figureType] || 0;
  const sign = stemDir === 'up' ? 1 : -1;
  let out = '';
  for (let d = 0; d < depth; d++) {
    const y0 = tipY + d * 4.2 * sign;
    out += `<path d="M${stemX.toFixed(2)},${y0.toFixed(2)} Q${(stemX + 7).toFixed(2)},${(y0 + 5 * sign).toFixed(2)} ${(stemX + 4.2).toFixed(2)},${(y0 + 10.5 * sign).toFixed(2)}" fill="none" stroke="#000" stroke-width="1.35"/>`;
  }
  return out;
}

/**
 * Dessine les hampes et ligatures continues par temps selon l'orientation canonique du pupitre.
 */
export function renderPercussionBeamsAndFlagsSvg(coords = [], staffLines = 1, lineY = 0, defaultStem = 'down') {
  let out = '';
  const groups = [];
  let curGroup = [];

  for (const c of coords) {
    const n = c.note;
    if (n.isRest || n.figureType === 'whole') continue;
    const hasBeams = Array.isArray(n.beams) && n.beams.length > 0;
    if (hasBeams) {
      curGroup.push(c);
      if (n.beams[0]?.value === 'end') {
        groups.push(curGroup);
        curGroup = [];
      }
    } else {
      if (curGroup.length > 0) {
        groups.push(curGroup);
        curGroup = [];
      }
      const stemDir = n.stem || defaultStem || 'down';
      const tipY = stemDir === 'up'
        ? (staffLines === 1 ? Math.min(lineY - 25, c.y - 20) : c.y - 23)
        : (staffLines === 1 ? Math.max(lineY + 25, c.y + 20) : c.y + 23);
      out += `<line x1="${c.stemX.toFixed(2)}" y1="${c.y.toFixed(2)}" x2="${c.stemX.toFixed(2)}" y2="${tipY.toFixed(2)}" stroke="#000" stroke-width="1.2"/>`;
      out += renderSingleFlagSvg(c.stemX, tipY, n.figureType, stemDir);
    }
  }
  if (curGroup.length > 0) groups.push(curGroup);

  for (const grp of groups) {
    if (grp.length < 2) continue;
    const stemDir = grp[0].note.stem || defaultStem || 'down';
    const commonTipY = stemDir === 'up'
      ? (staffLines === 1 ? Math.min(lineY - 26, Math.min(...grp.map((c) => c.y)) - 20) : Math.min(...grp.map((c) => c.y)) - 22)
      : (staffLines === 1 ? Math.max(lineY + 26, Math.max(...grp.map((c) => c.y)) + 20) : Math.max(...grp.map((c) => c.y)) + 22);

    for (const c of grp) {
      out += `<line x1="${c.stemX.toFixed(2)}" y1="${c.y.toFixed(2)}" x2="${c.stemX.toFixed(2)}" y2="${commonTipY.toFixed(2)}" stroke="#000" stroke-width="1.2"/>`;
    }

    const maxDepth = Math.max(...grp.map((c) => BEAM_DEPTH[c.note.figureType] || 1));
    const stepSign = stemDir === 'up' ? 1 : -1;
    for (let lvl = 1; lvl <= maxDepth; lvl++) {
      const yBeam = commonTipY + (lvl - 1) * 4 * stepSign;
      let segStart = null;
      for (let i = 0; i < grp.length; i++) {
        const depth = BEAM_DEPTH[grp[i].note.figureType] || 0;
        const nextDepth = i + 1 < grp.length ? (BEAM_DEPTH[grp[i + 1].note.figureType] || 0) : 0;
        if (depth >= lvl && segStart === null) segStart = i;
        if (segStart !== null && nextDepth < lvl) {
          if (i > segStart) {
            out += `<line x1="${grp[segStart].stemX.toFixed(2)}" y1="${yBeam.toFixed(2)}" x2="${grp[i].stemX.toFixed(2)}" y2="${yBeam.toFixed(2)}" stroke="#000" stroke-width="2.5"/>`;
          } else {
            const hx = grp[i].stemX;
            const dir = i === 0 ? 7 : -7;
            out += `<line x1="${hx.toFixed(2)}" y1="${yBeam.toFixed(2)}" x2="${(hx + dir).toFixed(2)}" y2="${yBeam.toFixed(2)}" stroke="#000" stroke-width="2.3"/>`;
          }
          segStart = null;
        }
      }
    }
  }
  return out;
}

/**
 * Dessine les liaisons de tenue (`tie`), crochets de tuplages et soufflets (`crescendo`/`diminuendo`).
 */
export function renderPercussionTiesTupletsWedgesSvg(coords = [], mx = 0, mw = 200, staffTopY = 0, staffBottomY = 0, wedgeState = null) {
  let out = '';
  const state = wedgeState || { kind: null };

  for (let i = 0; i < coords.length; i++) {
    const c = coords[i];
    const n = c.note;
    const nx = coords[i + 1];

    if (!n.isRest && n.tieStart) {
      const x2 = nx ? nx.x : mx + mw - 3;
      const arcY = c.y - 5;
      out += `<path d="M${(c.x + 3).toFixed(2)},${arcY.toFixed(2)} Q${((c.x + x2) / 2).toFixed(2)},${(arcY - 7).toFixed(2)} ${(x2 - 3).toFixed(2)},${arcY.toFixed(2)}" fill="none" stroke="#000" stroke-width="1.15"/>`;
    }

    if (n.tuplet?.start) {
      let endIdx = i;
      for (let j = i + 1; j < coords.length; j++) {
        endIdx = j;
        if (coords[j].note.tuplet?.stop) break;
      }
      const endC = coords[endIdx] || c;
      const ty = staffTopY - 12;
      out += `<path d="M${(c.x - 4).toFixed(2)},${(ty + 4).toFixed(2)} L${(c.x - 4).toFixed(2)},${ty.toFixed(2)} L${(endC.x + 4).toFixed(2)},${ty.toFixed(2)} L${(endC.x + 4).toFixed(2)},${(ty + 4).toFixed(2)}" fill="none" stroke="#000" stroke-width="0.95"/>`;
      out += `<text data-tuplet="${n.tuplet.actual}" x="${((c.x + endC.x) / 2).toFixed(2)}" y="${(ty - 1.5).toFixed(2)}" text-anchor="middle" font-family="monospace" font-size="8" font-weight="900" fill="#000">${n.tuplet.actual}</text>`;
    }

    if (n.wedgeStop && state.kind) {
      state.kind = null;
    }
    if (n.wedgeStart) {
      state.kind = n.wedgeStart;
      let endX = mx + mw - 4;
      for (let j = i + 1; j < coords.length; j++) {
        if (coords[j].note.wedgeStop) {
          endX = coords[j].x;
          break;
        }
      }
      const wy = staffBottomY + (staffBottomY > staffTopY ? 25 : 15);
      if (n.wedgeStart === 'crescendo') {
        out += `<path data-wedge="crescendo" d="M${endX.toFixed(2)},${(wy - 3.5).toFixed(2)} L${c.x.toFixed(2)},${wy.toFixed(2)} L${endX.toFixed(2)},${(wy + 3.5).toFixed(2)}" fill="none" stroke="#000" stroke-width="1"/>`;
      } else {
        out += `<path data-wedge="diminuendo" d="M${c.x.toFixed(2)},${(wy - 3.5).toFixed(2)} L${endX.toFixed(2)},${wy.toFixed(2)} L${c.x.toFixed(2)},${(wy + 3.5).toFixed(2)}" fill="none" stroke="#000" stroke-width="1"/>`;
      }
    }
  }
  return out;
}
