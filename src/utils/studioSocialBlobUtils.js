/**
 * Helpers bas niveau de manipulation de Blobs, Canvas et téléchargements
 * avec libération systématique de la mémoire via `URL.revokeObjectURL`.
 */

/** Nettoie un titre en préfixe de fichier sûr. */
export function buildCleanFileSlug(title) {
  return (
    String(title || 'publication')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'publication'
  );
}

/** Déduit l'extension de fichier à partir d'un type MIME image. */
export function resolveImageExtension(mimeType = '') {
  if (mimeType.includes('png')) return 'png';
  if (mimeType.includes('webp')) return 'webp';
  if (mimeType.includes('gif')) return 'gif';
  return 'jpg';
}

/** Déclenche le téléchargement navigateur d'un Blob et révoque toujours l'URL objet. */
export function triggerBlobDownload(blob, filename) {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.download = filename;
    link.href = objectUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

/** Convertit un Canvas en Blob via promesse. */
export function canvasToBlobAsync(canvas, mimeType = 'image/jpeg', quality = 0.95) {
  return new Promise((resolve) => {
    if (!canvas) {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/** Récupère une image distante ou locale (`blob:`) sous forme de Blob. */
export async function fetchMediaAsBlob(url) {
  const response = await fetch(url, { mode: 'cors' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.blob();
}

/** Convertit un Blob image quelconque en `image/png` pour compatibilité ClipboardItem. */
export async function convertBlobToPngBlob(blob) {
  if (blob?.type === 'image/png') return blob;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    const offscreen = document.createElement('canvas');
    offscreen.width = img.naturalWidth || img.width || 1080;
    offscreen.height = img.naturalHeight || img.height || 1080;
    const ctx = offscreen.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return await canvasToBlobAsync(offscreen, 'image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
