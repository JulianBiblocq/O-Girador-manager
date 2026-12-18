/**
 * Gestion Storage & synchronisation document source pour les PDF signés.
 * Stockage protégé sous `associations/{groupId}/signed_documents/{requestId}.pdf`
 * lu exclusivement via `getBlob()` (zéro `downloadUrl` à jeton public).
 */

import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getBlob } from 'firebase/storage';
import { db, storage } from '../firebase.js';

/** Construit le chemin Storage protégé d'un PDF signé. */
export function buildSignedPdfStoragePath(groupId, requestId) {
  return `associations/${String(groupId || '').trim()}/signed_documents/${String(requestId || '').trim()}.pdf`;
}

/** Téléverse un Blob PDF signé dans l'espace protégé `signed_documents`. */
export async function uploadSignedPdfBlob(groupId, requestId, pdfBlob) {
  const signedPdfPath = buildSignedPdfStoragePath(groupId, requestId);
  await uploadBytes(storageRef(storage, signedPdfPath), pdfBlob, { contentType: 'application/pdf' });
  return signedPdfPath;
}

/** Met à jour les champs de statut de signature sur le document source (`invoices` ou `gigs_pipeline`). */
export async function syncSourceDocumentSignature(sourceCollection, sourceDocId, patch) {
  if (!sourceCollection || !sourceDocId) return;
  try {
    await updateDoc(doc(db, sourceCollection, sourceDocId), {
      ...patch,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    console.warn('signedPdfStorageService - Synchronisation document source ignorée :', err?.code || err?.message);
  }
}

/** Lit un PDF signé depuis Storage via `getBlob()` (jamais d'URL publique). */
export async function readSignedPdfBlob(signedPdfPath) {
  if (!signedPdfPath) return null;
  return getBlob(storageRef(storage, signedPdfPath));
}

/** Télécharge un PDF signé via `getBlob()` et un ObjectURL temporaire révoqué aussitôt. */
export async function downloadSignedPdfFromPath(signedPdfPath, filename = 'document_signe.pdf') {
  const blob = await readSignedPdfBlob(signedPdfPath);
  if (!blob) throw new Error('PDF signé introuvable.');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Convertit un PDF signé Storage en Base64 pour pièce jointe e-mail. */
export async function readSignedPdfAsBase64(signedPdfPath) {
  const blob = await readSignedPdfBlob(signedPdfPath);
  if (!blob) return '';
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
