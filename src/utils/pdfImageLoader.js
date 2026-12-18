/**
 * Chargeur d'images sûr pour les documents PDF (jsPDF) : signatures, logos.
 *
 * Garanties :
 * - jamais de réponse HTTP d'erreur (JSON 403, page HTML) encodée en Base64 ;
 * - détection du format réel (signature binaire puis type MIME) pour `doc.addImage` ;
 * - lecture authentifiée via le SDK Firebase Storage pour les fichiers du projet ;
 * - module importable sous Node (Firebase n'est chargé que dynamiquement).
 */

import { isDemoMode } from '../demo/demoManager.js';

/** Taille des tranches utilisées pour convertir les octets en Base64 sans dépasser la pile. */
const BASE64_CHUNK_SIZE = 0x8000;

/** Cibles gérées par le SDK Firebase Storage (URL de téléchargement, gs://, chemin relatif). */
const FIREBASE_STORAGE_PATTERN = /^(https:\/\/firebasestorage\.googleapis\.com\/|gs:\/\/|associations\/)/i;

/** Cibles récupérables par `fetch` en repli. */
const FETCHABLE_PATTERN = /^(https?:\/\/|data:image\/)/i;

/**
 * Déduit le format jsPDF depuis un type MIME (fonction pure).
 *
 * @param {string} mime Type MIME éventuellement accompagné de paramètres (`image/png; charset=...`)
 * @returns {'PNG'|'JPEG'|'WEBP'|null} `PNG`, `JPEG`, `WEBP` (à convertir en PNG) ou `null` si non pris en charge
 */
export function detectImageFormatFromMime(mime) {
  const cleanMime = String(mime || '').toLowerCase().split(';')[0].trim();
  if (cleanMime === 'image/png') return 'PNG';
  if (cleanMime === 'image/jpeg' || cleanMime === 'image/jpg' || cleanMime === 'image/pjpeg') return 'JPEG';
  if (cleanMime === 'image/webp') return 'WEBP';
  return null;
}

/**
 * Reconnaît le format réel d'une image d'après ses premiers octets (magic numbers).
 *
 * @param {Uint8Array} bytes Contenu binaire du fichier
 * @returns {string} Type MIME détecté ou chaîne vide
 */
function sniffMimeFromBytes(bytes) {
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (isPng) return 'image/png';
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (isJpeg) return 'image/jpeg';
  const isRiff = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const isWebp = bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (isRiff && isWebp) return 'image/webp';
  return '';
}

/**
 * Encode des octets en Base64 par tranches.
 *
 * @param {Uint8Array} bytes Contenu binaire
 * @returns {string} Chaîne Base64
 */
function bytesToBase64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK_SIZE) {
    const slice = bytes.subarray(offset, offset + BASE64_CHUNK_SIZE);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

/**
 * Convertit un DataURL WebP en DataURL PNG via un canvas hors écran.
 *
 * @param {string} webpDataUrl DataURL `image/webp`
 * @returns {Promise<string|null>} DataURL PNG ou `null` sans environnement navigateur
 */
function convertWebpToPngDataUrl(webpDataUrl) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        console.warn('loadPdfImageSafe - Conversion WebP vers PNG impossible :', err);
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = webpDataUrl;
  });
}

/**
 * Lit un fichier Firebase Storage du projet via le SDK (respecte les règles de sécurité).
 *
 * @param {string} target URL de téléchargement, `gs://` ou chemin relatif
 * @returns {Promise<{bytes: Uint8Array, declaredMime: string}|null>} Contenu ou `null`
 */
async function readFromFirebaseStorage(target) {
  try {
    const storageModule = await import('firebase/storage');
    const firebaseModule = await import('../firebase.js');
    const blob = await storageModule.getBlob(storageModule.ref(firebaseModule.storage, target));
    return { bytes: new Uint8Array(await blob.arrayBuffer()), declaredMime: blob.type || '' };
  } catch (err) {
    console.warn('loadPdfImageSafe - Lecture Firebase Storage impossible :', err);
    return null;
  }
}

/**
 * Télécharge une image via `fetch` en refusant toute réponse non conforme.
 *
 * @param {string} url URL HTTP(S) ou DataURL image
 * @returns {Promise<{bytes: Uint8Array, declaredMime: string}|null>} Contenu ou `null`
 */
async function readFromFetch(url) {
  const response = await fetch(url);
  if (!response.ok) {
    console.warn(`loadPdfImageSafe - Réponse HTTP ${response.status} refusée.`);
    return null;
  }
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('image/')) {
    console.warn(`loadPdfImageSafe - Type de contenu non image refusé : ${contentType}`);
    return null;
  }
  return { bytes: new Uint8Array(await response.arrayBuffer()), declaredMime: contentType };
}

/**
 * Charge une image destinée à `doc.addImage` en toute sécurité.
 *
 * @param {string} urlOrPath URL Firebase Storage, `gs://`, chemin `associations/...`, URL HTTP(S) ou DataURL image
 * @returns {Promise<{dataUrl: string, format: 'PNG'|'JPEG'}|null>} Image prête pour jsPDF ou `null`
 */
export async function loadPdfImageSafe(urlOrPath) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  const target = urlOrPath.trim();
  const isStorageTarget = FIREBASE_STORAGE_PATTERN.test(target);
  if (isDemoMode() && !isStorageTarget) return null;

  try {
    let content = null;
    if (isStorageTarget) {
      content = await readFromFirebaseStorage(target);
    }
    if (!content && !isDemoMode() && FETCHABLE_PATTERN.test(target)) {
      content = await readFromFetch(target);
    }
    if (!content) return null;

    const realMime = sniffMimeFromBytes(content.bytes) || content.declaredMime;
    const format = detectImageFormatFromMime(realMime);
    if (!format) {
      console.warn(`loadPdfImageSafe - Format d'image non pris en charge : ${realMime || 'inconnu'}`);
      return null;
    }

    const base64 = bytesToBase64(content.bytes);
    if (format === 'WEBP') {
      const pngDataUrl = await convertWebpToPngDataUrl(`data:image/webp;base64,${base64}`);
      return pngDataUrl ? { dataUrl: pngDataUrl, format: 'PNG' } : null;
    }
    return { dataUrl: `data:${format === 'PNG' ? 'image/png' : 'image/jpeg'};base64,${base64}`, format };
  } catch (err) {
    console.warn("loadPdfImageSafe - Erreur de chargement d'image :", err);
    return null;
  }
}

/**
 * Compatibilité : retourne uniquement le DataURL (ancienne API `loadImageAsBase64`).
 *
 * @param {string} url URL ou chemin de l'image
 * @returns {Promise<string|null>} DataURL ou `null`
 */
export async function loadImageAsBase64(url) {
  const image = await loadPdfImageSafe(url);
  return image ? image.dataUrl : null;
}
