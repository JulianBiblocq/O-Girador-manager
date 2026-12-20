/**
 * Fonctions pures et opérations réseau/persistance de l'éditeur « Vidéo à la une ».
 * Séparées de `useFeaturedVideoEditor.js` pour maintenir chaque module sous 140 lignes utiles.
 */

import {
  fetchPlaylistVideos,
  invalidatePlaylistCache,
  fetchYouTubeVideoOEmbedMeta
} from './youtubeService';
import { extractYouTubeVideoId, extractYouTubePlaylistId } from './mediaUrlUtils';
import { normalizeVideoALaUne, buildVideoALaUneSavePayload } from './videoALaUneConfigHelper';
import { saveStudioSettings } from '../services/commsStudioVitrineService';

/** Déduit le mode source ('configured', 'custom' ou 'manual') depuis le brouillon. */
export function detectFeaturedVideoSourceMode(draft, playlists = []) {
  if (!draft.playlistId && !draft.playlistUrl) return 'manual';
  const match = playlists.some((pl) => pl.playlistId === draft.playlistId);
  return match ? 'configured' : 'custom';
}

/** Déplace une vidéo non épinglée dans la liste `items` sans jamais déplacer la vidéo épinglée n°1. */
export function moveFeaturedVideoItem(draft, index, delta) {
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= draft.items.length) return draft;
  if (draft.items[index]?.isPinned || draft.items[targetIndex]?.isPinned) return draft;
  const copy = [...draft.items];
  [copy[index], copy[targetIndex]] = [copy[targetIndex], copy[index]];
  return normalizeVideoALaUne({ ...draft, items: copy });
}

/** Retire une vidéo du ruban (et réinitialise `url` si c'était la vidéo épinglée). */
export function removeFeaturedVideoItem(draft, videoId) {
  const pinnedId = extractYouTubeVideoId(draft.url);
  const isRemovingPinned = pinnedId === videoId;
  return normalizeVideoALaUne({
    ...draft,
    url: isRemovingPinned ? '' : draft.url,
    pinnedVideoTitle: isRemovingPinned ? '' : draft.pinnedVideoTitle,
    items: draft.items.filter((item) => item.videoId !== videoId)
  });
}

/** Charge une playlist YouTube et fusionne ses vidéos dans le brouillon normalisé. */
export async function loadPlaylistIntoDraft({ baseDraft, apiKey, forceRefresh, signal, t }) {
  const pid = extractYouTubePlaylistId(baseDraft.playlistId || baseDraft.playlistUrl);
  if (!pid) {
    return { draft: null, error: t('lot9Ui.featuredVideoPlaylistInvalid') };
  }
  if (forceRefresh) invalidatePlaylistCache(pid);
  const videos = await fetchPlaylistVideos(pid, apiKey, signal);
  if (!videos.length) {
    return { draft: null, error: t('lot9Ui.featuredVideoPlaylistEmpty') };
  }
  const resolvedItems = videos.map((v) => ({
    videoId: v.videoId,
    title: v.title || '',
    isPinned: false
  }));
  const merged = normalizeVideoALaUne({ ...baseDraft, playlistId: pid, items: resolvedItems });
  return {
    draft: merged,
    status: t('lot9Ui.featuredVideoPlaylistLoaded', { count: merged.items.length })
  };
}

/** Résout une saisie manuelle (URL ou objet du sélecteur) en item prêt à ajouter au ruban. */
export async function resolveManualVideoEntry({ rawInput, currentItems, signal, t }) {
  const isObj = rawInput && typeof rawInput === 'object';
  const rawUrl = isObj ? rawInput.url || rawInput.videoId : rawInput;
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    return { item: null, error: t('lot9Ui.modalVideoUnrecognizedError') };
  }
  if (currentItems.some((item) => item.videoId === videoId)) {
    return { item: null, error: t('lot9Ui.featuredVideoManualDuplicate') };
  }
  let title = isObj ? String(rawInput.title || '').trim() : '';
  if (!title) {
    const meta = await fetchYouTubeVideoOEmbedMeta(videoId, signal);
    title = meta.title || '';
  }
  return { item: { videoId, title, isPinned: false }, isObj };
}

/**
 * Persiste le brouillon « À la une » via `saveStudioSettings` (RBAC Lot 8),
 * avec auto-chargement préalable si une playlist vient d'être saisie sans clic sur Charger.
 */
export async function persistFeaturedVideoDraft({
  groupId,
  draft,
  overrideActive,
  resolvePlaylist,
  t
}) {
  if (!groupId) {
    return { ok: false, error: t('lot9Ui.modalVideoNoGroupError') };
  }
  const shouldBeActive =
    overrideActive !== undefined ? Boolean(overrideActive) : Boolean(draft.active);
  let workingDraft = { ...draft, active: shouldBeActive };

  const hasNoPlaylistItems = workingDraft.items.every((item) => item.isPinned);
  if (shouldBeActive && workingDraft.playlistId && hasNoPlaylistItems) {
    const loaded = await resolvePlaylist(workingDraft, false);
    if (loaded) {
      workingDraft = { ...loaded, active: shouldBeActive };
    }
  }

  const payload = buildVideoALaUneSavePayload(workingDraft);
  if (shouldBeActive && payload.items.length === 0) {
    return { ok: false, error: t('lot9Ui.featuredVideoMissingAnyError') };
  }

  await saveStudioSettings({ groupId, assocPatch: { videoALaUne: payload } });
  return { ok: true, payload };
}
