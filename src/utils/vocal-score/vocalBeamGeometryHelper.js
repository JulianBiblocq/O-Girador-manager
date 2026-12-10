/**
 * Calcul géométrique pur des hampes et ligatures vocales (croches, doubles et triples-croches) :
 * direction unifiée par groupe, droite primaire bornée avec dégagement minimal, hampes étirées
 * exactement sur `yPrimary(x)` et barres secondaires strictement parallèles.
 * Module pur (0 dépendance React/DOM).
 */

const BEAM_DEPTH = { eighth: 1, '16th': 2, '32nd': 3 };

function renderSingleStemAndFlags(c) {
  const stemX = c.stemX.toFixed(2);
  const y0 = c.y.toFixed(2);
  const tipY = c.stemTipY.toFixed(2);
  let out = `<line data-vocal-stem="true" x1="${stemX}" y1="${y0}" x2="${stemX}" y2="${tipY}" stroke="#000" stroke-width="1.2"/>`;
  const depth = BEAM_DEPTH[c.fig.figureType] || 0;
  const dir = c.stemUp ? 1 : -1;
  for (let d = 0; d < depth; d++) {
    const fy = c.stemTipY + d * 4 * dir;
    out += `<path d="M${stemX},${fy.toFixed(2)} Q${(c.stemX + 7).toFixed(2)},${(fy + 5 * dir).toFixed(2)} ${(c.stemX + 4).toFixed(2)},${(fy + 11 * dir).toFixed(2)}" fill="none" stroke="#000" stroke-width="1.35"/>`;
  }
  return out;
}

function computeGroupBeamLine(grp, groupStemUp) {
  const xStart = grp[0].stemX;
  const xEnd = grp[grp.length - 1].stemX;
  const dx = Math.max(1, xEnd - xStart);
  const rawStartY = groupStemUp ? grp[0].y - 23 : grp[0].y + 23;
  const rawEndY = groupStemUp ? grp[grp.length - 1].y - 23 : grp[grp.length - 1].y + 23;

  const maxDelta = Math.min(10, dx * 0.28);
  const clampedDelta = Math.max(-maxDelta, Math.min(maxDelta, rawEndY - rawStartY));
  const midY = (rawStartY + rawEndY) / 2;
  let yStart = midY - clampedDelta / 2;
  let yEnd = midY + clampedDelta / 2;

  const maxDepth = Math.max(...grp.map((c) => BEAM_DEPTH[c.fig.figureType] || 1));
  const minStemLen = maxDepth >= 2 ? 20 : 17;
  const rawLine = (x) => yStart + ((x - xStart) / dx) * (yEnd - yStart);

  const shift = groupStemUp
    ? Math.min(0, ...grp.map((c) => (c.y - minStemLen) - rawLine(c.stemX)))
    : Math.max(0, ...grp.map((c) => (c.y + minStemLen) - rawLine(c.stemX)));
  yStart += shift;
  yEnd += shift;

  return {
    xStart,
    xEnd,
    yStart,
    yEnd,
    maxDepth,
    yPrimary: (x) => yStart + ((x - xStart) / dx) * (yEnd - yStart),
  };
}

function resolveHookDirection(grp, idx) {
  if (idx === 0) return { dir: 1, neighborX: grp[1].stemX };
  if (idx === grp.length - 1) return { dir: -1, neighborX: grp[idx - 1].stemX };
  const dLeft = Math.abs(grp[idx].stemX - grp[idx - 1].stemX);
  const dRight = Math.abs(grp[idx + 1].stemX - grp[idx].stemX);
  return dRight <= dLeft
    ? { dir: 1, neighborX: grp[idx + 1].stemX }
    : { dir: -1, neighborX: grp[idx - 1].stemX };
}

function renderBeamGroupSvg(grp) {
  const avgPos = grp.reduce((acc, c) => acc + (c.pos ?? 4), 0) / grp.length;
  const groupStemUp = avgPos < 4;
  for (const c of grp) {
    c.stemUp = groupStemUp;
    c.stemX = groupStemUp ? c.x + 4 : c.x - 4;
  }

  const line = computeGroupBeamLine(grp, groupStemUp);
  let out = '';

  for (const c of grp) {
    c.stemTipY = line.yPrimary(c.stemX);
    out += `<line data-vocal-stem="true" x1="${c.stemX.toFixed(2)}" y1="${c.y.toFixed(2)}" x2="${c.stemX.toFixed(2)}" y2="${c.stemTipY.toFixed(2)}" stroke="#000" stroke-width="1.2"/>`;
  }

  out += `<line data-vocal-beam="1" x1="${line.xStart.toFixed(2)}" y1="${line.yStart.toFixed(2)}" x2="${line.xEnd.toFixed(2)}" y2="${line.yEnd.toFixed(2)}" stroke="#000" stroke-width="2.6"/>`;

  const beamStepDir = groupStemUp ? 4 : -4;
  for (let lvl = 2; lvl <= line.maxDepth; lvl++) {
    const dy = (lvl - 1) * beamStepDir;
    let segStart = null;
    for (let i = 0; i < grp.length; i++) {
      const depth = BEAM_DEPTH[grp[i].fig.figureType] || 0;
      const nextDepth = i + 1 < grp.length ? (BEAM_DEPTH[grp[i + 1].fig.figureType] || 0) : 0;
      if (depth >= lvl && segStart === null) segStart = i;
      if (segStart !== null && nextDepth < lvl) {
        if (i > segStart) {
          const x1 = grp[segStart].stemX;
          const x2 = grp[i].stemX;
          const y1 = line.yPrimary(x1) + dy;
          const y2 = line.yPrimary(x2) + dy;
          out += `<line data-vocal-beam="${lvl}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#000" stroke-width="2.2"/>`;
        } else {
          const { dir, neighborX } = resolveHookDirection(grp, i);
          const hookLen = Math.min(7, Math.max(3.5, Math.abs(neighborX - grp[i].stemX) * 0.45));
          const x1 = grp[i].stemX;
          const x2 = x1 + dir * hookLen;
          const y1 = line.yPrimary(x1) + dy;
          const y2 = line.yPrimary(x2) + dy;
          out += `<line data-vocal-beam="${lvl}" data-vocal-beam-hook="true" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="#000" stroke-width="2.2"/>`;
        }
        segStart = null;
      }
    }
  }
  return out;
}

/**
 * Dessine les hampes simples, crochets isolés et ligatures vocales parallèles pour une mesure.
 */
export function renderVocalStemsAndBeamsSvg(coords = []) {
  let out = '';
  const byBeat = new Map();

  for (const c of coords) {
    if (c.fig.isRest || c.fig.figureType === 'whole') continue;
    if (c.fig.beamGroupId === null || c.fig.beamGroupId === undefined) {
      out += renderSingleStemAndFlags(c);
    } else {
      const arr = byBeat.get(c.fig.beamGroupId) || [];
      arr.push(c);
      byBeat.set(c.fig.beamGroupId, arr);
    }
  }

  for (const grp of byBeat.values()) {
    if (grp.length === 1) {
      out += renderSingleStemAndFlags(grp[0]);
    } else if (grp.length >= 2) {
      out += renderBeamGroupSvg(grp);
    }
  }
  return out;
}
