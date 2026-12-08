/**
 * toadaEditPayloadGuard.js
 * Construit le payload Firestore d'une Toada en protégeant les champs SSOT
 * (`tonaliteDefaut` toujours préservé en édition, `bpm`/`bpmDefaut` jamais écrasés
 * lorsque la Toada est liée à Sequenciador).
 */
import { buildToadaStructure } from './toadaSixPresetsSync.js';
import { stripToadaTechnicalMarkers } from './toadaSerializer.js';
import { VOCAL_GRAMMAR_VERSION, normalizeToadaTextV1ToV2 } from './vocalGrammarV2.js';

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : '';
}

/**
 * Remplit `targetObj` avec les champs d'une Toada sans écraser les métadonnées SSOT verrouillées.
 *
 * @param {Object} targetObj - Payload cible destiné à Firestore
 * @param {Object} params - Paramètres de soumission et contexte de verrouillage Sequenciador
 */
export function applyProtectedSongDocumentFields(
  targetObj,
  {
    songData = {},
    finalVideoUrlSong = '',
    finalAudioUrl = '',
    documentToEdit = null,
    isEditMode = false,
    sequencerLock = null,
    formLienSequenceurId = ''
  } = {}
) {
  targetObj.nacao = songData.nacao || '';
  targetObj.rythme = songData.rythme || '';
  const sig = songData.signatureRythmique || songData.signature || '4/4';
  targetObj.signature = sig;
  targetObj.signatureRythmique = sig;
  targetObj.grammarVersion = VOCAL_GRAMMAR_VERSION;

  const effectiveLinkedSeqId =
    cleanStr(sequencerLock?.linkedSequenceurId) ||
    cleanStr(documentToEdit?.lienSequenceurId) ||
    cleanStr(formLienSequenceurId);

  const isLockedBySeq = Boolean(
    sequencerLock?.isLockedBySequenciador || effectiveLinkedSeqId
  );

  if (isEditMode && effectiveLinkedSeqId) {
    targetObj.lienSequenceurId = effectiveLinkedSeqId;
  }

  if (isEditMode && isLockedBySeq) {
    delete targetObj.bpmDefaut;
    delete targetObj.bpm;
  } else if (songData.bpmDefaut || songData.bpm) {
    const bpmNum = Number(songData.bpmDefaut || songData.bpm);
    if (Number.isFinite(bpmNum) && bpmNum >= 30 && bpmNum <= 240) {
      targetObj.bpmDefaut = Math.round(bpmNum);
      targetObj.bpm = Math.round(bpmNum);
    }
  }

  if (isEditMode) {
    delete targetObj.tonaliteDefaut;
  } else if (songData.tonaliteDefaut) {
    targetObj.tonaliteDefaut = songData.tonaliteDefaut;
  }

  targetObj.parolesOriginales = stripToadaTechnicalMarkers(songData.parolesOriginales || '');
  if (songData.rawTxtCode !== undefined) {
    const normRaw = songData.rawTxtCode
      ? normalizeToadaTextV1ToV2(songData.rawTxtCode, { grammarVersion: songData.grammarVersion ?? 1 })
      : '';
    targetObj.rawTxtCode = normRaw;
    targetObj.toadaStructure = normRaw ? buildToadaStructure(normRaw, sig) : null;
  }

  targetObj.parolesPhonetiques = songData.parolesPhonetiques || '';
  targetObj.traduction = songData.traduction || '';
  targetObj.anecdote = songData.anecdote || '';
  targetObj.videoUrl = finalVideoUrlSong || (isEditMode ? null : '');
  targetObj.cantadorValidated = Boolean(songData.cantadorValidated);
  targetObj.cantadorStatus = songData.cantadorValidated ? 'valide' : null;

  if (finalAudioUrl) {
    targetObj.audioUrl = finalAudioUrl;
    if (!targetObj.fileUrl) targetObj.fileUrl = finalAudioUrl;
  } else if (isEditMode) {
    targetObj.audioUrl = null;
    const oldUrl = documentToEdit?.fileUrl;
    if (
      oldUrl &&
      (oldUrl === documentToEdit.audioUrl ||
        /\.(mp3|wav|ogg|m4a|aac)$/i.test(oldUrl) ||
        /youtube(?:-nocookie)?\.com|youtu\.be/i.test(oldUrl))
    ) {
      targetObj.fileUrl = null;
    }
  }
}
