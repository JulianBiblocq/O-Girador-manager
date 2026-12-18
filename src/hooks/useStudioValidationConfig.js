/**
 * Hook temps réel exposant la configuration du circuit de validation Studio Social
 * (`studioValidationConfig`) et les salons Porte-Voix de l'association.
 */

import { useState, useEffect, useMemo } from 'react';
import { doc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { normalizeStudioValidationConfigClient } from '../utils/studioValidationPolicyUtils';

/** Écoute `associations/{groupId}` et `forum_channels` pour piloter le circuit de validation Studio. */
export function useStudioValidationConfig({ groupId, user }) {
  const [assocDoc, setAssocDoc] = useState(null);
  const [forumChannels, setForumChannels] = useState([]);

  useEffect(() => {
    if (!groupId || (!user?.uid && !isDemoMode())) {
      setAssocDoc(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'associations', groupId),
      (snap) => setAssocDoc(snap.exists() ? snap.data() : null),
      (err) => console.warn('useStudioValidationConfig - Erreur association :', err)
    );
    return () => unsub();
  }, [groupId, user?.uid]);

  useEffect(() => {
    if (!groupId || (!user?.uid && !isDemoMode())) {
      setForumChannels([]);
      return;
    }
    const q = query(collection(db, 'forum_channels'), where('groupId', '==', groupId));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = [];
        snap.forEach((docSnap) => list.push({ id: docSnap.id, ...docSnap.data() }));
        list.sort((a, b) => Number(a.order ?? 999) - Number(b.order ?? 999));
        setForumChannels(list);
      },
      (err) => console.warn('useStudioValidationConfig - Erreur salons :', err)
    );
    return () => unsub();
  }, [groupId, user?.uid]);

  const validationConfig = useMemo(
    () => normalizeStudioValidationConfigClient(assocDoc || {}),
    [assocDoc]
  );

  return { validationConfig, forumChannels, assocDoc };
}
