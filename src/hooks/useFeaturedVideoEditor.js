import { useState, useEffect, useMemo, useCallback } from 'react';
import { useYouTubePlaylists } from './useYouTubePlaylists';
import { extractYouTubePlaylistId } from '../utils/mediaUrlUtils';
import { normalizeVideoALaUne } from '../utils/videoALaUneConfigHelper';
import {
  detectFeaturedVideoSourceMode,
  moveFeaturedVideoItem,
  removeFeaturedVideoItem
} from '../utils/featuredVideoEditorActions';
import { useFeaturedVideoAsyncActions } from './useFeaturedVideoAsyncActions';

/**
 * Hook partagé par `ModalVideoALaUne` et `FeaturedVideoStudioBlock` pour configurer
 * le ruban vidéo « À la une » et persister exclusivement via `saveStudioSettings`.
 */
export function useFeaturedVideoEditor({
  videoALaUne,
  groupId,
  isOpen = true,
  initialActiveWhenEmpty = false,
  playlistsOverride = null,
  onDraftChange = null,
  onSaved = null,
  t
}) {
  const { playlists: fetchedPlaylists, apiKey } = useYouTubePlaylists(groupId, {
    includeCredentials: true
  });
  const playlists = useMemo(
    () =>
      Array.isArray(playlistsOverride) && playlistsOverride.length > 0
        ? playlistsOverride
        : fetchedPlaylists,
    [playlistsOverride, fetchedPlaylists]
  );

  const [draft, setDraft] = useState(() => normalizeVideoALaUne(videoALaUne));
  const [sourceMode, setSourceMode] = useState('manual');
  const [manualUrlInput, setManualUrlInput] = useState('');

  const applyDraft = useCallback(
    (updater) => {
      setDraft((prev) => {
        const next = normalizeVideoALaUne(typeof updater === 'function' ? updater(prev) : updater);
        if (typeof onDraftChange === 'function') onDraftChange(next);
        return next;
      });
    },
    [onDraftChange]
  );

  const asyncActions = useFeaturedVideoAsyncActions({
    groupId,
    draft,
    apiKey,
    manualUrlInput,
    setManualUrlInput,
    setDraft,
    applyDraft,
    onDraftChange,
    onSaved,
    t
  });
  const { setErrorMsg, clearFeedback } = asyncActions;

  useEffect(() => {
    if (!isOpen) return;
    const normalized = normalizeVideoALaUne(videoALaUne);
    const isEmpty =
      !videoALaUne || (!normalized.url && !normalized.playlistId && normalized.items.length === 0);
    const nextDraft =
      isEmpty && initialActiveWhenEmpty ? { ...normalized, active: true } : normalized;
    setDraft(nextDraft);
    setSourceMode(detectFeaturedVideoSourceMode(nextDraft, playlists));
    clearFeedback();
  }, [isOpen, videoALaUne, initialActiveWhenEmpty, playlists, clearFeedback]);

  const updateField = useCallback(
    (field, value) => {
      setErrorMsg('');
      applyDraft((prev) => ({
        ...prev,
        [field]: value,
        ...(field === 'playlistUrl' ? { playlistId: extractYouTubePlaylistId(value) || '' } : {})
      }));
    },
    [applyDraft, setErrorMsg]
  );

  const handleSourceSelection = useCallback(
    (selectedValue) => {
      setErrorMsg('');
      if (selectedValue === 'manual' || selectedValue === 'custom') {
        setSourceMode(selectedValue);
        applyDraft((prev) => ({ ...prev, playlistId: '', playlistUrl: '' }));
        return;
      }
      setSourceMode('configured');
      const playlistUrl = `https://www.youtube.com/playlist?list=${selectedValue}`;
      applyDraft((prev) => ({ ...prev, playlistId: selectedValue, playlistUrl }));
    },
    [applyDraft, setErrorMsg]
  );

  const handleMoveItem = useCallback(
    (idx, delta) => applyDraft((prev) => moveFeaturedVideoItem(prev, idx, delta)),
    [applyDraft]
  );

  const handleRemoveItem = useCallback(
    (vid) => applyDraft((prev) => removeFeaturedVideoItem(prev, vid)),
    [applyDraft]
  );

  return {
    draft,
    playlists,
    sourceMode,
    manualUrlInput,
    setManualUrlInput,
    updateField,
    handleSourceSelection,
    handleMoveItem,
    handleRemoveItem,
    ...asyncActions
  };
}
