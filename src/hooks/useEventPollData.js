import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { isMemberArchived } from '../utils/memberUtils';
import { useTranslation } from '../components/LanguageContext';

/**
 * Hook dédié à la synchronisation Firestore temps réel des créneaux d'un sondage (`pollGroupId`),
 * de la liste des membres actifs et de l'historique des créneaux déjà validés en entonnoir.
 */
export default function useEventPollData({
  event,
  propAllUsers,
  pupitresList = [],
  defaultMemberLabel = ''
}) {
  const { t } = useTranslation();
  const effectiveMemberFallback = defaultMemberLabel || t('eventCarpoolUi.memberFallback');
  const [pollEvents, setPollEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fallbackUsers, setFallbackUsers] = useState([]);

  // Synchronisation temps réel de tous les créneaux partageant le même pollGroupId
  useEffect(() => {
    const targetGroupId = event?.groupId;
    if (!targetGroupId || !event?.pollGroupId) return undefined;

    const q = query(
      collection(db, 'events'),
      where('groupId', '==', targetGroupId),
      where('pollGroupId', '==', event.pollGroupId)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) => list.push({ id: docSnap.id, ...docSnap.data() }));
        list.sort((a, b) => (a.optionIndex || 0) - (b.optionIndex || 0));
        setPollEvents(list);
        setLoading(false);
      },
      (err) => {
        console.error('useEventPollData - Erreur query snapshot :', err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [event?.groupId, event?.pollGroupId]);

  // Écouteur de repli uniquement si `allUsers` n'est pas fourni par le parent
  useEffect(() => {
    if (Array.isArray(propAllUsers) || !event?.groupId) return undefined;
    const q = query(collection(db, 'users'), where('groupId', '==', event.groupId));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = [];
        snapshot.forEach((uDoc) => list.push({ id: uDoc.id, ...uDoc.data() }));
        setFallbackUsers(list);
      },
      (err) => {
        console.warn('useEventPollData - Erreur lecture utilisateurs de repli :', err);
      }
    );
    return () => unsubscribe();
  }, [propAllUsers, event?.groupId]);

  const effectiveUsers = useMemo(() => {
    const source = Array.isArray(propAllUsers) ? propAllUsers : fallbackUsers;
    return source.filter((u) => u && !isMemberArchived(u));
  }, [propAllUsers, fallbackUsers]);

  const allUsersMap = useMemo(() => {
    const map = {};
    effectiveUsers.forEach((u) => {
      const uid = u.id || u.uid;
      if (!uid) return;
      map[uid] = {
        ...u,
        id: uid,
        name: `${u.prenom || ''} ${u.nom || ''}`.trim() || u.displayName || effectiveMemberFallback,
        photoURL: u.photoURL || ''
      };
    });
    return map;
  }, [effectiveUsers, effectiveMemberFallback]);

  const isPupitreDispatch =
    event?.pollMode === 'pupitre_dispatch' ||
    pollEvents.some((ev) => ev.pollMode === 'pupitre_dispatch');

  const openPollEvents = useMemo(() => {
    const open = pollEvents.filter((ev) => ev.status === 'sondage' || ev.isPoll === true);
    return open.length > 0 ? open : pollEvents;
  }, [pollEvents]);

  const validatedHistory = useMemo(() => {
    const map = new Map();
    [event, ...pollEvents].forEach((src) => {
      if (Array.isArray(src?.pollValidatedHistory)) {
        src.pollValidatedHistory.forEach((item) => {
          if (item?.pupitre) map.set(item.pupitre, item);
        });
      }
      if (src?.status === 'confirme' && Array.isArray(src?.pollAssignedPupitres)) {
        src.pollAssignedPupitres.forEach((p) => {
          if (!map.has(p)) {
            map.set(p, {
              pupitre: p,
              eventId: src.id,
              date: src.dateDebut || src.date,
              titre: src.titre
            });
          }
        });
      }
    });
    return Array.from(map.values());
  }, [event, pollEvents]);

  const pollTargetPupitres = event?.pollTargetPupitres;
  const effectiveTargetPupitres = useMemo(() => {
    const validatedSet = new Set(validatedHistory.map((h) => h.pupitre));
    let baseList = pupitresList;
    if (Array.isArray(pollTargetPupitres) && pollTargetPupitres.length > 0) {
      baseList = pollTargetPupitres;
    } else {
      const fromSibling = openPollEvents.find(
        (ev) => Array.isArray(ev.pollTargetPupitres) && ev.pollTargetPupitres.length > 0
      );
      if (fromSibling) baseList = fromSibling.pollTargetPupitres;
    }
    return baseList.filter((p) => !validatedSet.has(p));
  }, [pollTargetPupitres, openPollEvents, pupitresList, validatedHistory]);

  return {
    pollEvents,
    loading,
    effectiveUsers,
    allUsersMap,
    isPupitreDispatch,
    openPollEvents,
    validatedHistory,
    effectiveTargetPupitres
  };
}
