import { useState, useEffect, useCallback, useRef } from 'react';
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { canonicalizeGroupId, buildGroupQueryVariants } from '../utils/tenantUtils';
import {
  isTestOrE2ESequence,
  processSequencerDoc,
  processAudioMasterDoc,
  buildSortedSequencerCatalog
} from '../utils/sequencerDocProcessor';
import { loadSequencerStorageFiles } from '../utils/sequencerStorageLoader';

export { isTestOrE2ESequence };

/**
 * Hook unifié pour récupérer l'ensemble des morceaux, motifs (patterns),
 * sections et préréglages (presets) de Sequenciador O Girador, qu'ils proviennent
 * de Firestore ou de Firebase Storage, sans exclure les créations privées de l'association.
 *
 * @param {string} rawGroupId - Identifiant de l'association
 * @returns {{ rhythms: Array, loading: boolean, error: any, refresh: Function }}
 */
export function useSequencerFirestoreData(rawGroupId) {
  const groupId = typeof rawGroupId === 'string' ? rawGroupId.trim() : '';
  const [rhythms, setRhythms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const unsubsRef = useRef([]);

  const cleanupListeners = useCallback(() => {
    unsubsRef.current.forEach((unsub) => {
      try {
        if (typeof unsub === 'function') unsub();
      } catch {}
    });
    unsubsRef.current = [];
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    cleanupListeners();
    if (!groupId) {
      setRhythms([]);
      setLoading(false);
      return;
    }

    try {
      const canonicalGroup = canonicalizeGroupId(groupId) || groupId.toLowerCase();
      const groupVariants = buildGroupQueryVariants(groupId);

      // 1. Résolution des identifiants membres et découpage par lots de 10 (limite Firestore 'in')
      const memberIdsSet = new Set();
      if (auth.currentUser?.uid) memberIdsSet.add(auth.currentUser.uid);

      if (canonicalGroup) {
        try {
          const usersSnap = await getDocs(
            query(collection(db, 'users'), where('groupId', '==', canonicalGroup))
          );
          usersSnap.docs.forEach((d) => memberIdsSet.add(d.id));
        } catch (userErr) {
          console.warn(
            'useSequencerFirestoreData - Impossible de lister les utilisateurs par groupId :',
            userErr
          );
        }
        memberIdsSet.add(canonicalGroup);
      }

      const memberIds = Array.from(memberIdsSet);
      const chunks = [];
      for (let i = 0; i < memberIds.length; i += 10) {
        chunks.push(memberIds.slice(i, i + 10));
      }

      const itemsMap = new Map();
      const mergeAndSet = () => {
        setRhythms(buildSortedSequencerCatalog(itemsMap));
        setLoading(false);
      };

      const subscribeMapped = (q, mapDoc, label, onErrorFallback = null) => {
        try {
          const unsub = onSnapshot(
            q,
            (snap) => {
              snap.docs.forEach((d) => {
                const item = mapDoc(d);
                if (item) itemsMap.set(d.id, item);
              });
              mergeAndSet();
            },
            (err) => {
              console.warn(`useSequencerFirestoreData - ${label} :`, err);
              if (onErrorFallback) onErrorFallback();
            }
          );
          unsubsRef.current.push(unsub);
        } catch {
          if (onErrorFallback) onErrorFallback();
        }
      };

      // Stratégie de repli par requêtes ciblées si l'écoute globale est refusée
      const listenCollectionTargeted = (colName, colRef) => {
        const mapper = (d) => processSequencerDoc(d, colName);
        if (groupVariants.length > 0) {
          const qGroup = query(colRef, where('groupId', 'in', groupVariants.slice(0, 10)));
          subscribeMapped(qGroup, mapper, `${colName} groupVariants`);
        }
        chunks.forEach((chunk) => {
          subscribeMapped(query(colRef, where('ownerId', 'in', chunk)), mapper, `${colName} owner chunk`);
        });
        subscribeMapped(query(colRef, where('visibility', '==', 'public')), mapper, `${colName} public`);
      };

      // 2. Écoute directe et temps réel des collections Sequenciador
      ['presets', 'sections', 'patterns', 'audio_masters'].forEach((colName) => {
        const colRef = collection(db, colName);
        subscribeMapped(
          colRef,
          (d) => processSequencerDoc(d, colName),
          `Écoute directe ${colName} (repli ciblé)`,
          () => listenCollectionTargeted(colName, colRef)
        );
      });

      // 3. Écoute ciblée des Audio Masters rattachés au tenant actif
      if (canonicalGroup) {
        const qAMTenant = query(
          collection(db, 'audio_masters'),
          where('tenantId', '==', canonicalGroup)
        );
        subscribeMapped(qAMTenant, processAudioMasterDoc, 'Audio Masters');
      }

      // 4. Chargement des fichiers physiques Firebase Storage
      loadSequencerStorageFiles({ groupId, canonicalGroup, itemsMap }).then(mergeAndSet);
    } catch (err) {
      console.error("useSequencerFirestoreData - Erreur d'initialisation :", err);
      setError(err);
      setLoading(false);
    }
  }, [groupId, cleanupListeners]);

  useEffect(() => {
    fetchData();
    return () => cleanupListeners();
  }, [fetchData, cleanupListeners]);

  return { rhythms, loading, error, refresh: fetchData };
}
