/**
 * Ré-export de compatibilité du moteur du Conducteur à trous vers signalTimelineUtils (< 20 lignes).
 * Référence i18n : pedagogy.engine.signalPrefix
 */

export {
  DEFAULT_MESTRE_SIGNALS,
  shuffleArray,
  resolveSignalImage,
  buildCompactTimelineSegments,
  buildSignalTimelineChallenge,
  extractConductorChallenge
} from './signalTimelineUtils.js';
