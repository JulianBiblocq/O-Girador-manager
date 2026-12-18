/**
 * Helpers purs de calcul des libellés et onglets pour `StudioSocialPreview.jsx`.
 */

export function buildStudioPreviewMeta({
  activeTab,
  mediaList = [],
  activePhotoIndex = 0,
  imageCopied = false,
  sendingValidation = false,
  isUploading = false,
  selectedEvent = null,
  t
}) {
  const isMultiPhotoTab = (activeTab === 'instagram' || activeTab === 'facebook') && mediaList.length >= 1;
  const hasCarousel = isMultiPhotoTab && mediaList.length > 1;
  const safePhotoPosition = Math.min(activePhotoIndex, Math.max(mediaList.length - 1, 0)) + 1;

  const downloadLabel = hasCarousel
    ? `📥 ${t('studioSocial.downloadAllPhotos', { count: mediaList.length })}`
    : t('studio.communication.telecharger');

  const copyLabel = imageCopied
    ? t('studio.communication.copiee')
    : hasCarousel
    ? t('studioSocial.copyThisPhoto', { current: safePhotoPosition, total: mediaList.length })
    : t('studio.communication.studioSocialPreview_copier');

  const submitLabel = sendingValidation
    ? t('studio.communication.envoiAuForumEnCours')
    : isUploading
    ? t('studio.communication.televersementDesPhotos')
    : selectedEvent?.statutPublication === 'approuve'
    ? t('studio.communication.dejaApprouveRevision')
    : selectedEvent?.statutPublication === 'en_attente'
    ? t('studio.communication.enAttenteForum')
    : t('studio.communication.soumettreValidationForum');

  const previewTabs = [
    { id: 'instagram', label: t('studio.communication.insta') },
    { id: 'facebook', label: t('studio.communication.facebook') },
    { id: 'canvas', label: t('studio.communication.afficheCordel') }
  ];

  return { downloadLabel, copyLabel, submitLabel, previewTabs };
}
