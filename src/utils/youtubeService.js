/**
 * Service de communication avec l'API YouTube Data v3 (playlistItems.list)
 * et l'endpoint oEmbed sans clé, avec mise en cache mémoire et sessionStorage.
 */

import { extractYouTubeVideoId } from './mediaUrlUtils.js';

// Cache mémoire local de session pour éviter toute requête redondante
const MEMORY_CACHE = new Map();

/**
 * Purge explicitement le cache mémoire et sessionStorage pour une playlist donnée.
 *
 * @param {string} playlistId - Identifiant de playlist YouTube (ex: PL...)
 */
export function invalidatePlaylistCache(playlistId) {
  if (!playlistId) return;
  MEMORY_CACHE.delete(playlistId);
  try {
    sessionStorage.removeItem(`yt_cache_${playlistId}`);
  } catch {
    // sessionStorage indisponible ou désactivé
  }
}

/**
 * Récupère les métadonnées légères (titre) d'une vidéo YouTube via oEmbed (sans clé API).
 * Retourne un repli silencieux `{ videoId, title: '' }` en cas d'erreur réseau ou d'annulation.
 *
 * @param {string} urlOrVideoId - URL YouTube ou identifiant de 11 caractères
 * @param {AbortSignal} [signal] - Signal d'annulation optionnel
 * @returns {Promise<{ videoId: string|null, title: string }>}
 */
export async function fetchYouTubeVideoOEmbedMeta(urlOrVideoId, signal) {
  const videoId = extractYouTubeVideoId(urlOrVideoId);
  if (!videoId) return { videoId: null, title: '' };

  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;

  try {
    const response = await fetch(endpoint, signal ? { signal } : undefined);
    if (!response.ok) return { videoId, title: '' };
    const data = await response.json();
    const title = typeof data?.title === 'string' ? data.title.trim() : '';
    return { videoId, title };
  } catch {
    return { videoId, title: '' };
  }
}

/**
 * Récupère les vidéos d'une playlist YouTube via l'API Data v3.
 *
 * @param {string} playlistId - Identifiant YouTube de la playlist (ex: PL...)
 * @param {string} apiKey - Clé API YouTube Data v3
 * @param {AbortSignal} [signal] - Signal d'annulation optionnel
 * @returns {Promise<Array<{ videoId: string, title: string, publishedAt: string, thumbnail: string, url: string }>>}
 */
export async function fetchPlaylistVideos(playlistId, apiKey, signal) {
  if (!playlistId) return [];

  // 1. Vérification du cache mémoire
  if (MEMORY_CACHE.has(playlistId)) {
    return MEMORY_CACHE.get(playlistId);
  }

  // 2. Vérification du sessionStorage du navigateur
  try {
    const cachedSession = sessionStorage.getItem(`yt_cache_${playlistId}`);
    if (cachedSession) {
      const parsed = JSON.parse(cachedSession);
      if (Array.isArray(parsed) && parsed.length > 0) {
        MEMORY_CACHE.set(playlistId, parsed);
        return parsed;
      }
    }
  } catch {
    // sessionStorage indisponible ou désactivé
  }

  // 3. Validation de la clé API
  const effectiveKey =
    apiKey ||
    import.meta.env.VITE_YOUTUBE_API_KEY ||
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
    import.meta.env.VITE_FIREBASE_API_KEY;
  if (!effectiveKey) {
    throw new Error("Clé API YouTube manquante (VITE_YOUTUBE_API_KEY). Veuillez la renseigner dans l'environnement.");
  }

  // 4. Appel réseau vers l'endpoint YouTube Data v3
  const endpoint = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(effectiveKey)}`;
  const response = await fetch(endpoint, signal ? { signal } : undefined);
  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    const message = errorJson?.error?.message || `Erreur YouTube (${response.status})`;
    throw new Error(message);
  }

  const data = await response.json();

  // 5. Normalisation et assainissement des éléments (élimination des vidéos privées ou supprimées)
  const items = (data.items || [])
    .map((item) => {
      const snippet = item?.snippet;
      const videoId = snippet?.resourceId?.videoId;
      const title = snippet?.title;

      if (!videoId || title === 'Private video' || title === 'Deleted video') {
        return null;
      }

      const thumbnail =
        snippet?.thumbnails?.high?.url ||
        snippet?.thumbnails?.medium?.url ||
        snippet?.thumbnails?.default?.url ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      return {
        videoId,
        title,
        publishedAt: snippet?.publishedAt || '',
        thumbnail,
        url: `https://www.youtube.com/watch?v=${videoId}`
      };
    })
    .filter(Boolean);

  // 6. Mise en cache
  MEMORY_CACHE.set(playlistId, items);
  try {
    sessionStorage.setItem(`yt_cache_${playlistId}`, JSON.stringify(items));
  } catch {
    // Quota sessionStorage dépassé ou bloqué
  }

  return items;
}
