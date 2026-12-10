// Utilitaires purs d'administration du Répertoire Mestre (presets non liés, payloads import/synchro).
import { cleanFirestorePayload } from './firestoreUtils.js';

const isHttpUrl = (value) =>
  typeof value === 'string' && (value.startsWith('http://') || value.startsWith('https://'));

/**
 * Détecte les Presets complets Sequenciador qui ne sont pas encore rattachés au répertoire.
 */
export function computeUnlinkedPresets(rhythms = [], pieces = []) {
  if (!Array.isArray(rhythms) || rhythms.length === 0) return [];
  const fullPresets = rhythms.filter(
    (item) => item._collection === 'presets' || item.collection === 'presets'
  );
  const registeredIds = new Set(
    pieces.map((p) => p.sequenceurId || p.sequenceurFileUrl).filter(Boolean)
  );
  const registeredTitles = new Set(
    pieces.map((p) => (p.titre || '').trim().toLowerCase()).filter(Boolean)
  );

  return fullPresets.filter((preset) => {
    if (preset.id && registeredIds.has(preset.id)) return false;
    if (preset.jsonUrl && registeredIds.has(preset.jsonUrl)) return false;
    const title = (preset.titre || preset.name || '').trim().toLowerCase();
    return !(title && registeredTitles.has(title));
  });
}

/**
 * Construit le document Firestore minimal (pointeurs purs) lors de l'import 1-clic d'un preset.
 */
export function buildImportedPresetPayload(groupId, preset, fallbackTitle = '') {
  const presetVid =
    preset.videoUrl ||
    preset.youtubeUrl ||
    preset.parsedData?.metadata?.youtubeUrl ||
    preset.parsedData?.metadata?.videoUrl ||
    null;
  const presetDesc =
    preset.histoire ||
    preset.parsedData?.metadata?.descriptionFr ||
    preset.parsedData?.metadata?.description ||
    preset.parsedData?.metadata?.descriptionPt ||
    null;
  const title = (preset.titre || preset.name || fallbackTitle).trim();
  const now = new Date().toISOString();

  return {
    title,
    payload: cleanFirestorePayload({
      groupId,
      titre: title,
      statutSaison: 'chantier',
      etatValidation: 'a_faire',
      notes: '',
      videos: presetVid
        ? [{ id: `vid_${Date.now()}`, titre: 'Vidéo Sequenciador', url: presetVid.trim() }]
        : [],
      signalIds: [],
      sequenceurId: preset.id || null,
      sequenceurType: 'presets',
      sequenceurFileUrl: isHttpUrl(preset.jsonUrl) ? preset.jsonUrl : null,
      audioUrl: null,
      videoUrl: presetVid ? presetVid.trim() : null,
      contexteHistorique: presetDesc ? presetDesc.trim() : null,
      histoire: presetDesc ? presetDesc.trim() : null,
      dancadorChoreoId: null,
      toadaDocId: null,
      cultureDocId: null,
      createdAt: now,
      updatedAt: now
    })
  };
}

/**
 * Construit la mise à jour de synchronisation Sequenciador sans écraser les signes manuels Mestre.
 */
export function buildSequencerSyncPayload(piece, match) {
  const matchVid =
    match.videoUrl ||
    match.youtubeUrl ||
    match.parsedData?.metadata?.youtubeUrl ||
    match.parsedData?.metadata?.videoUrl ||
    null;

  const updateData = {
    sequenceurId: match.id || null,
    sequenceurType: match._collection || 'presets',
    sequenceurFileUrl: isHttpUrl(match.jsonUrl) ? match.jsonUrl : null,
    updatedAt: new Date().toISOString()
  };

  if (matchVid && !piece.videoUrl) {
    updateData.videoUrl = matchVid.trim();
  }

  const hasManualSignals =
    Array.isArray(piece.sinaisDoMestre) && piece.sinaisDoMestre.length > 0;
  const presetSignals =
    match.sinaisDoMestre ||
    match.parsedData?.sinaisDoMestre ||
    match.parsedData?.metadata?.sinaisDoMestre ||
    [];

  if (!hasManualSignals && Array.isArray(presetSignals) && presetSignals.length > 0) {
    updateData.sinaisDoMestre = cleanFirestorePayload(presetSignals);
  }

  return cleanFirestorePayload(updateData);
}
