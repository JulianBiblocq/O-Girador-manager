/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * O Girador — Rendu d'un bloc de mesures monospace pour la tablature textuelle
 * aligné en SSOT sur `sequencer-decoder` (pas scindés `[s0, s1]`, multi-mesures,
 * signatures binaires/composées et alignement vertical strict des barres `|`).
 */
import {
  getMeasureGeometry,
  resolveBarSliceConfig
} from './sequencer-decoder/sequencerBarGeometry.js';
import {
  getInstrumentLabel,
  formatTablatureStepToken
} from './tablatureDecoderBridge.js';

function extractTrackMeasureTokens(exec, geometry) {
  if (!exec?.pattern || !Array.isArray(exec.activeSteps)) {
    return null;
  }
  const { stepOffset, barBeatResolutions } = resolveBarSliceConfig(exec, geometry);
  const stepCount = barBeatResolutions.reduce((sum, n) => sum + n, 0);
  const tokens = [];
  for (let s = 0; s < stepCount; s++) {
    tokens.push(formatTablatureStepToken(exec.activeSteps[stepOffset + s]));
  }
  return tokens;
}

function buildMeasureLayouts(chunkMeasures, displayedRows, resolvedTimeSigs) {
  return chunkMeasures.map((m, mIdx) => {
    const geometry = getMeasureGeometry(resolvedTimeSigs[m]);
    const activeTokenArrays = displayedRows.map((row) => row.measureTokens[mIdx]).filter(Boolean);
    const stepCount = activeTokenArrays.length > 0
      ? Math.max(...activeTokenArrays.map((arr) => arr.length))
      : geometry.nominalBarSteps;
    const colWidths = Array(stepCount).fill(1);

    for (const tokens of activeTokenArrays) {
      for (let s = 0; s < tokens.length; s++) {
        colWidths[s] = Math.max(colWidths[s], tokens[s].length);
      }
    }

    const visualWidth = colWidths.reduce((sum, w) => sum + w, 0) + Math.max(0, stepCount - 1);
    return { colWidths, visualWidth };
  });
}

function buildBpmHeaderLine(chunkMeasures, layouts, resolvedTimeSigs, resolvedBpms, prefixLen, leftBarLen) {
  let bpmLine = ''.padStart(prefixLen + leftBarLen, ' ');

  chunkMeasures.forEach((m, idx) => {
    const prevBpm = m === 0 ? null : resolvedBpms[m - 1];
    const currBpm = resolvedBpms[m];

    let bpmStr = '';
    if (m === 0 || currBpm !== prevBpm) {
      if (prevBpm !== null && currBpm > prevBpm) {
        bpmStr = `${currBpm}BPM ↑`;
      } else if (prevBpm !== null && currBpm < prevBpm) {
        bpmStr = `${currBpm}BPM ↓`;
      } else {
        bpmStr = `${currBpm}BPM`;
      }
    }

    bpmLine += bpmStr.padEnd(layouts[idx].visualWidth, ' ');

    if (idx < chunkMeasures.length - 1) {
      const nextSig = resolvedTimeSigs[chunkMeasures[idx + 1]];
      if (resolvedTimeSigs[m] !== nextSig) {
        bpmLine += ' '.repeat(` | ${nextSig} | `.length);
      } else {
        bpmLine += '   ';
      }
    }
  });

  return bpmLine;
}

/**
 * Rend un bloc contigu de mesures avec alignement vertical strict des colonnes et des barres `|`.
 *
 * @param {Object} params - Paramètres de rendu du bloc
 * @returns {{ text: string, hasTrackData: boolean }} Texte du bloc et drapeau de présence de données
 */
export function renderTablatureMeasureBlock({
  chunkMeasures,
  trackEntries,
  songSections,
  resolvedTimeSigs,
  resolvedBpms
}) {
  if (!Array.isArray(chunkMeasures) || chunkMeasures.length === 0) {
    return { text: '', hasTrackData: false };
  }

  const displayedRows = [];
  for (const entry of trackEntries) {
    const measureTokens = chunkMeasures.map((m) =>
      extractTrackMeasureTokens(entry.sequence[m], getMeasureGeometry(resolvedTimeSigs[m]))
    );
    if (measureTokens.some(Boolean)) {
      displayedRows.push({ track: entry.track, measureTokens });
    }
  }

  if (displayedRows.length === 0) {
    return { text: '', hasTrackData: false };
  }

  const startM = chunkMeasures[0];
  const endM = chunkMeasures[chunkMeasures.length - 1];
  const sectionStart = (songSections || []).find((s) => s.startMeasure === startM);
  const header = sectionStart?.name
    ? `[ ${sectionStart.name} ]`
    : chunkMeasures.length === 1
      ? `--- Mesure ${startM + 1} ---`
      : `--- Mesures ${startM + 1} à ${endM + 1} ---`;

  const layouts = buildMeasureLayouts(chunkMeasures, displayedRows, resolvedTimeSigs);
  const leftBar = '| ';
  const rightBar = ' |';
  const prefixLen = 15 + 1 + 4 + 1;
  const bpmLine = buildBpmHeaderLine(
    chunkMeasures,
    layouts,
    resolvedTimeSigs,
    resolvedBpms,
    prefixLen,
    leftBar.length
  );

  let chunkOutput = `${header}\n`;
  if (bpmLine.trim().length > 0) {
    chunkOutput += `${bpmLine}\n`;
  }

  const isFirstBlock = startM === 0;
  const initialSig = resolvedTimeSigs[startM] || '4/4';

  for (const row of displayedRows) {
    let trackStr = '';
    chunkMeasures.forEach((m, idx) => {
      const tokens = row.measureTokens[idx];
      const { colWidths, visualWidth } = layouts[idx];
      if (tokens) {
        const formatted = tokens.map((tok, s) => tok.padEnd(colWidths[s] || 1, ' ')).join(' ');
        trackStr += formatted + ' '.repeat(Math.max(0, visualWidth - formatted.length));
      } else {
        trackStr += ' '.repeat(visualWidth);
      }

      if (idx < chunkMeasures.length - 1) {
        const nextSig = resolvedTimeSigs[chunkMeasures[idx + 1]];
        trackStr += resolvedTimeSigs[m] !== nextSig ? ` | ${nextSig} | ` : ' | ';
      }
    });

    const safeInstLabel = getInstrumentLabel(row.track, isFirstBlock).substring(0, 15).padEnd(15, ' ');
    const safeSig = String(initialSig).padStart(4, ' ');
    chunkOutput += `${safeInstLabel} ${safeSig} ${leftBar}${trackStr}${rightBar}\n`;
  }

  return { text: `${chunkOutput}\n`, hasTrackData: true };
}
