/**
 * Service client d'envoi, découpe début/fin et publication d'une vidéo de pupitre :
 * 1. Téléversement résiliable vers Firebase Storage (documents/{groupId}/forum_staging/) [0–70 %]
 * 2. Appel de la Cloud Function v2 processAndPublishPupitreVideo (FFmpeg 480p + Framaspace/SaaS) [70–100 %]
 */

import { ref, uploadBytesResumable, deleteObject } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { auth, storage, functions } from '../firebase';

const MAX_STAGING_VIDEO_BYTES = 30 * 1024 * 1024;

/**
 * Téléverse la capture brute puis déclenche sa découpe, normalisation MP4 et publication.
 * Retourne l'objet structuré `videoAttachment` directement prêt pour Firestore (zéro undefined).
 */
export async function uploadAndProcessPupitreVideo({
  fileBlob,
  groupId,
  trimStart = 0,
  trimEnd,
  title = '',
  pupitreId = null,
  eventId = null,
  onProgress
}) {
  const cleanGroupId = typeof groupId === 'string' ? groupId.trim() : '';
  if (!cleanGroupId) {
    throw new Error("Association introuvable : impossible d'envoyer la vidéo.");
  }

  const uid = auth?.currentUser?.uid || '';
  if (!uid) {
    throw new Error("Session expirée : veuillez vous reconnecter avant d'envoyer une vidéo.");
  }

  if (!fileBlob || typeof fileBlob.size !== 'number' || fileBlob.size <= 0) {
    throw new Error('Aucun extrait vidéo valide à envoyer.');
  }
  if (fileBlob.size >= MAX_STAGING_VIDEO_BYTES) {
    throw new Error('Le fichier vidéo brut dépasse la limite autorisée de 30 Mo.');
  }

  const startSec = Number(trimStart ?? 0);
  const endSec = Number(trimEnd);
  const duration = endSec - startSec;
  if (!Number.isFinite(startSec) || startSec < 0 || !Number.isFinite(endSec) || duration < 0.5 || duration > 95) {
    throw new Error("La durée de l'extrait doit être comprise entre 0,5 s et 95 s.");
  }

  const reportProgress = (pct) => {
    if (typeof onProgress === 'function') {
      onProgress(Math.max(0, Math.min(100, Math.round(pct))));
    }
  };

  const safeUid = String(uid).replace(/[^a-zA-Z0-9_-]/g, '');
  const stagingPath = `documents/${cleanGroupId}/forum_staging/${Date.now()}_${safeUid}.bin`;
  const stagingRef = ref(storage, stagingPath);
  const contentType = fileBlob.type || 'application/octet-stream';

  reportProgress(0);

  // Étape 1 : Téléversement résiliable vers le sas temporaire (0 -> 70 %)
  await new Promise((resolve, reject) => {
    const uploadTask = uploadBytesResumable(stagingRef, fileBlob, { contentType });
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          reportProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 70);
        }
      },
      (err) => reject(new Error(err?.message || "Échec du téléversement initial de l'extrait vidéo.")),
      () => {
        reportProgress(70);
        resolve();
      }
    );
  });

  // Étape 2 : Découpe FFmpeg 480p et publication Framaspace / SaaS (70 -> 100 %)
  let simulatedPct = 72;
  reportProgress(simulatedPct);
  const progressTimer = setInterval(() => {
    simulatedPct = Math.min(95, simulatedPct + 2);
    reportProgress(simulatedPct);
  }, 700);

  try {
    const processFn = httpsCallable(functions, 'processAndPublishPupitreVideo', { timeout: 125000 });
    const response = await processFn({
      groupId: cleanGroupId,
      stagingPath,
      trimStart: Number(startSec.toFixed(3)),
      trimEnd: Number(endSec.toFixed(3)),
      title: String(title || '').trim(),
      pupitreId: pupitreId ? String(pupitreId).trim() : ''
    });

    const data = response?.data || {};
    if (!data.url || !data.fileName) {
      throw new Error("La publication vidéo n'a pas retourné d'adresse de lecture valide.");
    }

    reportProgress(100);
    const cleanTitle = String(title || '').trim();
    return {
      url: data.url,
      fileName: data.fileName,
      title: cleanTitle || data.fileName,
      duration: typeof data.duration === 'number' ? data.duration : Math.round(duration),
      pupitreId: pupitreId ? String(pupitreId).trim() : null,
      eventId: eventId ? String(eventId).trim() : null,
      storageProvider: data.storageProvider === 'framaspace' ? 'framaspace' : 'firebase'
    };
  } catch (err) {
    await deleteObject(stagingRef).catch(() => {});
    throw err;
  } finally {
    clearInterval(progressTimer);
  }
}
