/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * O Girador — Formatage de l'annexe des variations et des paroles de la tablature textuelle.
 */
import { isPlayableTrack } from './sequencer-decoder/sequencerMasterResolver.js';
import { formatStepsSequence, getInstrumentLabel } from './tablatureDecoderBridge.js';

const EXCLUDED_ANNEX_IDS = new Set(['apito', 'puxador', 'coro', 'toada']);

function isEligibleAnnexTrack(track) {
  if (!isPlayableTrack(track)) {
    return false;
  }
  if (track.family === 'voice' || track.family === 'apito' || track.type === 'voice') {
    return false;
  }
  return !EXCLUDED_ANNEX_IDS.has(String(track.instrumentId || '').toLowerCase());
}

/**
 * Génère l'annexe textuelle des variations pour les motifs percussifs disposant de variations.
 *
 * @param {Array} tracks - Tableau des pistes
 * @returns {string} Annexe formatée ou chaîne vide
 */
export const generateAnnexTablature = (tracks = []) => {
  if (!Array.isArray(tracks) || tracks.length === 0) {
    return '';
  }

  let annexOutput = '';
  let hasAnyVariation = false;

  tracks.forEach((track) => {
    if (!isEligibleAnnexTrack(track)) {
      return;
    }

    const patternsWithVars = (track.patterns || []).filter(
      (p) => Array.isArray(p?.variations) && p.variations.length > 0
    );

    if (patternsWithVars.length === 0) {
      return;
    }

    if (!hasAnyVariation) {
      annexOutput += '\n========================================\n';
      annexOutput += 'ANNEXE : LEXIQUE DES VARIATIONS\n';
      annexOutput += '========================================\n\n';
      hasAnyVariation = true;
    }

    const instLabel = getInstrumentLabel(track, true);
    annexOutput += `[ ${instLabel} ]\n`;

    patternsWithVars.forEach((p) => {
      const patName = p.name || `Pattern ${p.id || ''}`;
      annexOutput += `  ${patName}\n`;

      const stepCount = p.steps || (p.activeSteps ? p.activeSteps.length : 16);
      const baseLabel = '[Base]'.padEnd(35, ' ');
      annexOutput += `    ${baseLabel} | ${formatStepsSequence(p.activeSteps, stepCount)}\n`;

      p.variations.forEach((v) => {
        const desc = v.playFirstTimeOnly
          ? `${v.name || 'Variation'} - (Levée / 1ère fois uniquement)`
          : `${v.name || 'Variation'} - ${v.probability ?? 100}%`;
        const varLabel = `[${desc}]`.padEnd(35, ' ');
        const varSteps = Array.isArray(v.steps) ? v.steps : (v.activeSteps || []);
        annexOutput += `    ${varLabel} | ${formatStepsSequence(varSteps, stepCount)}\n`;
      });

      annexOutput += '\n';
    });
  });

  return annexOutput;
};

/**
 * Formate la section des paroles / letras de la tablature si présente.
 *
 * @param {string} letras - Paroles brutes du morceau
 * @returns {string} Section formatée ou chaîne vide
 */
export const formatTablatureLyricsSection = (letras) => {
  if (!letras || typeof letras !== 'string' || !letras.trim()) {
    return '';
  }
  return `\n--- PAROLES / LETRAS ---\n${letras.trim()}\n`;
};
