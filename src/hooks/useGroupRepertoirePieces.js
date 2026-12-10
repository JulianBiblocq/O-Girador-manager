import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { canonicalizeGroupId } from '../utils/tenantUtils';
import { extractPieceDisplayTitle } from '../utils/repertoirePreviewHelpers';

/**
 * Écoute en temps réel la collection `associations/{groupId}/repertoire` avec repli minuscule.
 * Retourne toutes les pièces triées par titre ainsi que les pièces actives (hors archives).
 */
export function useGroupRepertoirePieces(groupId) {
  const [pieces, setPieces] = useState([]);
  const [loading, setLoading] = useState(Boolean(groupId));

  useEffect(() => {
    const rawGroup = groupId || '';
    const targetGroupId = canonicalizeGroupId(rawGroup) || rawGroup;
    if (!targetGroupId) {
      setPieces([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let unsubFallback = null;
    const sortPieces = (list) =>
      list.sort((a, b) => extractPieceDisplayTitle(a, '').localeCompare(extractPieceDisplayTitle(b, '')));

    const colRef = collection(db, 'associations', targetGroupId, 'repertoire');
    const unsubscribe = onSnapshot(colRef, (snap) => {
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));

      if (list.length === 0 && targetGroupId !== targetGroupId.toLowerCase()) {
        if (unsubFallback) unsubFallback();
        const fallbackRef = collection(db, 'associations', targetGroupId.toLowerCase(), 'repertoire');
        unsubFallback = onSnapshot(fallbackRef, (fallbackSnap) => {
          const fallbackList = [];
          fallbackSnap.forEach((d) => fallbackList.push({ id: d.id, ...d.data() }));
          setPieces(sortPieces(fallbackList));
          setLoading(false);
        }, () => {
          setPieces([]);
          setLoading(false);
        });
        return;
      }

      setPieces(sortPieces(list));
      setLoading(false);
    }, () => {
      setLoading(false);
    });

    return () => {
      unsubscribe();
      if (unsubFallback) unsubFallback();
    };
  }, [groupId]);

  const activePieces = useMemo(
    () => pieces.filter((p) => p && !p.isArchived && !p.archived && p.statutSaison !== 'archive'),
    [pieces]
  );

  return { pieces, activePieces, loading };
}
