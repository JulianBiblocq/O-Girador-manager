import {
  buildCleanFileSlug,
  resolveImageExtension,
  triggerBlobDownload,
  canvasToBlobAsync,
  fetchMediaAsBlob,
  convertBlobToPngBlob
} from './studioSocialBlobUtils.js';

/**
 * Actions d'export, copie presse-papier et partage natif (Web Share API)
 * pour le Studio Social — modes Multi-Photos (Instagram / Facebook) et Affiche Cordel (Canvas).
 */

/** Télécharge l'affiche Canvas ou toutes les photos du carrousel dans l'ordre (`01_...`, `02_...`). */
export async function downloadStudioVisual({
  activeTab = 'canvas',
  canvas,
  mediaList = [],
  title = '',
  onSuccess,
  onError
}) {
  const slug = buildCleanFileSlug(title);
  const validMedia = mediaList.filter((item) => Boolean(item?.url));
  const useMultiPhoto = (activeTab === 'instagram' || activeTab === 'facebook') && validMedia.length >= 1;

  try {
    if (!useMultiPhoto) {
      const blob = await canvasToBlobAsync(canvas, 'image/jpeg', 0.95);
      if (!blob) throw new Error('Canvas vide');
      triggerBlobDownload(blob, `pub_${slug}.jpg`);
      return;
    }

    for (let i = 0; i < validMedia.length; i += 1) {
      const blob = await fetchMediaAsBlob(validMedia[i].url);
      const ext = resolveImageExtension(blob.type);
      const prefix = validMedia.length > 1 ? `${String(i + 1).padStart(2, '0')}_` : '';
      triggerBlobDownload(blob, `${prefix}${slug}.${ext}`);
      if (validMedia.length > 1 && i < validMedia.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
    }
    if (onSuccess && validMedia.length > 1) {
      onSuccess(validMedia.length);
    }
  } catch (err) {
    console.error('StudioSocial - Erreur téléchargement visuel :', err);
    if (onError) onError(err);
  }
}

/** Copie dans le presse-papier (en `image/png`) la photo active du carrousel ou l'affiche Canvas. */
export async function copyStudioVisualToClipboard({
  activeTab = 'canvas',
  canvas,
  mediaList = [],
  activeIndex = 0,
  onSuccess,
  onUnsupported,
  onError
}) {
  if (!navigator.clipboard || typeof window === 'undefined' || typeof window.ClipboardItem === 'undefined') {
    if (onUnsupported) onUnsupported();
    return;
  }

  const validMedia = mediaList.filter((item) => Boolean(item?.url));
  const useMultiPhoto = (activeTab === 'instagram' || activeTab === 'facebook') && validMedia.length >= 1;

  try {
    let pngBlob = null;
    if (useMultiPhoto) {
      const safeIndex = Math.min(Math.max(activeIndex, 0), validMedia.length - 1);
      const sourceBlob = await fetchMediaAsBlob(validMedia[safeIndex].url);
      pngBlob = await convertBlobToPngBlob(sourceBlob);
    } else {
      pngBlob = await canvasToBlobAsync(canvas, 'image/png');
    }

    if (!pngBlob) throw new Error('Image indisponible');
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': pngBlob })]);
    if (onSuccess) onSuccess();
  } catch (err) {
    console.error('StudioSocial - Erreur copie image :', err);
    if (onError) onError(err);
  }
}

/**
 * Partage natif via Web Share API (carrousel multi-photos ou affiche Canvas),
 * avec copie préalable de la légende dans le presse-papier en mode multi-photos.
 */
export async function shareStudioVisual({
  activeTab = 'canvas',
  canvas,
  mediaList = [],
  publicationText = '',
  title = '',
  onCaptionCopied,
  onFallbackDownload,
  onError
}) {
  const slug = buildCleanFileSlug(title);
  const validMedia = mediaList.filter((item) => Boolean(item?.url));
  const useMultiPhoto = (activeTab === 'instagram' || activeTab === 'facebook') && validMedia.length >= 1;

  try {
    const files = [];
    if (useMultiPhoto) {
      if (publicationText && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(publicationText);
          if (onCaptionCopied) onCaptionCopied();
        } catch {
          // Copie best-effort : le partage continue même si le presse-papier refuse
        }
      }
      for (let i = 0; i < validMedia.length; i += 1) {
        const blob = await fetchMediaAsBlob(validMedia[i].url);
        const ext = resolveImageExtension(blob.type);
        const prefix = validMedia.length > 1 ? `${String(i + 1).padStart(2, '0')}_` : '';
        files.push(new File([blob], `${prefix}${slug}.${ext}`, { type: blob.type || 'image/jpeg' }));
      }
    } else {
      const blob = await canvasToBlobAsync(canvas, 'image/jpeg', 0.95);
      if (!blob) throw new Error('Génération Canvas impossible');
      files.push(new File([blob], `pub_${slug}.jpg`, { type: 'image/jpeg' }));
    }

    if (navigator.share && navigator.canShare?.({ files })) {
      await navigator.share({ files, title, text: publicationText });
    } else if (onFallbackDownload) {
      await onFallbackDownload();
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
    console.error('StudioSocial - Partage natif échoué :', err);
    if (onFallbackDownload) {
      await onFallbackDownload();
    } else if (onError) {
      onError(err);
    }
  }
}
