import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { calculateKitStatus, DEFAULT_REGIE_KITS, buildDefaultRegieKits } from '../utils/kitUtils';
import {
  addCollectiveKitRemote,
  updateCollectiveKitRemote,
  deleteCollectiveKitRemote
} from '../services/logisticsLutherieService';

export { calculateKitStatus, DEFAULT_REGIE_KITS, buildDefaultRegieKits };

/**
 * Hook de synchronisation temps réel des mallettes et trousses collectives régie.
 *
 * @param {string} groupId Identifiant de l'association
 * @param {Function|null} [t=null] Fonction de traduction optionnelle
 */
export function useCollectiveKits(groupId, t = null) {
  const [kits, setKits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const cleanGroupId = (groupId || '').trim().toLowerCase();

  useEffect(() => {
    if (!cleanGroupId) {
      setKits([]);
      setLoading(false);
      return;
    }

    if (isDemoMode()) {
      const defaults = buildDefaultRegieKits(t);
      setKits(defaults.map((k, idx) => ({ ...k, id: `demo-kit-${idx + 1}`, groupId: cleanGroupId })));
      setLoading(false);
      return;
    }
    if (!auth?.currentUser?.uid) {
      setKits([]);
      setLoading(false);
      return;
    }

    const colRef = collection(db, 'collective_kits');
    const q = query(colRef, where('groupId', '==', cleanGroupId));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loadedKits = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data()
        }));
        setKits(loadedKits);
        setLoading(false);
      },
      (err) => {
        console.error("Erreur écoute collective_kits :", err);
        setError(err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [cleanGroupId, t]);

  const addKit = async (kitData) => {
    if (!cleanGroupId) return null;
    const docData = {
      ...kitData,
      groupId: cleanGroupId,
      derniereVerification: new Date().toISOString()
    };
    return await addCollectiveKitRemote({ groupId: cleanGroupId, kitData: docData });
  };

  const updateKit = async (kitId, updateData) => {
    if (!kitId) return;
    return await updateCollectiveKitRemote({ groupId: cleanGroupId, kitId, updates: updateData });
  };

  const deleteKit = async (kitId) => {
    if (!kitId) return;
    return await deleteCollectiveKitRemote({ groupId: cleanGroupId, kitId });
  };

  const initDefaultKits = async () => {
    if (!cleanGroupId) return;
    const defaults = buildDefaultRegieKits(t);
    for (const kit of defaults) {
      await addKit(kit);
    }
  };

  return {
    kits,
    loading,
    error,
    addKit,
    updateKit,
    deleteKit,
    initDefaultKits
  };
}
