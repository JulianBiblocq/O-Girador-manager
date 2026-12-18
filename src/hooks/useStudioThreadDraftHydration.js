import { useEffect, useRef } from 'react';
import { loadStudioValidationThreadDraft } from '../utils/studioSocialValidationClient';

/**
 * Applique un brouillon rechargé depuis un sujet Porte-Voix dans l'état du Studio Social
 * (texte, carrousel multi-photos et gabarit Facebook choisi).
 */
export function applyStudioThreadDraft(draft, {
  setActiveValidationThreadId,
  setStudioMode,
  hasSavedDraftRef,
  setPublicationText,
  setMediaList,
  setFacebookLayout
}) {
  if (!draft) return false;
  setActiveValidationThreadId(draft.threadId);
  if (!draft.eventId) setStudioMode('free');
  if (hasSavedDraftRef) hasSavedDraftRef.current = true;
  if (draft.texte) setPublicationText(draft.texte);
  if (Array.isArray(draft.mediaList) && draft.mediaList.length > 0) {
    setMediaList(draft.mediaList);
  }
  if (typeof setFacebookLayout === 'function') {
    setFacebookLayout(draft.facebookLayout || null);
  }
  return true;
}

/**
 * Hook d'hydratation directe d'un sujet Porte-Voix (`?threadId=...`) à l'ouverture du Studio Social.
 */
export function useStudioThreadDraftHydration({
  groupId,
  setActiveValidationThreadId,
  setStudioMode,
  hasSavedDraftRef,
  setPublicationText,
  setMediaList,
  setFacebookLayout,
  t
}) {
  const loadedThreadIdRef = useRef(null);

  useEffect(() => {
    if (!groupId || typeof window === 'undefined') return;
    const urlThreadId = new URLSearchParams(window.location.search).get('threadId');
    if (!urlThreadId || loadedThreadIdRef.current === urlThreadId) return;
    loadedThreadIdRef.current = urlThreadId;

    loadStudioValidationThreadDraft({
      threadId: urlThreadId,
      groupId,
      savedNameFn: (idx) => t('studioSocial.savedPhotoName', { index: idx })
    }).then((draft) => {
      applyStudioThreadDraft(draft, {
        setActiveValidationThreadId,
        setStudioMode,
        hasSavedDraftRef,
        setPublicationText,
        setMediaList,
        setFacebookLayout
      });
    }).catch((err) => console.warn('StudioSocial - Hydratation threadId :', err));
  }, [
    groupId,
    setActiveValidationThreadId,
    setStudioMode,
    hasSavedDraftRef,
    setPublicationText,
    setMediaList,
    setFacebookLayout,
    t
  ]);
}
