/**
 * Construit le document Varal `PhotosPrestations` synchronisé depuis le Studio Médias.
 */
export function buildEventAlbumVaralDoc({ groupId, event, fileUrl, intlLocale, t }) {
  const eventDate = event.dateDebut || event.date || Date.now();
  return {
    groupId,
    eventId: event.id,
    titre: `[Album] ${event.titre || t('studioVaralUi.defaultEventLabel')}`,
    fileUrl,
    categorie: 'PhotosPrestations',
    categoryId: 'PhotosPrestations',
    type: 'dossier_externe',
    dateAjout: event.dateDebut || event.date || new Date().toISOString(),
    description: t('studioVaralUi.eventAlbumOfficialDesc', {
      title: event.titre || '',
      date: new Date(eventDate).toLocaleDateString(intlLocale)
    })
  };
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
