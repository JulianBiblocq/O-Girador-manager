import { collection, query, where, doc, updateDoc, getDocs, addDoc, deleteDoc } from 'firebase/firestore';

/**
 * Construit le document Varal `PhotosPrestations` synchronisé depuis le Studio Médias.
 * Sépare strictement la vraie date de mise en ligne (`publishedAt` / `dateAjout`)
 * de la date de l'événement (`eventDate`).
 */
export function buildEventAlbumVaralDoc({
  groupId,
  event,
  fileUrl,
  existingDoc = null,
  nowIso = new Date().toISOString(),
  intlLocale,
  t
}) {
  const rawEventDate = event.dateDebut || event.date || '';
  const publishedAt = existingDoc?.publishedAt || nowIso;
  const parsedEventDate = rawEventDate ? new Date(rawEventDate) : null;
  const dateLabel = parsedEventDate && !Number.isNaN(parsedEventDate.getTime())
    ? parsedEventDate.toLocaleDateString(intlLocale)
    : '';

  return {
    groupId,
    eventId: event.id,
    titre: `[Album] ${event.titre || t('studioVaralUi.defaultEventLabel')}`,
    fileUrl,
    categorie: 'PhotosPrestations',
    categoryId: 'PhotosPrestations',
    type: 'dossier_externe',
    publishedAt,
    dateAjout: publishedAt,
    eventDate: rawEventDate,
    manuallyPublishedOnVaral: true,
    description: t('studioVaralUi.eventAlbumOfficialDesc', {
      title: event.titre || '',
      date: dateLabel
    })
  };
}

/**
 * Synchronise le livret `[Album]` d'un événement dans `documents` (catégorie `PhotosPrestations`)
 * selon le choix explicite `shouldPublish`.
 */
export async function syncStudioEventAlbumDocument({
  db,
  groupId,
  event,
  fileUrl = '',
  shouldPublish = false,
  intlLocale,
  t
}) {
  const docsRef = collection(db, 'documents');
  const qDoc = query(
    docsRef,
    where('groupId', '==', groupId),
    where('eventId', '==', event.id),
    where('categoryId', '==', 'PhotosPrestations')
  );
  const existingSnap = await getDocs(qDoc);
  const cleanUrl = String(fileUrl || '').trim();

  if (cleanUrl && shouldPublish) {
    const existingDoc = !existingSnap.empty ? existingSnap.docs[0].data() : null;
    const payload = buildEventAlbumVaralDoc({
      groupId,
      event,
      fileUrl: cleanUrl,
      existingDoc,
      intlLocale,
      t
    });

    if (!existingSnap.empty) {
      await updateDoc(doc(db, 'documents', existingSnap.docs[0].id), payload);
      return 'updated';
    }
    await addDoc(docsRef, payload);
    return 'created';
  }

  if (!existingSnap.empty) {
    for (const d of existingSnap.docs) {
      await deleteDoc(doc(db, 'documents', d.id));
    }
    return 'deleted';
  }
  return 'noop';
}

/**
 * Fusionne la liste des événements Firestore dans les états locaux de saisie du tableau médias.
 */
export function mergeEventMediaRowStates(prev, list) {
  const updated = { ...prev };
  list.forEach((ev) => {
    if (!updated[ev.id]) {
      updated[ev.id] = {
        lienDepotMedias: ev.lienDepotMedias || '',
        albumPhotosUrl: ev.albumPhotosUrl || '',
        savingDepot: false,
        savingAlbum: false,
        savedDepot: false,
        savedAlbum: false
      };
    } else {
      if (!updated[ev.id].isEditingDepot) updated[ev.id].lienDepotMedias = ev.lienDepotMedias || '';
      if (!updated[ev.id].isEditingAlbum) updated[ev.id].albumPhotosUrl = ev.albumPhotosUrl || '';
    }
  });
  return updated;
}
