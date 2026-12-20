import { useState, useRef, useEffect, useCallback } from 'react';
import { fetchYouTubeVideoOEmbedMeta } from '../utils/youtubeService';
import { extractYouTubeVideoId, extractYouTubePlaylistId } from '../utils/mediaUrlUtils';
import {
  loadPlaylistIntoDraft,
  resolveManualVideoEntry,
  persistFeaturedVideoDraft,
  mapPlaylistResolveError
} from '../utils/featuredVideoEditorActions';

/**
 * Sous-hook des opérations asynchrones de l'éditeur « Vidéo à la une »
 * avec annulation propre `AbortController` et nettoyage des timers au démontage.
 */
export function useFeaturedVideoAsyncActions(ctx) {
  const { groupId, draft, apiKey, universalInput, setUniversalInput, setDraft, applyDraft, onDraftChange, onSaved, t } = ctx;
  const [loadingPlaylist, setLoadingPlaylist] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const abortRef = useRef(null);
  const timerRef = useRef(null);

  const resetAbort = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    return abortRef.current.signal;
  }, []);

  const flashStatus = useCallback((msg) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setStatusMsg(msg);
    if (msg) timerRef.current = setTimeout(() => setStatusMsg(''), 4000);
  }, []);

  const clearFeedback = useCallback(() => {
    setErrorMsg('');
    setStatusMsg('');
  }, []);

  useEffect(() => () => {
    if (abortRef.current) abortRef.current.abort();
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const resolvePlaylist = useCallback(
    async (baseDraft, forceRefresh = false) => {
      setLoadingPlaylist(true);
      setErrorMsg('');
      try {
        const res = await loadPlaylistIntoDraft({ groupId, baseDraft, apiKey, forceRefresh, signal: resetAbort(), t });
        if (res.error) {
          setErrorMsg(res.error);
          return null;
        }
        setDraft(res.draft);
        if (typeof onDraftChange === 'function') onDraftChange(res.draft);
        flashStatus(res.status || '');
        return res.draft;
      } catch (err) {
        if (err?.name !== 'AbortError') setErrorMsg(mapPlaylistResolveError(err, t));
        return null;
      } finally {
        setLoadingPlaylist(false);
      }
    },
    [groupId, apiKey, flashStatus, onDraftChange, resetAbort, setDraft, t]
  );

  const handleLoadPlaylist = useCallback((forceRefresh = true) => resolvePlaylist(draft, forceRefresh), [draft, resolvePlaylist]);

  const handleLoadPlaylistFromUrl = useCallback(
    async (urlOrId, forceRefresh = true) => {
      const pid = extractYouTubePlaylistId(urlOrId);
      if (!pid) {
        setErrorMsg(t('lot9Ui.featuredVideoPlaylistInvalid'));
        return null;
      }
      return resolvePlaylist({ ...draft, playlistId: pid, playlistUrl: `https://www.youtube.com/playlist?list=${pid}` }, forceRefresh);
    },
    [draft, resolvePlaylist, t]
  );

  const applyVideoEntry = useCallback(
    async (rawInput, isPin) => {
      const res = await resolveManualVideoEntry({ rawInput, currentItems: draft.items, allowExisting: isPin, signal: resetAbort(), t });
      if (res.error) {
        setErrorMsg(res.error);
        return false;
      }
      setErrorMsg('');
      applyDraft((prev) =>
        isPin
          ? { ...prev, url: `https://www.youtube.com/watch?v=${res.item.videoId}`, pinnedVideoTitle: res.item.title || '' }
          : { ...prev, items: [...prev.items, res.item] }
      );
      if (!res.isObj) setUniversalInput('');
      flashStatus(t(isPin ? 'lot9Ui.featuredVideoPinnedStatus' : 'lot9Ui.featuredVideoAddedStatus'));
      return true;
    },
    [draft.items, resetAbort, applyDraft, setUniversalInput, flashStatus, t]
  );

  const handleAddVideoFromInput = useCallback((rawInput = universalInput) => applyVideoEntry(rawInput, false), [universalInput, applyVideoEntry]);
  const handlePinVideoFromInput = useCallback((rawInput = universalInput) => applyVideoEntry(rawInput, true), [universalInput, applyVideoEntry]);

  const handlePinnedUrlBlur = useCallback(async () => {
    const vid = extractYouTubeVideoId(draft.url);
    if (!vid || draft.pinnedVideoTitle) return;
    const meta = await fetchYouTubeVideoOEmbedMeta(vid, resetAbort());
    if (meta.title) applyDraft((prev) => ({ ...prev, pinnedVideoTitle: meta.title }));
  }, [draft.url, draft.pinnedVideoTitle, resetAbort, applyDraft]);

  const handleSave = useCallback(
    async (overrideActive) => {
      setSaving(true);
      setErrorMsg('');
      try {
        const res = await persistFeaturedVideoDraft({ groupId, draft, universalInput, overrideActive, resolvePlaylist, signal: resetAbort(), t });
        if (!res.ok) {
          if (res.error) setErrorMsg(res.error);
          return false;
        }
        setDraft(res.payload);
        setUniversalInput('');
        if (typeof onDraftChange === 'function') onDraftChange(res.payload);
        flashStatus(t('studio.communication.videoEnregistreeEtSynchroniseeAvec'));
        if (typeof onSaved === 'function') onSaved(res.payload);
        return true;
      } catch (err) {
        setErrorMsg(t('lot9Ui.modalVideoSaveError', { detail: err?.message || String(err) }));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [groupId, draft, universalInput, resolvePlaylist, resetAbort, setDraft, setUniversalInput, onDraftChange, flashStatus, onSaved, t]
  );

  return {
    loadingPlaylist, saving, statusMsg, errorMsg, setErrorMsg, clearFeedback,
    handleLoadPlaylist, handleLoadPlaylistFromUrl, handleAddVideoFromInput,
    handlePinVideoFromInput, handlePinnedUrlBlur, handleSave
  };
}
