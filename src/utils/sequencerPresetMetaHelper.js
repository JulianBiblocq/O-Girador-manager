/**
 * sequencerPresetMetaHelper.js
 * Extraction pure et décompression des métadonnées officielles d'un preset ou motif Sequenciador.
 * Protège contre les anciens documents où le champ racine `data.bpm` était resté figé (< 70 L utiles).
 */
import LZString from 'lz-string';

/**
 * Décompresse le champ `data` d'un document Sequenciador (objet JSON, chaîne JSON ou LZString).
 */
export function decompressSequencerData(rawData) {
  if (!rawData) return null;
  try {
    if (typeof rawData === 'object') return rawData;
    if (typeof rawData !== 'string') return null;
    const str = rawData.trim();
    if (!str) return null;
    if (str.startsWith('{') || str.startsWith('[')) return JSON.parse(str);
    const decompressed =
      LZString.decompressFromBase64(str) ||
      LZString.decompressFromUTF16(str) ||
      LZString.decompress(str);
    return decompressed ? JSON.parse(decompressed) : null;
  } catch {
    return null;
  }
}

/**
 * Extrait les métadonnées normalisées d'un document Firestore Sequenciador.
 * Ordre de priorité BPM : `parsedData.metadata.officialBpm` > `parsedData.bpm` > `parsedData.metadata.bpm` > `data.bpm`.
 */
export function extractSequencerPresetMeta(data = {}, parsedData = null) {
  const audioUrl = data.audioUrl || parsedData?.audioUrl || parsedData?.metadata?.audioUrl || null;
  const pickSignals = (arr) => (Array.isArray(arr) && arr.length > 0 ? arr : null);
  const sinaisDoMestre =
    pickSignals(data.sinaisDoMestre) ||
    pickSignals(parsedData?.sinaisDoMestre) ||
    pickSignals(parsedData?.metadata?.sinaisDoMestre) ||
    [];
  const bpm =
    parsedData?.metadata?.officialBpm ||
    parsedData?.bpm ||
    parsedData?.metadata?.bpm ||
    data.bpm ||
    null;
  const troupeKey = data.troupeKey || parsedData?.metadata?.troupeKey || null;
  const toadaDocId = data.toadaDocId || parsedData?.metadata?.toadaDocId || null;
  const toadaPackId = data.toadaPackId || parsedData?.metadata?.toadaPackId || null;
  const videoUrl =
    data.videoUrl ||
    data.youtubeUrl ||
    parsedData?.videoUrl ||
    parsedData?.youtubeUrl ||
    parsedData?.metadata?.videoUrl ||
    parsedData?.metadata?.youtubeUrl ||
    null;

  return { audioUrl, sinaisDoMestre, bpm, troupeKey, toadaDocId, toadaPackId, videoUrl };
}

/**
 * Normalise un document brut de la collection `toada_packs` (Cantador) en exposant
 * `bpm` (avec repli racine `data.bpm`) et `troupeKey` officiels.
 */
export function normalizeCantadorToadaPack(id, data = {}) {
  const title = data.title || data.metadata?.title || data.metadata?.toada || data.project?.title || id;
  const bpm = data.bpm || data.project?.bpm || data.metadata?.bpm || null;
  const troupeKey =
    data.troupeKey || data.project?.troupeKey || data.metadata?.troupeKey || data.toadaMeta?.tonaliteDefaut || null;
  const timeSignature = data.project?.timeSignature || data.metadata?.timeSignature || null;
  const patternsCount = Array.isArray(data.patterns) ? data.patterns.length : 0;
  return { id, ...data, title, bpm, troupeKey, timeSignature, patternsCount };
}
