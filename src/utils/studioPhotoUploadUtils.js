import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import imageCompression from 'browser-image-compression';
import { storage } from '../firebase';

/**
 * Utilitaires de gestion, compression et téléversement multi-photos
 * pour le Studio Social (`StudioMultiPhotoManager.jsx`).
 */

/**
 * Crée des éléments locaux avec aperçu instantané pour les fichiers images valides.
 *
 * @param {FileList|Array<File>} files Fichiers déposés ou sélectionnés
 * @param {number} existingCount Nombre de photos déjà présentes dans le carrousel
 * @returns {Array<Object>} Liste des entrées médias prêtes à être affichées
 */
export function createLocalMediaItems(files, existingCount = 0) {
  if (!files || files.length === 0) return [];
  const validFiles = Array.from(files).filter((file) => file?.type?.startsWith('image/'));
  const timestamp = Date.now();

  return validFiles.map((file, idx) => ({
    id: `local_${timestamp}_${idx}`,
    url: URL.createObjectURL(file),
    file,
    name: file.name,
    source: 'upload',
    isCover: existingCount === 0 && idx === 0,
    isUploading: true
  }));
}

/**
 * Libère proprement une URL objet locale (`blob:`) si elle n'est plus utilisée.
 *
 * @param {string} url URL potentiellement créée par `URL.createObjectURL`
 */
export function revokeBlobUrlSafely(url) {
  if (typeof url === 'string' && url.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

/**
 * Compresse puis téléverse une photo dans Firebase Storage sous `documents/{groupId}/forum_staging/`.
 *
 * @param {Object} params Paramètres de téléversement
 * @param {string} params.groupId Identifiant de l'association
 * @param {Object} params.item Entrée média locale contenant `file` et `name`
 * @returns {Promise<string>} URL publique de téléchargement Storage
 */
export async function uploadStudioPhotoItem({ groupId, item }) {
  if (!groupId) {
    throw new Error('Association introuvable.');
  }

  let fileToUpload = item.file;
  try {
    fileToUpload = await imageCompression(item.file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1280,
      useWebWorker: true
    });
  } catch (compErr) {
    console.warn('Studio - Repli sur fichier original sans compression :', compErr);
  }

  const cleanName = String(item.name || 'photo.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `documents/${groupId}/forum_staging/studio_${Date.now()}_${cleanName}`;
  const fileRef = ref(storage, storagePath);
  const snapshot = await uploadBytes(fileRef, fileToUpload);
  return getDownloadURL(snapshot.ref);
}

/**
 * Construit une entrée média pour l'affiche d'un événement si absente du carrousel.
 *
 * @param {Object|null} selectedEvent Événement sélectionné
 * @param {Array<Object>} mediaList Liste actuelle des médias
 * @param {string} fallbackName Libellé localisé de l'affiche
 * @returns {Object|null} Nouvelle entrée ou `null` si déjà présente / indisponible
 */
export function buildEventPosterMediaItem(selectedEvent, mediaList = [], fallbackName = 'Affiche') {
  if (!selectedEvent?.imageUrl) return null;
  if (mediaList.some((m) => m.url === selectedEvent.imageUrl)) return null;

  return {
    id: `evt_${Date.now()}`,
    url: selectedEvent.imageUrl,
    name: fallbackName,
    source: 'event',
    isCover: mediaList.length === 0,
    isUploading: false
  };
}

/**
 * Construit les nouvelles entrées médias depuis la sélection de la médiathèque Varal.
 *
 * @param {Array<Object>} chosenImages Images sélectionnées dans la modale Varal
 * @param {Array<Object>} mediaList Liste actuelle des médias
 * @param {string} defaultName Libellé par défaut si l'image n'a pas de titre
 * @returns {Array<Object>} Nouvelles entrées filtrées sans doublons
 */
export function buildVaralMediaItems(chosenImages = [], mediaList = [], defaultName = 'Photo Varal') {
  const timestamp = Date.now();
  return chosenImages
    .filter((img) => img?.fileUrl && !mediaList.some((m) => m.url === img.fileUrl))
    .map((img, idx) => ({
      id: `varal_${timestamp}_${idx}`,
      url: img.fileUrl,
      name: img.titre || defaultName,
      source: 'varal',
      isCover: mediaList.length === 0 && idx === 0,
      isUploading: false
    }));
}

/**
 * Déplace une photo d'un cran vers la gauche (-1) ou la droite (+1) et recalcule la couverture.
 */
export function reorderMediaItem(list = [], index, direction) {
  const targetIdx = index + direction;
  if (targetIdx < 0 || targetIdx >= list.length) return list;
  const copy = [...list];
  const temp = copy[index];
  copy[index] = copy[targetIdx];
  copy[targetIdx] = temp;
  return copy.map((item, idx) => ({ ...item, isCover: idx === 0 }));
}

/**
 * Place la photo choisie en première position comme photo de couverture.
 */
export function promoteMediaItemToCover(list = [], index) {
  if (index <= 0 || index >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.unshift(item);
  return copy.map((entry, idx) => ({ ...entry, isCover: idx === 0 }));
}

/**
 * Supprime une photo par identifiant, libère son éventuelle URL `blob:` et recalcule la couverture.
 */
export function removeMediaItemById(list = [], id) {
  const removed = list.find((entry) => entry.id === id);
  if (removed?.url) {
    revokeBlobUrlSafely(removed.url);
  }
  return list
    .filter((entry) => entry.id !== id)
    .map((entry, idx) => ({ ...entry, isCover: idx === 0 }));
}
