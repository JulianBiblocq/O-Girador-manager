import { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { getEffectiveMemberTags, getCanonicalTagKey } from '../utils/memberUtils';

/**
 * Charge la liste des membres et les étiquettes disponibles de l'association
 * pour le sélecteur SaaS du collège de validation du compte-rendu.
 */
export function useReportMembersAndTags(targetGroupId) {
  const [members, setMembers] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);

  useEffect(() => {
    if (!targetGroupId) return undefined;

    let isMounted = true;
    const usersRef = collection(db, 'users');
    const qUsers = query(usersRef, where('groupId', '==', targetGroupId));

    getDocs(qUsers).then((snap) => {
      if (!isMounted) return;
      const fetchedMembers = [];
      const tagsMap = new Map();

      snap.forEach((docSnap) => {
        const uData = { id: docSnap.id, uid: docSnap.id, ...docSnap.data() };
        fetchedMembers.push(uData);

        const effTags = getEffectiveMemberTags(uData);
        effTags.forEach((tag) => {
          const raw = typeof tag === 'object' ? (tag.nomM || tag.nom || tag.label || tag.id || '') : String(tag);
          const canonical = getCanonicalTagKey(tag);
          if (canonical && !tagsMap.has(canonical)) {
            tagsMap.set(canonical, raw || canonical);
          }
        });
      });

      setMembers(fetchedMembers);

      // Charger les étiquettes personnalisées de l'association
      const assocRef = query(collection(db, 'associations'), where('__name__', '==', targetGroupId));
      getDocs(assocRef).then((assocSnap) => {
        if (!isMounted) return;
        if (!assocSnap.empty) {
          const assocData = assocSnap.docs[0].data();
          if (Array.isArray(assocData.tagsDisponibles)) {
            assocData.tagsDisponibles.forEach((tag) => {
              const raw = typeof tag === 'object' ? (tag.nomM || tag.nom || tag.label || tag.id || '') : String(tag);
              const canonical = getCanonicalTagKey(tag);
              if (canonical && !tagsMap.has(canonical)) {
                tagsMap.set(canonical, raw || canonical);
              }
            });
          }
        }

        if (!tagsMap.has('ca')) tagsMap.set('ca', 'CA');
        if (!tagsMap.has('bureau')) tagsMap.set('bureau', 'Bureau');

        const tagsList = Array.from(tagsMap.entries()).map(([id, label]) => ({ id, label }));
        setAvailableTags(tagsList);
      }).catch((assocErr) => {
        console.warn("EventReportSection - Erreur lecture association tags :", assocErr);
        if (!tagsMap.has('ca')) tagsMap.set('ca', 'CA');
        if (!tagsMap.has('bureau')) tagsMap.set('bureau', 'Bureau');
        setAvailableTags(Array.from(tagsMap.entries()).map(([id, label]) => ({ id, label })));
      });
    }).catch((err) => {
      console.error("EventReportSection - Erreur chargement membres :", err);
    });

    return () => {
      isMounted = false;
    };
  }, [targetGroupId]);

  return { members, availableTags };
}

export default useReportMembersAndTags;
