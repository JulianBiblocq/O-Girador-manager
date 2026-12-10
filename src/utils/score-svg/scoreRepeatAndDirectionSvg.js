/**
 * Gravure SVG des symboles de répétition `%` (1M) et `//` (2M à cheval sur la barre centrale
 * avec repli automatique en `%` lors d'un saut de système), reprises `𝄆 ... 𝄇 ×N`,
 * crochets de Voltas (`1.`, `2.`) et directions de haut de système (sections, BPM, Signes du Mestre).
 * Module pur (0 dépendance React/DOM).
 */
import { escXml } from '../vocal-score/twoStaffSvgPrimitives.js';

/**
 * Planifie l'affichage visuel des répétitions `%` et `//` sur un système.
 * Si une paire `//` est coupée par un saut de système, replie chaque moitié sur `%` (1M).
 */
export function resolveSystemMeasureRepeatPlan(partMeasures = [], sysGlobalIndices = []) {
  const plan = new Array(sysGlobalIndices.length).fill(null);

  for (let i = 0; i < sysGlobalIndices.length; i++) {
    const gIdx = sysGlobalIndices[i];
    const mr = partMeasures[gIdx]?.measureRepeat;
    if (!mr) continue;

    if (mr.slashes === 2) {
      const nextGIdx = i + 1 < sysGlobalIndices.length ? sysGlobalIndices[i + 1] : null;
      const nextMr = nextGIdx !== null ? partMeasures[nextGIdx]?.measureRepeat : null;
      if (
        mr.partIndex === 0 &&
        nextMr?.slashes === 2 &&
        nextMr?.partIndex === 1 &&
        nextMr?.repeatIndex === mr.repeatIndex
      ) {
        plan[i] = { mode: 'two_bar_left', repeatIndex: mr.repeatIndex };
        plan[i + 1] = { mode: 'two_bar_right_blank', repeatIndex: mr.repeatIndex };
        i += 1;
      } else {
        plan[i] = { mode: 'one_bar', repeatIndex: mr.repeatIndex, fallbackFromTwoBar: true };
      }
    } else if (mr.slashes === 1) {
      plan[i] = { mode: 'one_bar', repeatIndex: mr.repeatIndex };
    }
  }
  return plan;
}

/**
 * Dessine le symbole solfégique vectoriel `%` (1 mesure) ou `//` (2 mesures à cheval sur la barre).
 */
export function renderMeasureRepeatGlyphSvg(planItem, mx, mw, centerY) {
  if (!planItem || planItem.mode === 'two_bar_right_blank') return '';
  const cx = planItem.mode === 'two_bar_left' ? mx + mw : mx + mw / 2;
  const count = Number(planItem.repeatIndex || 0);
  let out = '';

  if (planItem.mode === 'two_bar_left') {
    out += `<g data-measure-repeat="2" data-repeat-index="${count}">`;
    out += `<rect x="${(cx - 12).toFixed(2)}" y="${(centerY - 9).toFixed(2)}" width="24" height="18" fill="#fff"/>`;
    out += `<line x1="${(cx - 9).toFixed(2)}" y1="${(centerY + 7).toFixed(2)}" x2="${(cx - 1).toFixed(2)}" y2="${(centerY - 7).toFixed(2)}" stroke="#000" stroke-width="2.2"/>`;
    out += `<line x1="${(cx + 1).toFixed(2)}" y1="${(centerY + 7).toFixed(2)}" x2="${(cx + 9).toFixed(2)}" y2="${(centerY - 7).toFixed(2)}" stroke="#000" stroke-width="2.2"/>`;
    out += `<circle cx="${(cx - 9.5).toFixed(2)}" cy="${(centerY - 3.5).toFixed(2)}" r="1.7" fill="#000"/>`;
    out += `<circle cx="${(cx + 9.5).toFixed(2)}" cy="${(centerY + 3.5).toFixed(2)}" r="1.7" fill="#000"/>`;
  } else {
    out += `<g data-measure-repeat="1" data-repeat-index="${count}">`;
    out += `<line x1="${(cx - 6).toFixed(2)}" y1="${(centerY + 7).toFixed(2)}" x2="${(cx + 6).toFixed(2)}" y2="${(centerY - 7).toFixed(2)}" stroke="#000" stroke-width="2.4"/>`;
    out += `<circle cx="${(cx - 5.5).toFixed(2)}" cy="${(centerY - 4).toFixed(2)}" r="1.7" fill="#000"/>`;
    out += `<circle cx="${(cx + 5.5).toFixed(2)}" cy="${(centerY + 4).toFixed(2)}" r="1.7" fill="#000"/>`;
  }

  if (count >= 2) {
    out += `<text x="${cx.toFixed(2)}" y="${(centerY - 12).toFixed(2)}" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="900" fill="#000">${count}</text>`;
  }
  return `${out}</g>`;
}

