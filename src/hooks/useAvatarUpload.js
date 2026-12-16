import { useState, useCallback } from 'react';
import imageCompression from 'browser-image-compression';
import { compressImageClientSide, resolveCompressibleMime } from '../utils/imageCompressionUtils';
import { uploadTrombiPhoto } from '../services/trombiPhotoService';
import { useViewSimulator } from '../context/ViewSimulatorContext';
import { showCordelToast } from '../utils/cordelToastBus';

/**
 * Recadre une image (data URL ou Blob/File) au format carré 1:1 strict selon
 * l'algorithme "object-fit: cover" sans aucune marge ni bande blanche.
 * Libère systématiquement tout objectURL temporaire créé.
 */
export function cropImageToSquareCover(sourceInput, targetSize = 512) {
  return new Promise((resolve) => {
    if (!sourceInput) {
      resolve(sourceInput);
      return;
    }

    const isBlobInput = typeof Blob !== 'undefined' && sourceInput instanceof Blob;
    const objectUrl = isBlobInput && typeof URL?.createObjectURL === 'function'
      ? URL.createObjectURL(sourceInput)
      : null;
    const revokeObjectUrl = () => {
      if (objectUrl && typeof URL?.revokeObjectURL === 'function') {
        URL.revokeObjectURL(objectUrl);
      }
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        const size = Math.min(width, height);
        const sx = (width - size) / 2;
        const sy = (height - size) / 2;

        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof sourceInput === 'string' ? sourceInput : null);
          return;
        }

        const papierBg = typeof window !== 'undefined' && typeof getComputedStyle === 'function'
          ? (getComputedStyle(document.documentElement).getPropertyValue('--color-cordel-papier').trim() || 'rgb(244, 236, 216)')
          : 'rgb(244, 236, 216)';
        ctx.fillStyle = papierBg;
        ctx.fillRect(0, 0, targetSize, targetSize);
        ctx.drawImage(img, sx, sy, size, size, 0, 0, targetSize, targetSize);
        resolve(canvas.toDataURL('image/jpeg', 0.90));
      } catch (err) {
        console.warn('AvatarUpload - Erreur de recadrage canvas cover :', err);
        resolve(typeof sourceInput === 'string' ? sourceInput : null);
      } finally {
        revokeObjectUrl();
      }
    };
    img.onerror = () => {
      revokeObjectUrl();
      resolve(typeof sourceInput === 'string' ? sourceInput : null);
    };
    img.src = objectUrl || sourceInput;
  });
}

/**
 * Hook personnalisé pour la gestion de l'avatar et des portraits :
 * - Conversion client `.heic`/`.heif` (et fichiers iOS à MIME vide) + compression JPEG
 * - Recadrage systématique en carré plein cadre 512x512 (Cover 1:1)
 * - Téléversement vers Firebase Storage et synchronisation Firestore
 */
export function useAvatarUpload() {
  const [isCompressing, setIsCompressing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const { isSimulating: ctxIsSimulating } = useViewSimulator();

  const compressAndPrepareFile = useCallback(async (file) => {
    if (!file) return null;
    setIsCompressing(true);
    setUploadError(null);

    try {
      const detectedMime = resolveCompressibleMime(file);
      const isHeicOrEmptyMime = !file.type || detectedMime === 'image/heic' || detectedMime === 'image/heif';
      let workingFile = file;

      if (isHeicOrEmptyMime) {
        workingFile = await compressImageClientSide(file);
      }

      const compressionOptions = {
        maxSizeMB: 1,
        maxWidthOrHeight: 1024,
        useWebWorker: !isHeicOrEmptyMime,
        fileType: 'image/jpeg',
        initialQuality: 0.85
      };

      let finalFile = workingFile;
      try {
        finalFile = await imageCompression(workingFile, compressionOptions);
      } catch (compErr) {
        console.warn("AvatarUpload - Échec de compression automatique, utilisation du fichier d'origine :", compErr);
      }

      const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(finalFile);
      });

      return await cropImageToSquareCover(rawDataUrl, 512);
    } catch (err) {
      console.error('AvatarUpload - Erreur de lecture du fichier :', err);
      setUploadError("Impossible de traiter cette image. Essayez un autre format.");
      throw err;
    } finally {
      setIsCompressing(false);
    }
  }, []);

  const uploadAvatar = useCallback(async (userId, base64DataUrl, options = {}) => {
    if (!userId || !base64DataUrl) {
      throw new Error('Identifiant utilisateur ou données image manquantes');
    }
    setIsUploading(true);
    setUploadError(null);

    try {
      const finalSquareBase64 = await cropImageToSquareCover(base64DataUrl, 512);
      const res = await uploadTrombiPhoto({
        targetUid: userId,
        imageBase64: finalSquareBase64,
        isSimulating: options?.isSimulating ?? ctxIsSimulating,
        showToast: options?.showToast || showCordelToast,
        blockedMessage: options?.blockedMessage
      });
      if (res?.blocked) return null;
      if (res && res.ok === false) {
        throw new Error(res.message || 'Erreur lors de la mise à jour du portrait.');
      }
      return res?.photoURL || finalSquareBase64;
    } catch (err) {
      console.error("AvatarUpload - Erreur lors de l'enregistrement de l'avatar :", err);
      setUploadError("Erreur lors de l'enregistrement de la photo de profil.");
      throw err;
    } finally {
      setIsUploading(false);
    }
  }, [ctxIsSimulating]);

  return {
    compressAndPrepareFile,
    uploadAvatar,
    cropImageToSquareCover,
    isCompressing,
    isUploading,
    uploadError
  };
}
