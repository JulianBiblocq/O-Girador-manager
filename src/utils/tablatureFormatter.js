/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * O Girador — Utilitaire de formatage et d'export de tablature textuelle.
 * Branché en SSOT sur `sequencer-decoder` : héritage Maître/Esclave, filtrage des dossiers,
 * pas scindés `[s0, s1]`, motifs multi-mesures et signatures binaires/composées.
 */
import { normalizeTimeSig } from './sequencer-decoder/sequencerBarGeometry.js';
import {
  INSTRUMENTS_CATALOG,
  getInstrumentLabel,
  formatStepsSequence,
  resolvePercussionTablatureContext
} from './tablatureDecoderBridge.js';
import { renderTablatureMeasureBlock } from './tablatureMeasureBlockRenderer.js';
import {
  generateAnnexTablature,
  formatTablatureLyricsSection
} from './tablatureAnnexFormatter.js';

export { INSTRUMENTS_CATALOG, getInstrumentLabel, generateAnnexTablature };

function renderBlocksFromEntries({
  trackEntries,
  totalMeasures,
  songSections,
  resolvedTimeSigs,
  resolvedBpms
}) {
  if (trackEntries.length === 0 || totalMeasures <= 0) {
    return '';
  }

  let output = '';
  let hasAnyTrackData = false;
  let currentChunk = [];

  const flushChunk = () => {
    if (currentChunk.length === 0) {
      return;
    }
    const { text, hasTrackData } = renderTablatureMeasureBlock({
      chunkMeasures: currentChunk,
      trackEntries,
      songSections,
      resolvedTimeSigs,
      resolvedBpms
    });
    if (hasTrackData) {
      hasAnyTrackData = true;
      output += text;
    }
    currentChunk = [];
  };

  for (let m = 0; m < totalMeasures; m++) {
    const sectionStart = (songSections || []).find((s) => s.startMeasure === m);
    if (currentChunk.length > 0 && (currentChunk.length === 2 || sectionStart)) {
      flushChunk();
    }
    currentChunk.push(m);
    const sectionEnd = (songSections || []).find((s) => s.endMeasure === m);
    if (sectionEnd) {
      flushChunk();
    }
  }
  flushChunk();

  return hasAnyTrackData ? output : '';
}

/**
 * Génère le corps principal de la tablature textuelle (grille de mesures et de frappes).
 *
 * @param {Array} tracks - Tableau des pistes (brutes ou migrées)
 * @param {number} totalMeasures - Nombre total de mesures
 * @param {Array} [songSections] - Sections musicales du morceau
 * @param {Object|Array} [measureTimeSigs] - Signatures rythmiques par mesure
 * @param {Object|Array} [measureBpms] - Tempos (BPM) par mesure
 * @param {Object} [options] - Contexte optionnel (`baseTimeSig`, `baseBpm`, `version`, `parsedData`)
 * @returns {string} Chaîne de caractères monospace formatée
 */
export const generateTablatureCore = (
  tracks = [],
  totalMeasures = 0,
  songSections = [],
  measureTimeSigs = {},
  measureBpms = {},
  options = {}
) => {
  if (!Array.isArray(tracks) || tracks.length === 0 || totalMeasures <= 0) {
    return '';
  }

  const ctx = resolvePercussionTablatureContext({
    ...(options.parsedData || {}),
    tracks,
    totalMeasures,
    songSections,
    measureTimeSigs,
    measureBpms,
    timeSig: options.baseTimeSig || options.parsedData?.timeSig || '4/4',
    bpm: options.baseBpm || options.parsedData?.bpm || 120,
    version: options.version ?? options.parsedData?.version
  });

  return renderBlocksFromEntries({
    trackEntries: ctx.trackEntries,
    totalMeasures,
    songSections,
    resolvedTimeSigs: ctx.resolvedTimeSigs,
    resolvedBpms: ctx.resolvedBpms
  });
};

/**
 * Fonction maîtresse : formate l'objet décompressé d'un morceau en tablature textuelle complète.
 * Blindée avec repli sécurisé sur chaîne vide en cas de structure anormale ou manquante.
 *
 * @param {Object} parsedData - Données décompressées du Preset ou de la ressource Sequenciador
 * @returns {string} Tablature monospace alignée prête pour affichage ou impression
 */
export function formatPieceTablature(parsedData) {
  if (!parsedData || typeof parsedData !== 'object') {
    return '';
  }

  try {
    const sourceData =
      parsedData.parsedData && typeof parsedData.parsedData === 'object'
        ? parsedData.parsedData
        : parsedData;

    const hasTracks = Array.isArray(sourceData.tracks) && sourceData.tracks.length > 0;
    const hasCircles = Array.isArray(sourceData.circles) && sourceData.circles.length > 0;

    if (hasTracks || hasCircles) {
      const ctx = resolvePercussionTablatureContext(sourceData);
      if (ctx.totalMeasures <= 0) {
        return '';
      }

      const songSections = Array.isArray(sourceData.songSections) ? sourceData.songSections : [];
      const defaultBpm = ctx.migrated?.bpm || 120;
      const defaultSig = normalizeTimeSig(ctx.migrated?.timeSig || sourceData.timeSig || '4/4');
      const title = sourceData.metadata?.toada?.trim() || sourceData.titre || sourceData.name || 'Morceau';

      const headerLines = [`TITRE : ${title.toUpperCase()}`];
      if (sourceData.metadata?.compositor?.trim()) {
        headerLines.push(`COMPOSITEUR : ${sourceData.metadata.compositor.trim()}`);
      }
      if (sourceData.metadata?.ritmo?.trim()) {
        headerLines.push(`RYTHME : ${sourceData.metadata.ritmo.trim()}`);
      }
      headerLines.push(`TEMPO DE BASE : ${defaultBpm} BPM | SIGNATURE : ${defaultSig}`);

      const coreTab = renderBlocksFromEntries({
        trackEntries: ctx.trackEntries,
        totalMeasures: ctx.totalMeasures,
        songSections,
        resolvedTimeSigs: ctx.resolvedTimeSigs,
        resolvedBpms: ctx.resolvedBpms
      });
      if (!coreTab || !coreTab.trim()) {
        return '';
      }

      return [
        `${headerLines.join('\n')}\n\n`,
        coreTab,
        generateAnnexTablature(ctx.allTracks),
        formatTablatureLyricsSection(sourceData.letras),
        '\n(Généré avec O Girador)\n'
      ].join('');
    }

    if (Array.isArray(sourceData.activeSteps) && sourceData.activeSteps.length > 0) {
      const patTitle = sourceData.name || sourceData.titre || 'Motif individuel';
      const stepCount = sourceData.steps || sourceData.activeSteps.length;
      const patternChars = formatStepsSequence(sourceData.activeSteps, stepCount);
      return `TITRE : ${patTitle.toUpperCase()}\n\n[ Motif ]\n| ${patternChars} |\n\n(Généré avec O Girador)\n`;
    }

    return '';
  } catch (err) {
    console.warn('formatPieceTablature - Erreur lors de la génération de la tablature :', err);
    return '';
  }
}