/**
 * Dessine les barres de reprise (`𝄆` / `𝄇 ×N`), crochets de Voltas (`1.`, `2.`) et barre finale.
 */
export function renderRepeatBarlinesAndVoltasSvg(meta, mx, mw, topY, bottomY, options = {}) {
  const { isFinalMeasure = false, suppressRightBarlineOnStaves = false } = options;
  let out = '';
  const midY = (topY + bottomY) / 2;

  if (meta?.repeatStart) {
    out += `<g data-repeat-bar="forward">`;
    out += `<line x1="${(mx + 1.5).toFixed(2)}" y1="${topY}" x2="${(mx + 1.5).toFixed(2)}" y2="${bottomY}" stroke="#000" stroke-width="3"/>`;
    out += `<line x1="${(mx + 5.5).toFixed(2)}" y1="${topY}" x2="${(mx + 5.5).toFixed(2)}" y2="${bottomY}" stroke="#000" stroke-width="1"/>`;
    out += `<circle cx="${(mx + 9.5).toFixed(2)}" cy="${(midY - 3.5).toFixed(2)}" r="1.7" fill="#000"/>`;
    out += `<circle cx="${(mx + 9.5).toFixed(2)}" cy="${(midY + 3.5).toFixed(2)}" r="1.7" fill="#000"/>`;
    out += `</g>`;
  }

  const barX = mx + mw;
  if (meta?.repeatEnd) {
    const times = Number(meta.repeatEnd.times || 2);
    out += `<g data-repeat-bar="backward" data-repeat-times="${times}">`;
    out += `<circle cx="${(barX - 9.5).toFixed(2)}" cy="${(midY - 3.5).toFixed(2)}" r="1.7" fill="#000"/>`;
    out += `<circle cx="${(barX - 9.5).toFixed(2)}" cy="${(midY + 3.5).toFixed(2)}" r="1.7" fill="#000"/>`;
    out += `<line x1="${(barX - 5.5).toFixed(2)}" y1="${topY}" x2="${(barX - 5.5).toFixed(2)}" y2="${bottomY}" stroke="#000" stroke-width="1"/>`;
    out += `<line x1="${(barX - 1.5).toFixed(2)}" y1="${topY}" x2="${(barX - 1.5).toFixed(2)}" y2="${bottomY}" stroke="#000" stroke-width="3"/>`;
    if (times >= 2) {
      out += `<text x="${(barX - 2).toFixed(2)}" y="${(topY - 8).toFixed(2)}" text-anchor="end" font-family="monospace" font-size="9.5" font-weight="900" fill="#000">&#215;${times}</text>`;
    }
    out += `</g>`;
  } else if (isFinalMeasure) {
    out += `<line x1="${(barX - 4.5).toFixed(2)}" y1="${topY}" x2="${(barX - 4.5).toFixed(2)}" y2="${bottomY}" stroke="#000" stroke-width="1"/>`;
    out += `<line x1="${(barX - 1).toFixed(2)}" y1="${topY}" x2="${(barX - 1).toFixed(2)}" y2="${bottomY}" stroke="#000" stroke-width="2.8"/>`;
  } else if (!suppressRightBarlineOnStaves) {
    out += `<line x1="${barX.toFixed(2)}" y1="${topY}" x2="${barX.toFixed(2)}" y2="${bottomY}" stroke="#000" stroke-width="1.1"/>`;
  }

  if (meta?.ending) {
    const vy = topY - 22;
    const isClosed = meta.ending.type === 'start_stop' || meta.ending.type === 'stop';
    out += `<g data-volta="${escXml(meta.ending.number)}">`;
    out += `<path d="M${(mx + 2).toFixed(2)},${(vy + 9).toFixed(2)} L${(mx + 2).toFixed(2)},${vy.toFixed(2)} L${(barX - 2).toFixed(2)},${vy.toFixed(2)}${isClosed ? ` L${(barX - 2).toFixed(2)},${(vy + 9).toFixed(2)}` : ''}" fill="none" stroke="#000" stroke-width="1.1"/>`;
    out += `<text x="${(mx + 6).toFixed(2)}" y="${(vy + 9).toFixed(2)}" font-family="monospace" font-size="8.5" font-weight="900" fill="#000">${escXml(meta.ending.number)}.</text>`;
    out += `</g>`;
  }
  return out;
}

