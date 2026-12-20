import { useState, useRef, useEffect, useCallback } from 'react';
import { fetchYouTubeVideoOEmbedMeta } from '../utils/youtubeService';
import { extractYouTubeVideoId } from '../utils/mediaUrlUtils';
import {
  loadPlaylistIntoDraft,
  resolveManualVideoEntry,
  persistFeaturedVideoDraft
} from '../utils/featuredVideoEditorActions';

/**
 * Sous-hook des opérations asynchrones de l'éditeur « Vidéo à la une »
 * avec annulation propre `AbortController` et nettoyage des timers au démontage.
 */
export function useFeaturedVideoAsyncActions(ctx) {
  const { groupId, draft, apiKey, manualUrlInput, setManualUrlInput, setDraft, applyDraft, onDraftChange, onSaved, t } = ctx;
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
    if (msg) {
      timerRef.current = setTimeout(() => setStatusMsg(''), 4000);
    }
  }, []);

  const clearFeedback = useCallback(() => {
    setErrorMsg('');
    setStatusMsg('');
  }, []);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const resolvePlaylist = useCallback(
    async (baseDraft, forceRefresh = false) => {
      setLoadingPlaylist(true);
      setErrorMsg('');
      try {
        const res = await loadPlaylistIntoDraft({ baseDraft, apiKey, forceRefresh, signal: resetAbort(), t });
        if (res.error) {
          setErrorMsg(res.error);
          return null;
        }
        setDraft(res.draft);
        if (typeof onDraftChange === 'function') onDraftChange(res.draft);
        flashStatus(res.status || '');
        return res.draft;
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setErrorMsg(err?.message || t('lot9Ui.featuredVideoPlaylistInvalid'));
        }
        return null;
      } finally {
        setLoadingPlaylist(false);
      }
    },
    [apiKey, flashStatus, onDraftChange, resetAbort, setDraft, t]
  );

  const handleLoadPlaylist = useCallback(
    (forceRefresh = true) => resolvePlaylist(draft, forceRefresh),
    [draft, resolvePlaylist]
  );

  const handlePinnedUrlBlur = useCallback(async () => {
    const vid = extractYouTubeVideoId(draft.url);
    if (!vid || draft.pinnedVideoTitle) return;
    const meta = await fetchYouTubeVideoOEmbedMeta(vid, resetAbort());
    if (meta.title) {
      applyDraft((prev) => ({ ...prev, pinnedVideoTitle: meta.title }));
    }
  }, [draft.url, draft.pinnedVideoTitle, resetAbort, applyDraft]);

  const handleAddManualVideo = useCallback(
    async (rawInput = manualUrlInput) => {
      const res = await resolveManualVideoEntry({ rawInput, currentItems: draft.items, signal: resetAbort(), t });
      if (res.error) {
        setErrorMsg(res.error);
        return false;
      }
      setErrorMsg('');
      applyDraft((prev) => ({ ...prev, items: [...prev.items, res.item] }));
      if (!res.isObj) setManualUrlInput('');
      return true;
    },
    [manualUrlInput, draft.items, resetAbort, applyDraft, setManualUrlInput, t]
  );

  const handleSave = useCallback(
    async (overrideActive) => {
      setSaving(true);
      setErrorMsg('');
      try {
        const res = await persistFeaturedVideoDraft({ groupId, draft, overrideActive, resolvePlaylist, t });
        if (!res.ok) {
          setErrorMsg(res.error);
          return false;
        }
        setDraft(res.payload);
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
    [groupId, draft, resolvePlaylist, setDraft, onDraftChange, flashStatus, onSaved, t]
  );

  return {
    loadingPlaylist,
    saving,
    statusMsg,
    errorMsg,
    setErrorMsg,
    clearFeedback,
    handleLoadPlaylist,
    handlePinnedUrlBlur,
    handleAddManualVideo,
    handleSave
  };
}
