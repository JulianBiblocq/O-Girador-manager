// Utilitaires purs du pupitre Répertoire : synthèse des ressources et ré-export du confort.
import { isCantadorValidated } from './repertoireMatcher.js';
import { resolvePieceTrainings } from './resolvePieceTrainings.js';
import { resolveRepertoireVocalFlags } from './repertoireCantadorUrl.js';
import { groupVideosByFamily } from './repertoireVideoUtils.js';

export {
  COMFORT_OPTIONS,
  normalizeComfortLevel,
  getComfortOption
} from './repertoireComfortUtils.js';

/**
 * Compte les vidéos uniques présentes dans les blocs regroupés par famille de pupitres.
 */
function countUniqueVideos(videoBlocks) {
  const seen = new Set();
  (videoBlocks || []).forEach((block) => {
    (block.videos || []).forEach((vid) => {
      const key = (vid.url || '').trim() || vid.id;
      if (key) seen.add(key);
    });
  });
  return seen.size;
}

/**
 * Calcule de manière centralisée toutes les ressources disponibles pour un morceau résolu.
 * Sert de source unique de vérité pour la liste, l'en-tête et les 3 tiroirs exclusifs.
 *
 * @param {Object|null} piece - Morceau résolu par resolvePieceLiveTechnicalData
 * @param {Object} [options] - Contexte d'affichage
 * @param {Array} [options.trainings=[]] - Liste des entraînements du groupe
 * @param {'member'|'mestre'} [options.mode='member'] - Mode de vue actif
 * @param {boolean} [options.hasExtraSupports=false] - Présence d'actions additionnelles dans Supports
 * @returns {Object} Synthèse booléenne et métadonnées dérivées
 */
export function computePieceResourceSummary(
  piece,
  { trainings = [], mode = 'member', hasExtraSupports = false, canCreateChoreo = false } = {}
) {
  const safePiece = piece || {};
  const isMestre = mode === 'mestre';
  const toada = safePiece.activeToada || null;
  const hasToadaContent = Boolean(
    toada && (
      toada.parolesOriginales?.trim() ||
      toada.rawTxtCode?.trim() ||
      toada.paroles?.trim() ||
      toada.texte?.trim() ||
      toada.strophes?.length ||
      toada.titre?.trim()
    )
  );
  const hasToada = Boolean(safePiece.toadaDocId || safePiece.hasToada || hasToadaContent);

  const audioUrl = safePiece.activeAudioUrl || safePiece.audioUrl || null;
  const hasStandaloneAudio = !hasToada && Boolean(audioUrl);
  const hasTablature = Boolean(safePiece.hasTablature);

  const vocalFlags = resolveRepertoireVocalFlags(piece, toada, isMestre);
  const isCantadorValid =
    isCantadorValidated(piece, safePiece.activeCantadorPack) || isCantadorValidated(toada);
  const hasScore = Boolean(
    vocalFlags.hasScoreSource || isCantadorValid || safePiece.hasPercussionScore
  );
  const hasCantadorAction = isMestre ? vocalFlags.hasAnyVocalLink : isCantadorValid;

  const hasSignals = Boolean(
    safePiece.sinaisDoMestre?.length > 0 ||
    safePiece.activeSinaisDoMestre?.length > 0 ||
    safePiece.signalIds?.length > 0
  );

  const cultureDocs =
    Array.isArray(safePiece.activeCultureDocs) && safePiece.activeCultureDocs.length > 0
      ? safePiece.activeCultureDocs
      : (safePiece.activeCultureDoc ? [safePiece.activeCultureDoc] : []);
  const hasCulture = Boolean(
    cultureDocs.length > 0 ||
    safePiece.cultureDocIds?.length > 0 ||
    safePiece.cultureDocId
  );

  const hasSequencer = Boolean(safePiece.sequenceurId || safePiece.hasSequencer);
  const pieceTrainings = piece ? resolvePieceTrainings(piece, trainings) : [];
  const choreoId = safePiece.dancadorChoreoId || safePiece.activeChoreography?.id || '';
  const hasChoreo = Boolean(choreoId);

  const defaultVideoUrl = safePiece.videoUrl || safePiece.activeVideoUrl || safePiece.youtubeUrl || '';
  const videoBlocks = piece ? groupVideosByFamily(safePiece.videos, defaultVideoUrl) : [];
  const videosCount = countUniqueVideos(videoBlocks);
  const hasVideos = videoBlocks.length > 0;

  const hasSupports = Boolean(
    piece && (
      hasToada ||
      hasStandaloneAudio ||
      hasTablature ||
      hasScore ||
      hasSignals ||
      hasCulture ||
      hasExtraSupports
    )
  );

  const hasTrain = Boolean(
    piece && (
      hasToada ||
      hasSequencer ||
      pieceTrainings.length > 0 ||
      hasCantadorAction ||
      hasChoreo ||
      canCreateChoreo
    )
  );

  const defaultDrawer = hasVideos ? 'videos' : hasSupports ? 'supports' : hasTrain ? 'train' : null;

  return {
    hasToada,
    audioUrl,
    hasStandaloneAudio,
    hasTablature,
    hasScore,
    hasSignals,
    cultureDocs,
    hasCulture,
    hasSequencer,
    pieceTrainings,
    hasCantadorAction,
    choreoId,
    hasChoreo,
    videoBlocks,
    videosCount,
    hasVideos,
    hasSupports,
    hasTrain,
    defaultDrawer
  };
}
