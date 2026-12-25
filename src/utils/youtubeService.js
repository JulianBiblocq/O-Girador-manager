/**
 * Service de communication avec l'API YouTube Data v3 (playlistItems.list),
 * l'endpoint oEmbed sans clé et la résolution hybride serveur (clé privée -> RSS public).
 */

import { extractYouTubeVideoId } from './mediaUrlUtils.js';
import { isDemoMode } from '../demo/demoManager.js';
import { isCaptureMode, getDemoVideoPosterDataUri } from './captureModeUtils.js';
import { resolveYoutubePlaylistSettings } from '../services/commsStudioVitrineService.js';
import {
  invalidatePlaylistCache,
  readCachedPlaylist,
  writeCachedPlaylist
} from './youtubeCacheHelper.js';

export { invalidatePlaylistCache };

/**
 * Récupère les métadonnées légères (titre) d'une vidéo YouTube via oEmbed (sans clé API).
 * Retourne un repli silencieux `{ videoId, title: '' }` en cas d'erreur réseau ou d'annulation.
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
 * Récupère les vidéos d'une playlist YouTube via l'API Data v3 côté navigateur.
 */
export async function fetchPlaylistVideos(playlistId, apiKey, signal) {
  if (!playlistId) return [];
  const cached = readCachedPlaylist(playlistId);
  if (cached) return cached;

  const effectiveKey =
    apiKey ||
    import.meta.env.VITE_YOUTUBE_API_KEY ||
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
    import.meta.env.VITE_FIREBASE_API_KEY;
  if (!effectiveKey) {
    throw new Error("Clé API YouTube manquante (VITE_YOUTUBE_API_KEY). Veuillez la renseigner dans l'environnement.");
  }

  const endpoint = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(effectiveKey)}`;
  const response = await fetch(endpoint, signal ? { signal } : undefined);
  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson?.error?.message || `Erreur YouTube (${response.status})`);
  }

  const data = await response.json();
  const items = (data.items || [])
    .map((item) => {
      const snippet = item?.snippet;
      const videoId = snippet?.resourceId?.videoId;
      const title = snippet?.title;
      if (!videoId || title === 'Private video' || title === 'Deleted video') return null;
      const offlineDemo = isDemoMode() || isCaptureMode();
      const thumbnail = offlineDemo
        ? getDemoVideoPosterDataUri(title || videoId)
        : (snippet?.thumbnails?.high?.url ||
          snippet?.thumbnails?.medium?.url ||
          snippet?.thumbnails?.default?.url ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
      return {
        videoId,
        title,
        publishedAt: snippet?.publishedAt || '',
        thumbnail,
        url: `https://www.youtube.com/watch?v=${videoId}`
      };
    })
    .filter(Boolean);

  writeCachedPlaylist(playlistId, items);
  return items;
}

/**
 * Résout une playlist de manière hybride : cache, clé API client directe,
 * ou callable serveur `resolve_youtube_playlist` (clé privée -> RSS sans clé -> Démo).
 */
export async function resolvePlaylistItemsHybrid({
  groupId,
  playlistId,
  apiKey = '',
  maxItems = 12,
  forceRefresh = false,
  signal
}) {
  if (!playlistId) return { items: [], playlistTitle: '', source: 'empty' };
  if (forceRefresh) invalidatePlaylistCache(playlistId);

  const cached = !forceRefresh ? readCachedPlaylist(playlistId) : null;
  if (cached) return { items: cached.slice(0, maxItems), playlistTitle: '', source: 'cache' };

  const clientKey = String(apiKey || '').trim();
  if (!isDemoMode() && clientKey) {
    try {
      const apiVideos = await fetchPlaylistVideos(playlistId, clientKey, signal);
      if (apiVideos.length > 0) {
        return { items: apiVideos.slice(0, maxItems), playlistTitle: '', source: 'youtube_api' };
      }
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
    }
  }

  const res = await resolveYoutubePlaylistSettings({ groupId, playlistId, maxItems });
  const offlineDemo = isDemoMode() || isCaptureMode();
  const items = (res?.items || [])
    .filter((entry) => entry?.videoId)
    .map((entry) => ({
      videoId: entry.videoId,
      title: entry.title || '',
      publishedAt: '',
      thumbnail: offlineDemo
        ? getDemoVideoPosterDataUri(entry.title || entry.videoId)
        : `https://i.ytimg.com/vi/${entry.videoId}/hqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${entry.videoId}`
    }));

  if (items.length > 0) writeCachedPlaylist(playlistId, items);
  return { items, playlistTitle: res?.playlistTitle || '', source: res?.source || 'youtube_rss' };
}
