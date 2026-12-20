import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useYouTubePlaylists } from './useYouTubePlaylists';
import { parseYouTubeMedia } from '../utils/mediaUrlUtils';
import { normalizeVideoALaUne } from '../utils/videoALaUneConfigHelper';
import {
  moveFeaturedVideoItem,
  pinFeaturedVideoItem,
  removeFeaturedVideoItem
} from '../utils/featuredVideoEditorActions';
import { useFeaturedVideoAsyncActions } from './useFeaturedVideoAsyncActions';

/**
 * Hook partagé par `ModalVideoALaUne` et `FeaturedVideoStudioBlock` pour piloter
 * le champ universel Vidéo / Playlist, les playlists enregistrées et `saveStudioSettings`.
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
  const { playlists: fetchedPlaylists, apiKey } = useYouTubePlaylists(groupId, { includeCredentials: true });
  const playlists = useMemo(
    () => (Array.isArray(playlistsOverride) && playlistsOverride.length > 0 ? playlistsOverride : fetchedPlaylists),
    [playlistsOverride, fetchedPlaylists]
  );

  const [draft, setDraft] = useState(() => normalizeVideoALaUne(videoALaUne));
  const [universalInput, setUniversalInput] = useState('');
  const lastAutoPlaylistRef = useRef('');
  const parsedInput = useMemo(() => parseYouTubeMedia(universalInput), [universalInput]);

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
    groupId, draft, apiKey, universalInput, setUniversalInput, setDraft, applyDraft, onDraftChange, onSaved, t
  });
  const { setErrorMsg, clearFeedback, handleLoadPlaylistFromUrl, handleAddVideoFromInput, handlePinVideoFromInput } = asyncActions;

  useEffect(() => {
    if (!isOpen) return;
    const normalized = normalizeVideoALaUne(videoALaUne);
    const isEmpty = !videoALaUne || (!normalized.url && !normalized.playlistId && normalized.items.length === 0);
    const nextDraft = isEmpty && initialActiveWhenEmpty ? { ...normalized, active: true } : normalized;
    setDraft(nextDraft);
    setUniversalInput('');
    lastAutoPlaylistRef.current = nextDraft.playlistId || '';
    clearFeedback();
  }, [isOpen, videoALaUne, initialActiveWhenEmpty, clearFeedback]);

  const updateField = useCallback(
    (field, value) => {
      setErrorMsg('');
      applyDraft((prev) => ({ ...prev, [field]: value }));
    },
    [applyDraft, setErrorMsg]
  );

  const handleUniversalInputChange = useCallback(
    (value) => {
      setUniversalInput(value);
      setErrorMsg('');
      const parsed = parseYouTubeMedia(value);
      if (parsed?.isPlaylistOnly && parsed.playlistId) {
        const playlistUrl = `https://www.youtube.com/playlist?list=${parsed.playlistId}`;
        applyDraft((prev) => ({ ...prev, playlistId: parsed.playlistId, playlistUrl }));
        if (value.includes('list=') && lastAutoPlaylistRef.current !== parsed.playlistId) {
          lastAutoPlaylistRef.current = parsed.playlistId;
          handleLoadPlaylistFromUrl(value.trim(), false);
        }
      }
    },
    [applyDraft, setErrorMsg, handleLoadPlaylistFromUrl]
  );

  const handleSelectSavedPlaylist = useCallback(
    (pl) => {
      if (!pl?.playlistId) return;
      lastAutoPlaylistRef.current = pl.playlistId;
      setUniversalInput('');
      handleLoadPlaylistFromUrl(`https://www.youtube.com/playlist?list=${pl.playlistId}`, false);
    },
    [handleLoadPlaylistFromUrl]
  );

  const handleClearPlaylist = useCallback(() => {
    lastAutoPlaylistRef.current = '';
    setErrorMsg('');
    applyDraft((prev) => ({ ...prev, playlistId: '', playlistUrl: '' }));
  }, [applyDraft, setErrorMsg]);

  const handleMoveItem = useCallback((idx, delta) => applyDraft((prev) => moveFeaturedVideoItem(prev, idx, delta)), [applyDraft]);
  const handlePinItem = useCallback((vid) => applyDraft((prev) => pinFeaturedVideoItem(prev, vid)), [applyDraft]);
  const handleRemoveItem = useCallback((vid) => applyDraft((prev) => removeFeaturedVideoItem(prev, vid)), [applyDraft]);

  const handleSelectPickedVideo = useCallback(
    (videoObj) => {
      if (!videoObj?.url && !videoObj?.videoId) return;
      const exists = draft.items.some((it) => it.videoId === videoObj.videoId);
      if (exists) handlePinVideoFromInput(videoObj);
      else handleAddVideoFromInput(videoObj);
    },
    [draft.items, handleAddVideoFromInput, handlePinVideoFromInput]
  );

  return {
    groupId, draft, playlists, universalInput, parsedInput, setUniversalInput,
    updateField, handleUniversalInputChange, handleSelectSavedPlaylist, handleClearPlaylist,
    handleMoveItem, handlePinItem, handleRemoveItem, handleSelectPickedVideo,
    ...asyncActions
  };
}
