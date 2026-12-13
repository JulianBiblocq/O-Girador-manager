import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { isBlockedByOnboardingSas } from '../utils/lot6PoleAccessUtils';

/** Vérifie si une écoute Dançador privée peut être ouverte (connecté ou Démo, hors sas d'onboarding). */
function canOpenDancadorListener(groupId, profileData) {
  if (!groupId) return false;
  const hasAuth = Boolean(profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
  if (!hasAuth) return false;
  if (profileData && isBlockedByOnboardingSas(profileData)) return false;
  return true;
}

/**
 * Hook pour récupérer le catalogue des pas de danse (`steps`) du groupe courant en temps réel.
 */
export function useDancadorSteps(groupId, profileData = null) {
  const [steps, setSteps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const canListen = canOpenDancadorListener(groupId, profileData);

  useEffect(() => {
    if (!canListen) {
      setSteps([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const q = query(collection(db, 'steps'), where('tenantId', '==', groupId));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setSteps(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
        setLoading(false);
      },
      (err) => {
        console.warn('useDancadorSteps - Lecture non disponible pour ce groupe :', err?.message || err);
        setError(err);
        setSteps([]);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [groupId, canListen]);

  return { steps, loading, error };
}

/**
 * Hook pour récupérer le catalogue des chorégraphies publiées du groupe courant en temps réel.
 */
export function useDancadorChoreographies(groupId, profileData = null) {
  const [choreographies, setChoreographies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const canListen = canOpenDancadorListener(groupId, profileData);

  useEffect(() => {
    if (!canListen) {
      setChoreographies([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const q = query(
      collection(db, 'choreographies'),
      where('tenantId', '==', groupId),
      where('isPublished', '==', true)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setChoreographies(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
        setLoading(false);
      },
      (err) => {
        console.warn('useDancadorChoreographies - Lecture non disponible pour ce groupe :', err?.message || err);
        setError(err);
        setChoreographies([]);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [groupId, canListen]);

  return { choreographies, loading, error };
}

/**
 * Hook pour récupérer le catalogue des dessins de scène (`formations_catalogue`) du groupe courant.
 */
export function useDancadorFormations(groupId, profileData = null) {
  const [formations, setFormations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const canListen = canOpenDancadorListener(groupId, profileData);

  useEffect(() => {
    if (!canListen) {
      setFormations([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    const q = query(collection(db, 'formations_catalogue'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setFormations(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
        setLoading(false);
      },
      (err) => {
        console.error('useDancadorFormations - Erreur de lecture :', err);
        setError(err);
        setFormations([]);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [groupId, canListen]);

  return { formations, loading, error };
}
