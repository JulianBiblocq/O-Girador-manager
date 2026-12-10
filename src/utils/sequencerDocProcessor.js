/**
 * Traitement et normalisation pure des documents Firestore issus de Sequenciador
 * (presets, sections, patterns, audio_masters), détection percussive et filtrage E2E.
 */
import {
  decompressSequencerData,
  extractSequencerPresetMeta
} from './sequencerPresetMetaHelper.js';
import { decodeSequencerPresetForScore } from './sequencer-decoder/index.js';

/**
 * Vérifie si un morceau ou une séquence est un artefact issu de tests automatisés (E2E)
 * pour éviter de polluer les catalogues et classeurs artistiques.
 */
export function isTestOrE2ESequence(item) {
  if (!item) return false;
  const id = String(item.id || '').toLowerCase();
  const title = String(item.title || item.titre || item.name || '').toLowerCase();
  const combined = `${id} ${title}`;
  return (
    combined.includes('e2e test') ||
    combined.includes('e2e_test') ||
    combined.includes('teste2e') ||
    combined.includes('test eleve') ||
    combined.includes('test élève')
  );
}

/**
 * Décompresse et normalise un document Firestore d'une collection Sequenciador,
 * en calculant la détection percussive (`hasPercussionScore`) et le repli Signes du Mestre.
 */
export function processSequencerDoc(docSnap, collectionName, { signalsCatalog = [] } = {}) {
  const data = docSnap.data() || {};
  const parsedData = (data.data ? decompressSequencerData(data.data) : null) || data;

  const rawTitle = data.name || parsedData?.name || data.title || parsedData?.title || 'Sans titre';
  const folder = data.folder || parsedData?.folder || null;

  let displayTitle = rawTitle;
  if (folder) {
    displayTitle = `[${folder}] ${rawTitle}`;
  } else if (collectionName === 'sections') {
    displayTitle = `[Séquence] ${rawTitle}`;
  } else if (collectionName === 'presets') {
    displayTitle = `[Preset] ${rawTitle}`;
  }

  const meta = extractSequencerPresetMeta(data, parsedData);
  const decoded = decodeSequencerPresetForScore({ ...data, parsedData }, { signalsCatalog });
  const hasExplicitSignals = Array.isArray(meta.sinaisDoMestre) && meta.sinaisDoMestre.length > 0;

  return {
    ...data,
    id: docSnap.id,
    _collection: collectionName,
    source: 'firestore',
    isJson: true,
    isAudio: Boolean(meta.audioUrl),
    titre: rawTitle,
    name: rawTitle,
    displayTitle,
    folder,
    jsonUrl: docSnap.id,
    audioUrl: meta.audioUrl,
    sinaisDoMestre: hasExplicitSignals ? meta.sinaisDoMestre : decoded.signals,
    sinaisDoMestreSource: hasExplicitSignals ? 'explicit' : 'preset_fallback',
    hasPercussionScore: decoded.hasPercussionScore,
    bpm: meta.bpm,
    troupeKey: meta.troupeKey,
    toadaDocId: meta.toadaDocId,
    toadaPackId: meta.toadaPackId,
    videoUrl: meta.videoUrl,
    youtubeUrl: meta.videoUrl,
    parsedData
  };
}

/**
 * Normalise un document de la collection `audio_masters` rattaché au tenant actif.
 */
export function processAudioMasterDoc(docSnap) {
  const d = docSnap.data() || {};
  return {
    id: docSnap.id,
    _collection: 'audio_masters',
    source: 'firestore',
    isJson: false,
    isAudio: true,
    titre: d.nom || 'Master Audio',
    displayTitle: `[Audio] ${d.nom || 'Master Audio'}`,
    audioUrl: d.audioUrl || null,
    bpm: d.bpm,
    ...d
  };
}

/**
 * Filtre les artefacts E2E et trie alphabétiquement le catalogue Sequenciador.
 */
export function buildSortedSequencerCatalog(itemsMap) {
  return Array.from(itemsMap.values())
    .filter((item) => !isTestOrE2ESequence(item))
    .sort((a, b) => {
      const titleA = (a.displayTitle || a.titre || a.name || '').toLowerCase();
      const titleB = (b.displayTitle || b.titre || b.name || '').toLowerCase();
      return titleA.localeCompare(titleB);
    });
}
