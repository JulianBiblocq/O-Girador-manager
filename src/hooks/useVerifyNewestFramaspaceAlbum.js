import { useState, useEffect, useMemo, useCallback } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { computeNewestDocumentId, isFramaspaceShareDoc } from '../utils/varalNewestDocHelper';

// Cache mémoire par identifiant de document pour ne jamais répéter l'appel WebDAV
const verificationCache = new Map();

/**
 * Calcule `newestDocumentId` (Option 2A) et vérifie silencieusement (1 seul appel)
 * le candidat n°1 s'il s'agit d'un partage Framaspace dont `mediaCount` n'est pas encore connu.
 * Si le dossier s'avère vide, il est mémorisé dans `emptyAlbumIds` pour basculer
 * immédiatement le badge « ✨ Nouveau » sur le véritable dernier document publié.
 */
export function useVerifyNewestFramaspaceAlbum({ documents, eventsById, groupId }) {
  const [emptyAlbumIds, setEmptyAlbumIds] = useState(() => new Set());
  const markEmptyAlbum = useCallback((docId) => {
    if (!docId) return;
    setEmptyAlbumIds((prev) => (prev.has(docId) ? prev : new Set(prev).add(docId)));
  }, []);

  const newestDocumentId = useMemo(
    () => computeNewestDocumentId(documents, eventsById, Date.now(), emptyAlbumIds),
    [documents, eventsById, emptyAlbumIds]
  );

  const candidateDoc = useMemo(
    () => (newestDocumentId ? (documents || []).find((d) => d.id === newestDocumentId) || null : null),
    [documents, newestDocumentId]
  );

  const candidateId = candidateDoc?.id || '';
  const candidateUrl = candidateDoc?.fileUrl || '';
  const candidateEventId = candidateDoc?.eventId || null;
  const hasKnownCount = typeof candidateDoc?.mediaCount === 'number';
  const isCandidateShare = Boolean(candidateDoc && isFramaspaceShareDoc(candidateDoc));

  useEffect(() => {
    if (isDemoMode() || !groupId || !candidateId || !candidateUrl || !isCandidateShare || hasKnownCount) {
      return undefined;
    }

    const cachedState = verificationCache.get(candidateId);
    if (cachedState === 'empty') {
      markEmptyAlbum(candidateId);
      return undefined;
    }
    if (cachedState) return undefined;

    let cancelled = false;
    verificationCache.set(candidateId, 'pending');

    const checkAlbum = async () => {
      try {
        const getMediaFn = httpsCallable(functions, 'getFramaspaceAlbumMedia');
        const res = await getMediaFn({
          shareUrl: candidateUrl.trim(),
          albumUrl: candidateUrl.trim(),
          groupId,
          docId: candidateId,
          eventId: candidateEventId
        });
        const data = res?.data || {};
        const isEmpty = data.success === true && (
          data.mediaCount === 0 ||
          (Array.isArray(data.items) && data.items.length === 0)
        );
        if (isEmpty) {
          verificationCache.set(candidateId, 'empty');
          if (!cancelled) markEmptyAlbum(candidateId);
        } else if (data.success === true) {
          verificationCache.set(candidateId, 'non-empty');
        } else {
          verificationCache.set(candidateId, 'error');
        }
      } catch {
        verificationCache.set(candidateId, 'error');
      }
    };

    checkAlbum();
    return () => {
      cancelled = true;
    };
  }, [candidateId, candidateUrl, candidateEventId, groupId, hasKnownCount, isCandidateShare, markEmptyAlbum]);

  return { newestDocumentId, emptyAlbumIds };
}
