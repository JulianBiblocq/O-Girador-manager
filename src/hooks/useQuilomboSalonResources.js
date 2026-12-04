/**
 * Hook de chargement ciblé des ressources d'un salon Quilombo (activé uniquement dans un salon pupitre) :
 * croise youtubePlaylists de l'association, fiches Lutherie du Varal et modèles d'instruments (< 140 lignes).
 */

import { useState, useEffect, useMemo } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { resolveQuilomboResources } from '../utils/quilomboUtils';

export default function useQuilomboSalonResources(groupId, pupitreId, pupitresList = [], linkedInstruments = []) {
  const [youtubePlaylists, setYoutubePlaylists] = useState([]);
  const [varalDocs, setVaralDocs] = useState([]);
  const [instrumentModels, setInstrumentModels] = useState([]);

  useEffect(() => {
    const cleanGroupId = String(groupId || '').trim();
    if (!cleanGroupId || !pupitreId) return undefined;

    const unsubAssoc = onSnapshot(
      doc(db, 'associations', cleanGroupId),
      (snap) => {
        const data = snap.exists() ? snap.data() : {};
        setYoutubePlaylists(Array.isArray(data.youtubePlaylists) ? data.youtubePlaylists : []);
      },
      () => {}
    );

    const unsubDocs = onSnapshot(
      query(collection(db, 'documents'), where('groupId', '==', cleanGroupId)),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        setVaralDocs(list);
      },
      () => {}
    );

    const unsubModels = onSnapshot(
      query(collection(db, 'instrument_models'), where('groupId', '==', cleanGroupId)),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        setInstrumentModels(list);
      },
      () => {}
    );

    return () => {
      unsubAssoc();
      unsubDocs();
      unsubModels();
    };
  }, [groupId, pupitreId]);

  return useMemo(
    () => resolveQuilomboResources(pupitreId, youtubePlaylists, varalDocs, instrumentModels, pupitresList, linkedInstruments),
    [pupitreId, youtubePlaylists, varalDocs, instrumentModels, pupitresList, linkedInstruments]
  );
}