/**
 * Dessine les indications globales en haut du système uniquement (numéro de mesure, section,
 * changement de BPM, Signes du Mestre et accords vocaux).
 */
export function renderTopSystemDirectionsSvg(meta, prevMeta, mx, mw, topY, options = {}) {
  const { isVeryFirstMeasure = false } = options;
  let out = '';
  const mLabel = meta.isPickup ? 'Ana.' : `M${meta.measureNumber}${meta.isUnison ? ' (Unisson)' : ''}`;
  out += `<text x="${(mx + 3).toFixed(2)}" y="${(topY - 8).toFixed(2)}" font-family="monospace" font-size="8.5" font-weight="700" fill="#000">${escXml(mLabel)}</text>`;

  let cursorX = mx + (meta.isPickup ? 32 : (meta.isUnison ? 82 : 28));
  if (meta.sectionName) {
    const label = String(meta.sectionName).trim();
    const boxW = Math.min(mw - 24, Math.max(36, label.length * 6.1 + 10));
    out += `<g data-section="${escXml(label)}"><rect x="${cursorX.toFixed(2)}" y="${(topY - 30).toFixed(2)}" width="${boxW.toFixed(2)}" height="13" rx="2" fill="#fff" stroke="#000" stroke-width="1"/><text x="${(cursorX + boxW / 2).toFixed(2)}" y="${(topY - 20.5).toFixed(2)}" text-anchor="middle" font-family="monospace" font-size="8" font-weight="900" fill="#000">${escXml(label)}</text></g>`;
    cursorX += boxW + 6;
  }

  if (!isVeryFirstMeasure && prevMeta && meta.bpm && meta.bpm !== prevMeta.bpm) {
    const isComp = meta.beatType === 8 && meta.beats % 3 === 0;
    out += `<text data-bpm-change="${meta.bpm}" x="${cursorX.toFixed(2)}" y="${(topY - 20).toFixed(2)}" font-family="monospace" font-size="8.5" font-weight="900" fill="#000">&#9833;${isComp ? '.' : ''} = ${meta.bpm}</text>`;
    cursorX += 56;
  }

  for (const sig of meta.signals || []) {
    const badge = String(sig.name || sig.signalId || '').trim();
    if (!badge) continue;
    const bw = Math.min(mw - 10, badge.length * 5.6 + 10);
    out += `<g data-mestre-signal="${escXml(badge)}"><rect x="${cursorX.toFixed(2)}" y="${(topY - 30).toFixed(2)}" width="${bw.toFixed(2)}" height="13" rx="6" fill="#000"/><text x="${(cursorX + bw / 2).toFixed(2)}" y="${(topY - 20.5).toFixed(2)}" text-anchor="middle" font-family="monospace" font-size="7.5" font-weight="900" fill="#fff">${escXml(badge)}</text></g>`;
    cursorX += bw + 4;
  }

  for (const ch of meta.chords || []) {
    const cx = mx + 10 + ((ch.beat - 1) / Math.max(1, meta.beats || 4)) * Math.max(20, mw - 18);
    out += `<text x="${cx.toFixed(2)}" y="${(topY - 18).toFixed(2)}" font-family="monospace" font-size="9.5" font-weight="900" fill="#000">${escXml(ch.symbol)}</text>`;
  }
  return out;
}
