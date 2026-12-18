/**
 * Hook temps réel écoutant les publications Studio Social en attente de validation
 * pour l'utilisateur effectif courant (Simulateur de vue 👁️ et Mode Démo inclus).
 */

import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { useViewSimulator } from '../context/ViewSimulatorContext';
import { filterPendingStudioValidationsForProfile } from '../utils/studioValidationFilterUtils';

export { filterPendingStudioValidationsForProfile };

/** Écoute les publications Studio Social en attente pour le `groupId` et applique le filtre strict par badge. */
export function usePendingStudioValidations({
  groupId,
  user,
  profileData = null,
  associationData = null,
  tagsDisponibles = []
}) {
  const { effectiveProfile: simProfile, tagsDisponibles: simTags } = useViewSimulator();
  const [rawThreads, setRawThreads] = useState([]);
  const [loading, setLoading] = useState(true);

  const activeProfile = simProfile || profileData;
  const catalogTags = tagsDisponibles?.length > 0
    ? tagsDisponibles
    : (simTags?.length > 0 ? simTags : (associationData?.tagsDisponibles || []));

  useEffect(() => {
    const hasAuthSession = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthSession) {
      setRawThreads([]);
      setLoading(false);
      return undefined;
    }

    let unsubscribe = null;
    try {
      const q = query(
        collection(db, 'forum'),
        where('studioValidationGroupId', '==', groupId)
      );
      unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() || {};
            if (data.isStudioValidationPending === true && data.validationData?.statut === 'en_attente') {
              list.push({ id: docSnap.id, ...data });
            }
          });
          setRawThreads(list);
          setLoading(false);
        },
        (err) => {
          console.warn('usePendingStudioValidations - Erreur écoute forum :', err);
          setRawThreads([]);
          setLoading(false);
        }
      );
    } catch (err) {
      console.warn('usePendingStudioValidations - Erreur initialisation :', err);
      setRawThreads([]);
      setLoading(false);
    }

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [groupId, user?.uid]);

  const pendingStudioValidations = useMemo(
    () => filterPendingStudioValidationsForProfile({
      threads: rawThreads,
      profileData: activeProfile,
      user,
      associationData,
      tagsDisponibles: catalogTags
    }),
    [rawThreads, activeProfile, user, associationData, catalogTags]
  );

  return { pendingStudioValidations, loadingStudioValidations: loading };
}
