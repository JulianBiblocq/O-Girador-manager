/**
 * Fonctions pures et opérations réseau/persistance de l'éditeur « Vidéo à la une ».
 * Séparées des hooks pour maintenir chaque module bien en dessous des plafonds.
 */

import {
  resolvePlaylistItemsHybrid,
  fetchYouTubeVideoOEmbedMeta
} from './youtubeService';
import {
  parseYouTubeMedia,
  extractYouTubeVideoId,
  extractYouTubePlaylistId
} from './mediaUrlUtils';
import { normalizeVideoALaUne, buildVideoALaUneSavePayload } from './videoALaUneConfigHelper';
import { saveStudioSettings } from '../services/commsStudioVitrineService';

/** Mappe explicitement les erreurs de playlist (non répertoriée / clé API requise). */
export function mapPlaylistResolveError(err, t) {
  const reason = err?.details?.reason;
  const code = String(err?.code || '');
  const message = String(err?.message || '');
  if (
    reason === 'playlist_requires_api_key_or_public' ||
    message.includes('PLAYLIST_UNLISTED_OR_API_KEY_REQUIRED') ||
    code.includes('failed-precondition')
  ) {
    return t('lot9Ui.featuredVideoPlaylistUnlistedError');
  }
  return message || t('lot9Ui.featuredVideoPlaylistInvalid');
}

/** Déplace une vidéo non épinglée dans la liste `items` sans bouger la vidéo épinglée n°1. */
export function moveFeaturedVideoItem(draft, index, delta) {
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= draft.items.length) return draft;
  if (draft.items[index]?.isPinned || draft.items[targetIndex]?.isPinned) return draft;
  const copy = [...draft.items];
  [copy[index], copy[targetIndex]] = [copy[targetIndex], copy[index]];
  return normalizeVideoALaUne({ ...draft, items: copy });
}

/** Épingle une vidéo déjà présente dans `items` en position 0 sans doublon. */
export function pinFeaturedVideoItem(draft, videoId) {
  const target = draft.items.find((item) => item.videoId === videoId);
  if (!target) return draft;
  return normalizeVideoALaUne({
    ...draft,
    url: `https://www.youtube.com/watch?v=${target.videoId}`,
    pinnedVideoTitle: target.title || ''
  });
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

/** Charge une playlist YouTube via la passerelle hybride (API -> RSS sans clé -> Démo). */
export async function loadPlaylistIntoDraft({ groupId, baseDraft, apiKey, forceRefresh, signal, t }) {
  const pid = extractYouTubePlaylistId(baseDraft.playlistId || baseDraft.playlistUrl);
  if (!pid) {
    return { draft: null, error: t('lot9Ui.featuredVideoPlaylistInvalid') };
  }
  const res = await resolvePlaylistItemsHybrid({
    groupId,
    playlistId: pid,
    apiKey,
    maxItems: baseDraft.maxItems,
    forceRefresh,
    signal
  });
  const videos = res?.items || [];
  if (!videos.length) {
    return { draft: null, error: t('lot9Ui.featuredVideoPlaylistEmpty') };
  }
  const resolvedItems = videos.map((v) => ({
    videoId: v.videoId,
    title: v.title || '',
    isPinned: false
  }));
  const merged = normalizeVideoALaUne({
    ...baseDraft,
    playlistId: pid,
    playlistUrl: `https://www.youtube.com/playlist?list=${pid}`,
    items: resolvedItems
  });
  return {
    draft: merged,
    status: t('lot9Ui.featuredVideoPlaylistLoaded', { count: merged.items.length })
  };
}

/** Résout une saisie vidéo (URL ou objet du sélecteur) avec récupération oEmbed sans clé. */
export async function resolveManualVideoEntry({ rawInput, currentItems, allowExisting = false, signal, t }) {
  const isObj = rawInput && typeof rawInput === 'object';
  const rawUrl = isObj ? rawInput.url || rawInput.videoId : rawInput;
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    return { item: null, error: t('lot9Ui.modalVideoUnrecognizedError') };
  }
  const existing = currentItems.find((item) => item.videoId === videoId);
  if (existing && !allowExisting) {
    return { item: null, error: t('lot9Ui.featuredVideoManualDuplicate') };
  }
  let title = isObj ? String(rawInput.title || '').trim() : existing?.title || '';
  if (!title) {
    const meta = await fetchYouTubeVideoOEmbedMeta(videoId, signal);
    title = meta.title || '';
  }
  return { item: { videoId, title, isPinned: false }, isObj };
}

/** Persiste le brouillon via `saveStudioSettings` avec auto-résolution préalable. */
export async function persistFeaturedVideoDraft({
  groupId,
  draft,
  universalInput = '',
  overrideActive,
  resolvePlaylist,
  signal,
  t
}) {
  if (!groupId) return { ok: false, error: t('lot9Ui.modalVideoNoGroupError') };
  const shouldBeActive = overrideActive !== undefined ? Boolean(overrideActive) : Boolean(draft.active);
  let workingDraft = { ...draft, active: shouldBeActive };

  const parsed = universalInput.trim() ? parseYouTubeMedia(universalInput) : null;
  if (shouldBeActive && parsed?.isPlaylistOnly && parsed.playlistId) {
    workingDraft = normalizeVideoALaUne({
      ...workingDraft,
      playlistId: parsed.playlistId,
      playlistUrl: `https://www.youtube.com/playlist?list=${parsed.playlistId}`
    });
  } else if (shouldBeActive && parsed?.isSingleVideo && parsed.videoId) {
    if (!workingDraft.items.some((item) => item.videoId === parsed.videoId)) {
      const added = await resolveManualVideoEntry({ rawInput: universalInput, currentItems: workingDraft.items, signal, t });
      if (added.item) workingDraft = normalizeVideoALaUne({ ...workingDraft, items: [...workingDraft.items, added.item] });
    }
  }

  const hasNoPlaylistItems = workingDraft.items.every((item) => item.isPinned);
  if (shouldBeActive && workingDraft.playlistId && hasNoPlaylistItems) {
    const loaded = await resolvePlaylist(workingDraft, false);
    if (!loaded) return { ok: false, error: null };
    workingDraft = { ...loaded, active: shouldBeActive };
  }

  const payload = buildVideoALaUneSavePayload(workingDraft);
  if (shouldBeActive && payload.items.length === 0) {
    return { ok: false, error: t('lot9Ui.featuredVideoMissingAnyError') };
  }
  await saveStudioSettings({ groupId, assocPatch: { videoALaUne: payload } });
  return { ok: true, payload };
}
