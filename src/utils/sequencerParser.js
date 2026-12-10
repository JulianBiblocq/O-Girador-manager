/**
 * Parseur pour extraire les métadonnées pédagogiques depuis le JSON de Sequenciador.
 * Utilisé par le module Défis (Élève) et le Fallback Mestre.
 */
import { detectAlfaiaSticks } from './alfaiaEquipmentResolver.js';

export { detectAlfaiaSticks };

/**
 * Analyse la structure JSON d'une séquence pour extraire les baguettes, l'unisson des alfaias,
 * la liste dédoublonnée des instruments présents et les motifs de pas disponibles.
 *
 * @param {Object|null} jsonData - Données JSON de la séquence Sequenciador
 * @returns {{ baguettes: string|null, unisonAlfaias: boolean|null, instrumentsPresents?: Array<string>, patterns?: Array<Object> }}
 */
export const parseSequencerJson = (jsonData) => {
  if (!jsonData) return { baguettes: null, unisonAlfaias: null };

  let baguettes = null;
  let unisonAlfaias = null;

  // 1. Analyse de la section info (prioritaire si explicitement définie)
  if (jsonData.info) {
    if (jsonData.info.baguettes) {
      baguettes = jsonData.info.baguettes;
    }
    if (jsonData.info.unisonAlfaias !== undefined) {
      unisonAlfaias = Boolean(jsonData.info.unisonAlfaias);
    }
  }

  // 2. Détection automatique du matériel (Bacalhau), instruments présents et patterns rythmiques
  let instrumentsPresents = [];
  let patterns = [];

  if (Array.isArray(jsonData.tracks)) {
    const instrumentsSet = new Set();
    let hasBacalhau = false;

    jsonData.tracks.forEach((track) => {
      const trackName = (track.name || track.instrument || '').trim();
      if (trackName.toLowerCase().includes('bacalhau')) {
        hasBacalhau = true;
      }

      if (trackName) {
        // Nettoie les suffixes numériques (ex. "Alfaia 1", "Caixa 2" -> "Alfaia", "Caixa")
        let cleanName = trackName.replace(/\s+\d+$/, '').trim();
        cleanName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1).toLowerCase();
        instrumentsSet.add(cleanName);

        if (Array.isArray(track.steps) && track.steps.length > 0) {
          patterns.push({
            instrumentName: trackName,
            cleanName,
            steps: track.steps
          });
        }
      }
    });

    instrumentsPresents = Array.from(instrumentsSet);

    if (hasBacalhau && !baguettes) {
      baguettes = '1 grosse baguette + 1 bacalhau';
    } else if (!baguettes) {
      const sticksCheck = detectAlfaiaSticks(jsonData);
      if (sticksCheck.hasBacalhau) {
        baguettes = '1 grosse mailloche + 1 bacalhau';
      }
    }
  }

  return { baguettes, unisonAlfaias, instrumentsPresents, patterns };
};
