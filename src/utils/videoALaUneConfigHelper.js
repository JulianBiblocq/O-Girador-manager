/**
 * Normalisation SSOT et préparation de sauvegarde pour la configuration « Vidéo à la une ».
 * Assure la rétrocompatibilité stricte des documents historiques `{ active, titre, url }`,
 * l'épinglage en position 0, le dédoublonnage par `videoId` et l'absence totale de `undefined`.
 */

import { extractYouTubeVideoId, extractYouTubePlaylistId } from './mediaUrlUtils.js';

export const DEFAULT_FEATURED_VIDEO_MAX_ITEMS = 12;
export const MIN_FEATURED_VIDEO_MAX_ITEMS = 1;
export const MAX_FEATURED_VIDEO_MAX_ITEMS = 24;

/** Borne strictement `maxItems` entre 1 et 24 (défaut 12). */
export function clampFeaturedVideoMaxItems(rawValue) {
  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_FEATURED_VIDEO_MAX_ITEMS;
  return Math.min(MAX_FEATURED_VIDEO_MAX_ITEMS, Math.max(MIN_FEATURED_VIDEO_MAX_ITEMS, parsed));
}

/** Assainit et dédoublonne la liste des vignettes vidéo par `videoId`. */
function sanitizeVideoItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  const seen = new Set();
  const clean = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const videoId = extractYouTubeVideoId(entry.videoId || entry.url || '');
    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);
    clean.push({
      videoId,
      title: typeof entry.title === 'string' ? entry.title.trim() : '',
      isPinned: Boolean(entry.isPinned)
    });
  }

  return clean;
}

/**
 * Normalise un objet brut `videoALaUne` (Firestore, cache ou brouillon éditeur)
 * vers le schéma canonique rétrocompatible sans aucune valeur `undefined`.
 *
 * @param {Object|null|undefined} raw - Donnée brute `videoALaUne`
 * @returns {{
 *   active: boolean,
 *   titre: string,
 *   url: string,
 *   pinnedVideoTitle: string,
 *   playlistId: string,
 *   playlistUrl: string,
 *   maxItems: number,
 *   items: Array<{ videoId: string, title: string, isPinned: boolean }>,
 *   updatedAt: string
 * }}
 */
export function normalizeVideoALaUne(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const active = Boolean(src.active);
  const titre = typeof src.titre === 'string' ? src.titre.trim() : '';
  const url = typeof src.url === 'string' ? src.url.trim() : '';
  const pinnedVideoTitle = typeof src.pinnedVideoTitle === 'string' ? src.pinnedVideoTitle.trim() : '';
  const playlistUrl = typeof src.playlistUrl === 'string' ? src.playlistUrl.trim() : '';
  const playlistId =
    extractYouTubePlaylistId(typeof src.playlistId === 'string' ? src.playlistId : '') ||
    extractYouTubePlaylistId(playlistUrl) ||
    '';
  const maxItems = clampFeaturedVideoMaxItems(src.maxItems);
  const updatedAt = typeof src.updatedAt === 'string' ? src.updatedAt.trim() : '';

  const dedupedItems = sanitizeVideoItems(src.items);
  const pinnedVideoId = extractYouTubeVideoId(url);
  let orderedItems = dedupedItems;

  if (pinnedVideoId) {
    const existingPinned = dedupedItems.find((item) => item.videoId === pinnedVideoId);
    const remaining = dedupedItems
      .filter((item) => item.videoId !== pinnedVideoId)
      .map((item) => ({ videoId: item.videoId, title: item.title, isPinned: false }));
    const resolvedPinnedTitle = pinnedVideoTitle || existingPinned?.title || titre || '';
    orderedItems = [
      { videoId: pinnedVideoId, title: resolvedPinnedTitle, isPinned: true },
      ...remaining
    ];
  } else {
    orderedItems = dedupedItems.map((item) => ({
      videoId: item.videoId,
      title: item.title,
      isPinned: false
    }));
  }

  return {
    active,
    titre,
    url,
    pinnedVideoTitle,
    playlistId,
    playlistUrl,
    maxItems,
    items: orderedItems.slice(0, maxItems),
    updatedAt
  };
}

/**
 * Construit une charge utile propre prête pour Firestore (`saveStudioSettings` ou `config-modules`).
 * Garantit l'absence totale de champs `undefined` et horodate `updatedAt`.
 */
export function buildVideoALaUneSavePayload(draft) {
  const normalized = normalizeVideoALaUne(draft);
  return {
    ...normalized,
    updatedAt: new Date().toISOString()
  };
}

/** Indique si la configuration « À la une » est active et contient au moins une vidéo valide. */
export function hasActiveFeaturedVideo(raw) {
  const normalized = normalizeVideoALaUne(raw);
  return normalized.active === true && normalized.items.length > 0;
}
