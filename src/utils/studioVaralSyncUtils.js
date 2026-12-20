import { collection, query, where, doc, updateDoc, getDocs, addDoc } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Synchronise le livret « Photos prestations » du Varal avec le lien Cloud d'un événement :
 * utilise la vraie date de mise en ligne (`publishedAt` / `dateAjout`) et conserve la date
 * de l'événement dans `eventDate`.
 */
export async function syncPhotosPrestationsDoc({ groupId, ev, finalUrl, hasAlbum }) {
  if (!finalUrl) return;
  const docsRef = collection(db, 'documents');
  const existingSnap = await getDocs(query(
    docsRef,
    where('groupId', '==', groupId),
    where('eventId', '==', ev.id),
    where('categoryId', '==', 'PhotosPrestations')
  ));

  const titre = hasAlbum ? `[Album] ${ev.titre || 'Événement'}` : `[Collecte Photos] ${ev.titre || 'Événement'}`;
  const eventDate = ev.dateDebut || ev.date || '';
  const nowIso = new Date().toISOString();

  if (!existingSnap.empty) {
    const existingData = existingSnap.docs[0].data() || {};
    const publishedAt = existingData.publishedAt || nowIso;
    await updateDoc(doc(db, 'documents', existingSnap.docs[0].id), {
      titre,
      fileUrl: finalUrl,
      publishedAt,
      dateAjout: publishedAt,
      eventDate,
      manuallyPublishedOnVaral: true,
      isDropOnly: !hasAlbum,
      hasAlbum
    });
    return;
  }

  const parsedDate = eventDate ? new Date(eventDate) : null;
  const dateLabel = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toLocaleDateString('fr-FR')
    : '';
  await addDoc(docsRef, {
    groupId,
    eventId: ev.id,
    titre,
    fileUrl: finalUrl,
    categorie: 'PhotosPrestations',
    categoryId: 'PhotosPrestations',
    type: 'dossier_externe',
    publishedAt: nowIso,
    dateAjout: nowIso,
    eventDate,
    manuallyPublishedOnVaral: true,
    description: hasAlbum
      ? `Album photos officiel de l'événement "${ev.titre || ''}"${dateLabel ? ` du ${dateLabel}` : ''}.`
      : `Dossier partagé pour déposer et collecter des médias liés à l'événement "${ev.titre || ''}"${dateLabel ? ` du ${dateLabel}` : ''}.`,
    isDropOnly: !hasAlbum,
    hasAlbum
  });
}

/**
 * Enregistre sur l'événement les liens Framaspace générés sans forcer la publication Varal.
 */
export async function saveProvisionedEventLinks(eventId, { lienDepotMedias, albumPhotosUrl, folderSlug, publierSurVaral }) {
  await updateDoc(doc(db, 'events', eventId), {
    ...(lienDepotMedias ? { lienDepotMedias } : {}),
    ...(albumPhotosUrl ? { albumPhotosUrl } : {}),
    ...(publierSurVaral !== undefined ? { publierSurVaral: Boolean(publierSurVaral) } : {}),
    activerRecolteMedias: true,
    ...(folderSlug ? { framaspaceFolder: folderSlug } : {}),
    framaspaceProvisionedAt: new Date().toISOString()
  });
}
