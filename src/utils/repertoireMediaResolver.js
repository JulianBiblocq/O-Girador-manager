/**
 * Résolution pure des médias, signaux du Mestre, détection percussive, tempo, vidéo
 * et contexte historique d'un morceau du Répertoire à partir de ses ressources vivantes liées.
 */
import {
  resolveSequencerSignalsFromPreset,
  hasActivePercussionInPreset
} from './sequencer-decoder/index.js';

const isYtUrl = (url) =>
  Boolean(url && typeof url === 'string' && /youtube(?:-nocookie)?\.com|youtu\.be/i.test(url));

const pickCleanAudio = (...candidates) => {
  for (const candidate of candidates) {
    const trimmed = (candidate || '').trim();
    if (trimmed && !isYtUrl(trimmed)) return trimmed;
  }
  return null;
};

const nonEmptyArray = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr : null);

/**
 * Résout l'audio actif, les signes du Mestre, la présence d'une partition percussive,
 * le BPM, la vidéo, la tablature et l'histoire d'un morceau.
 */
export function resolvePieceMediaAndMeta({
  piece,
  preset = null,
  activeToada = null,
  activeCultureDoc = null,
  activeCultureDocs = [],
  signalsCatalog = []
}) {
  // Audio actif (Preset > Toada > Morceau personnalisé — exclut strictement toute URL YouTube)
  const activeAudioUrl = pickCleanAudio(
    preset?.audioUrl,
    activeToada?.audioUrl,
    piece.audioUrl
  );

  // Présence de tablature et de partition percussive active (décodée depuis Sequenciador)
  const hasTablature = Boolean(preset?.parsedData || piece.tablature);
  const hasPercussionScore =
    typeof preset?.hasPercussionScore === 'boolean'
      ? preset.hasPercussionScore
      : Boolean(preset?.parsedData && hasActivePercussionInPreset(preset));

  // Signes du Mestre : arbitrage Mestre > parsedData.sinaisDoMestre > preset explicite > fallback décodeur > legacy signalIds
  const explicitPresetSignals =
    preset?.sinaisDoMestreSource !== 'preset_fallback' ? nonEmptyArray(preset?.sinaisDoMestre) : null;
  const fallbackDecodedSignals = nonEmptyArray(
    preset?.parsedData ? resolveSequencerSignalsFromPreset(preset.parsedData, signalsCatalog) : null
  );
  const activeSinaisDoMestre =
    nonEmptyArray(piece.sinaisDoMestre) ||
    nonEmptyArray(preset?.parsedData?.sinaisDoMestre) ||
    explicitPresetSignals ||
    fallbackDecodedSignals ||
    nonEmptyArray(preset?.sinaisDoMestre) ||
    (Array.isArray(piece.signalIds) ? piece.signalIds : []);

  // BPM actif
  const activeBpm =
    preset?.bpm ||
    preset?.parsedData?.bpm ||
    preset?.parsedData?.metadata?.bpm ||
    piece.bpm ||
    null;

  // Vidéo active (supporte videoUrl, youtubeUrl à la racine, dans la Toada ou collée dans audioUrl)
  const youtubeInAudio =
    (isYtUrl(piece.audioUrl) ? piece.audioUrl.trim() : '') ||
    (isYtUrl(activeToada?.audioUrl) ? activeToada.audioUrl.trim() : '');

  const activeVideoUrl =
    (piece.videoUrl || '').trim() ||
    (piece.youtubeUrl || '').trim() ||
    (activeToada?.videoUrl || '').trim() ||
    (activeToada?.youtubeUrl || '').trim() ||
    youtubeInAudio ||
    (preset?.videoUrl || '').trim() ||
    (preset?.youtubeUrl || '').trim() ||
    (preset?.parsedData?.videoUrl || '').trim() ||
    (preset?.parsedData?.youtubeUrl || '').trim() ||
    (preset?.parsedData?.metadata?.videoUrl || '').trim() ||
    (preset?.parsedData?.metadata?.youtubeUrl || '').trim() ||
    (Array.isArray(piece.videos) && piece.videos[0]?.url ? piece.videos[0].url.trim() : null);

  // Contexte historique & Histoire (fiches culture, puis métadonnées preset FR/PT, puis morceau)
  const cultureTexts = activeCultureDocs
    .map((c) => (c?.texte || c?.description || '').trim())
    .filter(Boolean)
    .join('\n\n');

  const activeHistoire =
    cultureTexts ||
    (activeCultureDoc?.texte || activeCultureDoc?.description || '').trim() ||
    (preset?.histoire || '').trim() ||
    (preset?.parsedData?.metadata?.histoire || '').trim() ||
    (preset?.parsedData?.metadata?.contexteHistorique || '').trim() ||
    (preset?.parsedData?.metadata?.descriptionFr || '').trim() ||
    (preset?.parsedData?.metadata?.description || '').trim() ||
    (preset?.parsedData?.metadata?.descriptionPt || '').trim() ||
    (piece.contexteHistorique || piece.histoire || '').trim() ||
    null;

  return {
    activeAudioUrl,
    hasTablature,
    hasPercussionScore,
    activeSinaisDoMestre,
    activeBpm,
    activeVideoUrl,
    activeHistoire
  };
}
