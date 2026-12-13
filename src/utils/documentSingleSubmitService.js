/**
 * Service de soumission unitaire (création / modification) d'un document du Varal (< 170 lignes).
 * Prend en charge les livrets Projet (`projet_presentation`), PDF/Photos compressées et Albums Cloud.
 */

import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import imageCompression from 'browser-image-compression';
import { auth } from '../firebase.js';
import { saveVaralDocument } from '../services/commsStudioVitrineService.js';
import { cleanFirestorePayload } from './firestoreUtils.js';
import { applyCultureDocumentFields, processEtapesImages } from './documentCulturePayloadHelper.js';
import { applyProtectedSongDocumentFields } from './toadaEditPayloadGuard.js';
import { translateStandalone } from './standaloneI18n.js';

export async function compressImageIfNeeded(fileObj, maxWidthOrHeight = 1280) {
  if (!fileObj || !fileObj.type?.startsWith('image/') || fileObj.type === 'image/gif' || fileObj.type === 'image/svg+xml') return fileObj;
  try { return await imageCompression(fileObj, { maxSizeMB: 1, maxWidthOrHeight, useWebWorker: true }); }
  catch { return fileObj; }
}

export async function submitSingleDocument({ storage, groupId, varalCategories, documentToEdit, formData, sequencerLock = null, t, onClose, onNotify = null }) {
  const isEditMode = Boolean(documentToEdit);
  const tr = (key) => (typeof t === 'function' ? t(key) : translateStandalone(key));
  const notify = (msg, tone = 'error') => {
    if (typeof onNotify === 'function') onNotify(msg, tone);
  };
  const { title, category, computedType, annee, isArchived, isHidden, excludeFromPedagogy, lienSequenceurId, file, externalUrl, songData = {}, cultureData = {}, fabricationData = {}, quizData = {}, projectData = {} } = formData;
  if (!title) return;

  const isLinkType = computedType === 'video' || computedType === 'web' || computedType === 'dossier_externe';
  const isSongType = computedType === 'song', isFabricationType = computedType === 'fabrication';
  const isProjectPresentation = computedType === 'projet_presentation';
  const isManualType = isSongType || isFabricationType || computedType === 'culture_fiche' || isProjectPresentation;

  if (!isEditMode) {
    if (!isLinkType && !isManualType && !file) { notify(tr('studioVaralUi.selectFileRequired'), 'info'); return; }
    if (isLinkType && !externalUrl) { notify(tr('studioVaralUi.enterUrlRequired'), 'info'); return; }
    if (!isLinkType && !isManualType && computedType === 'audio' && file?.size > 15 * 1024 * 1024) {
      notify(tr('documents.audioSizeError'), 'error'); return;
    }
  }

  let finalVisuelAnimeUrl = fabricationData.visuelAnimeUrl || '';
  if (isFabricationType && fabricationData.visuelAnimeType === 'file' && fabricationData.visuelAnimeFile) {
    try {
      const fileToUpload = await compressImageIfNeeded(fabricationData.visuelAnimeFile, 1024);
      const snap = await uploadBytes(ref(storage, `documents/${groupId}/fabrication_visuel_${Date.now()}_${fileToUpload.name}`), fileToUpload);
      finalVisuelAnimeUrl = await getDownloadURL(snap.ref);
    } catch (err) { console.error("Erreur lors de l'upload du visuel d'atelier :", err); }
  }

  let finalPatronUrl = fabricationData.patronUrl || '';
  if (isFabricationType && fabricationData.patronUploadType === 'file' && fabricationData.patronFile) {
    try {
      const snap = await uploadBytes(ref(storage, `documents/${groupId}/patron_${Date.now()}_${fabricationData.patronFile.name}`), fabricationData.patronFile);
      finalPatronUrl = await getDownloadURL(snap.ref);
    } catch (err) { console.error("Erreur lors de l'upload du patron téléchargeable :", err); }
  }

  let rawAudioInput = (songData.audioUrl || '').trim(), finalVideoUrlSong = (songData.videoUrl || '').trim();
  if (rawAudioInput && /youtube(?:-nocookie)?\.com|youtu\.be/i.test(rawAudioInput)) {
    if (!finalVideoUrlSong) finalVideoUrlSong = rawAudioInput;
    rawAudioInput = '';
  }
  let finalAudioUrl = rawAudioInput;
  if (isSongType && songData.audioUploadType === 'file' && songData.audioFile) {
    const snap = await uploadBytes(ref(storage, `documents/${groupId}/audio_${Date.now()}_${songData.audioFile.name}`), songData.audioFile);
    finalAudioUrl = await getDownloadURL(snap.ref);
  }

  const categoryObj = varalCategories.find((c) => c.id === category);
  const categoryName = categoryObj ? categoryObj.nom : category;
  let finalUrl = isLinkType ? externalUrl : (isEditMode ? (documentToEdit?.fileUrl || '') : '');
  if (!isLinkType && !isManualType && file) {
    const fileToUpload = await compressImageIfNeeded(file, 1600);
    const snap = await uploadBytes(ref(storage, `documents/${groupId}/${Date.now()}_${fileToUpload.name || file.name}`), fileToUpload);
    finalUrl = await getDownloadURL(snap.ref);
  }

  const payload = {
    titre: title, categoryId: category, categorie: categoryName,
    annee: parseInt(annee, 10) || new Date().getFullYear(),
    isArchived: Boolean(isArchived), isHidden: Boolean(isHidden), excludeFromPedagogy: Boolean(excludeFromPedagogy),
    type: computedType, lienSequenceurId: lienSequenceurId || '',
    ...(isEditMode ? ((isLinkType || file) ? { fileUrl: finalUrl } : {}) : { fileUrl: finalUrl, groupId, dateAjout: new Date().toISOString(), order: 0 })
  };

  if (isProjectPresentation) {
    let finalIllustrationUrl = (projectData.illustrationUrl || '').trim();
    if (projectData.illustrationUploadType === 'file' && projectData.illustrationFile) {
      try {
        const imgToUpload = await compressImageIfNeeded(projectData.illustrationFile, 1280);
        const snap = await uploadBytes(ref(storage, `documents/${groupId}/projet_visuel_${Date.now()}_${imgToUpload.name || 'visuel.jpg'}`), imgToUpload);
        finalIllustrationUrl = await getDownloadURL(snap.ref);
      } catch (err) { console.error("Erreur lors de l'upload du visuel projet :", err); }
    }
    payload.typeDoc = 'projet_presentation'; payload.texte = projectData.texte || ''; payload.contenu = projectData.texte || '';
    payload.description = projectData.description || ''; payload.imageUrl = finalIllustrationUrl;
    payload.illustrationUrl = finalIllustrationUrl; payload.fileUrl = finalIllustrationUrl; payload.isPinnedFirst = projectData.isPinnedFirst !== false;
  } else if (String(category || '').startsWith('projet_')) {
    if (projectData.description !== undefined) payload.description = projectData.description || '';
    payload.isPinnedFirst = Boolean(projectData.isPinnedFirst);
  }

  if (String(category || '').startsWith('projet_') && !isEditMode) {
    const currentUser = auth?.currentUser;
    if (currentUser?.uid) payload.authorId = currentUser.uid;
    if (currentUser?.displayName) payload.auteur = currentUser.displayName;
  }

  if (isSongType) {
    applyProtectedSongDocumentFields(payload, {
      songData,
      finalVideoUrlSong,
      finalAudioUrl,
      documentToEdit,
      isEditMode,
      sequencerLock,
      formLienSequenceurId: lienSequenceurId
    });
  }
  if (isFabricationType) {
    payload.thematiqueFabrication = fabricationData.thematiqueFabrication || 'lutherie';
    payload.patronUrl = finalPatronUrl; payload.contenuFabrication = fabricationData.contenuFabrication || '';
    payload.materielRequis = fabricationData.materielRequisList || []; payload.outilsNecessaires = fabricationData.outilsNecessairesList || [];
    payload.instrumentConcerne = fabricationData.instrumentConcerne || ''; payload.visuelAnimeUrl = finalVisuelAnimeUrl;
    payload.etapesFabrication = await processEtapesImages(fabricationData.etapesFabrication || [], storage, groupId);
  }
  if (isFabricationType || isSongType || computedType === 'culture_fiche') {
    payload.notesLexique = quizData.notesLexique || []; payload.questionsQcm = quizData.questionsQcm || [];
  }
  if (computedType === 'culture_fiche') applyCultureDocumentFields(payload, cultureData, isEditMode);

  await saveVaralDocument({
    groupId,
    docId: isEditMode ? documentToEdit.id : null,
    docData: cleanFirestorePayload(payload)
  });
  if (onClose) onClose();
}
