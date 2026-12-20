/**
 * Cache mémoire et `sessionStorage` dédié aux playlists YouTube afin d'éviter
 * toute requête réseau redondante durant la session navigateur.
 */

const MEMORY_CACHE = new Map();

/** Purge explicitement le cache mémoire et `sessionStorage` pour une playlist donnée. */
export function invalidatePlaylistCache(playlistId) {
  if (!playlistId) return;
  MEMORY_CACHE.delete(playlistId);
  try {
    sessionStorage.removeItem(`yt_cache_${playlistId}`);
  } catch {
    // sessionStorage indisponible ou désactivé
  }
}

/** Lit les vidéos en cache mémoire ou `sessionStorage` pour une playlist donnée. */
export function readCachedPlaylist(playlistId) {
  if (MEMORY_CACHE.has(playlistId)) return MEMORY_CACHE.get(playlistId);
  try {
    const raw = sessionStorage.getItem(`yt_cache_${playlistId}`);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) {
      MEMORY_CACHE.set(playlistId, parsed);
      return parsed;
    }
  } catch {
    // sessionStorage indisponible
  }
  return null;
}

/** Enregistre la liste normalisée des vidéos en mémoire et dans `sessionStorage`. */
export function writeCachedPlaylist(playlistId, items) {
  MEMORY_CACHE.set(playlistId, items);
  try {
    sessionStorage.setItem(`yt_cache_${playlistId}`, JSON.stringify(items));
  } catch {
    // Quota sessionStorage dépassé ou bloqué
  }
}
