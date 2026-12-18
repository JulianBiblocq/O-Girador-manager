import React, { useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import FramaspaceGalleryViewer from '../studio/FramaspaceGalleryViewer';
import CommissionDocReader from './varal/CommissionDocReader';
import ProjectPresentationReader from './varal/ProjectPresentationReader';
import DocumentViewerReportSection from './varal/DocumentViewerReportSection';
import { recordVaralDocumentView } from '../../utils/varalViewTracker';
import { getMediaEmbedInfo } from '../../utils/mediaEmbedUtils';
import { isFramaspaceAlbumUrl } from '../../utils/cloudProviderUtils';
import { resolveIntlLocale } from '../../utils/standaloneI18n';
import useAssociationCloudConfig from '../../hooks/useAssociationCloudConfig';

/**
 * Modale universelle de lecture et prévisualisation pour tous les documents du Varal.
 * Résout le problème des documents non cliquables (PDF, vidéos, dossiers partagés, comptes-rendus).
 */
export default function DocumentViewerModal({ document: docItem, onClose }) {
  const { t, locale } = useTranslation();
  const intlLocale = resolveIntlLocale(locale);

  useEffect(() => {
    if (docItem?.id) {
      recordVaralDocumentView(docItem);
    }
  }, [docItem]);

  const { cloudRootUrl } = useAssociationCloudConfig(docItem?.groupId);

  if (!docItem) return null;

  const targetUrl = docItem.fileUrl || docItem.url || docItem.link || '';
  const mediaInfo = getMediaEmbedInfo(targetUrl, cloudRootUrl);

  const isDropOnly = Boolean(docItem.isDropOnly) || Boolean(
    (docItem.titre || '').includes('[Collecte') ||
    (docItem.titre || '').includes('[Dépôt') ||
    (!docItem.hasAlbum && docItem.isVirtualEventMedia)
  );

  const isFramaspaceShare = !isDropOnly && isFramaspaceAlbumUrl(targetUrl, cloudRootUrl);

  const docType = docItem.type || docItem.typeDoc || mediaInfo?.type || 'pdf';
  const isCommission = docType === 'cordel_commission';
  const isProjectPresentation = docType === 'projet_presentation';
  const isPdf = !isDropOnly && !isFramaspaceShare && !isCommission && !isProjectPresentation && (docType === 'pdf' || (mediaInfo && mediaInfo.type === 'pdf') || targetUrl.toLowerCase().includes('.pdf'));
  const isVideo = !isDropOnly && !isFramaspaceShare && !isCommission && !isProjectPresentation && (docType === 'video' || (mediaInfo && ['youtube-playlist', 'youtube-video', 'vimeo', 'video-file'].includes(mediaInfo.type)));
  const isAudio = !isDropOnly && !isFramaspaceShare && !isCommission && !isProjectPresentation && (docType === 'audio' || (mediaInfo && mediaInfo.type === 'audio-file'));
  const isImage = !isDropOnly && !isFramaspaceShare && !isCommission && !isProjectPresentation && (docType === 'image' || (mediaInfo && mediaInfo.type === 'image'));
  const isCloudDrive = !isDropOnly && !isFramaspaceShare && !isCommission && !isProjectPresentation && (docType === 'dossier_externe' || docType === 'drive' || (mediaInfo && mediaInfo.type === 'cloud-drive'));
  const isReport = !isCommission && !isProjectPresentation && (docType === 'report' || docType === 'compte_rendu');
  const isStatuts = !isCommission && !isProjectPresentation && (docType === 'statuts' || (docItem.categorie || '').toLowerCase().includes('officiel') || (docItem.titre || '').toLowerCase().includes('statut'));

  const displayDate = docItem.dateModification || docItem.dateAjout || docItem.date || docItem.createdAt;
  const formattedDate = displayDate ? new Date(displayDate).toLocaleDateString(intlLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }) : null;

  const badgeLabel = isDropOnly
    ? t('studioVaralUi.viewerBadgeMediaCollect')
    : isFramaspaceShare
      ? t('studioVaralUi.viewerBadgeGallery')
      : isProjectPresentation
        ? t('studioVaralUi.viewerBadgePresentation')
        : isCommission
          ? t('studioVaralUi.viewerBadgeCommission')
          : docItem.categorie || docItem.categoryId || (isPdf ? t('studioVaralUi.viewerBadgePdf') : isVideo ? t('studioVaralUi.viewerBadgeVideo') : t('studioVaralUi.viewerBadgeDocument'));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/75 backdrop-blur-xs animate-fadeIn"
      role="dialog"
      aria-modal="true"
    >
      <div className="absolute inset-0 cursor-pointer" onClick={onClose} aria-hidden="true" />

      <div className="relative w-full max-w-5xl max-h-92-safe flex flex-col bg-[var(--cordel-bg)] text-[var(--cordel-text)] border-2 border-cordel-master-dark rounded-[8px_14px_6px_12px] shadow-[6px_6px_0px_0px_#181716] overflow-hidden z-10 animate-scaleUp">
        <div className="flex items-start justify-between p-4 sm:p-5 border-b-2 border-dashed border-cordel-master-dark/25 bg-[var(--cordel-bg-light,#fffcf5)] shrink-0 gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm select-none">
                {isDropOnly ? '📥' : isFramaspaceShare ? '📸' : isProjectPresentation ? '🌟' : isCommission ? '🎪' : isVideo ? '🎥' : isPdf ? '📄' : isAudio ? '🎵' : isImage ? '📷' : isCloudDrive ? '📂' : '📜'}
              </span>
              <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--color-cordel-ocre,#c05621)] text-[#FEF9E7] border border-encre-noire shadow-[1px_1px_0px_0px_#181716]">
                {badgeLabel}
              </span>
              {docItem.annee && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-encre-noire/10 text-encre-noire">
                  {docItem.annee}
                </span>
              )}
            </div>

            <h3 className="text-base sm:text-lg md:text-xl font-extrabold text-cordel-wood leading-tight break-words mt-1">
              {docItem.titre || t('studioVaralUi.untitledEvent')}
            </h3>

            {docItem.sousTitre && (
              <p className="text-xs font-semibold text-stone-600 italic truncate">{docItem.sousTitre}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-1.5 sm:p-2 rounded-full border-2 border-encre-noire bg-[var(--color-cordel-rouge,#8b2a1a)] text-white shadow-[2px_2px_0px_0px_#181716] hover:brightness-110 active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer transition-all"
            aria-label={t('common.close')}
            title={t('studioVaralUi.viewerClosePreviewTitle')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 flex flex-col gap-4 bg-[var(--cordel-bg)] varal-scrollbar">
          {docItem.description && !isProjectPresentation && (
            <div className="p-3 bg-white/70 border border-dashed border-encre-noire/20 rounded text-xs text-stone-700 leading-relaxed italic">
              {docItem.description}
            </div>
          )}

          {isVideo && mediaInfo?.embedUrl && (
            <div className="w-full flex flex-col items-center gap-3">
              <div className="w-full aspect-video max-h-[68dvh] rounded border-2 border-encre-noire shadow-[3px_3px_0px_0px_#181716] overflow-hidden bg-black">
                {mediaInfo.type === 'video-file' ? (
                  <video src={mediaInfo.embedUrl} controls className="w-full h-full object-contain">
                    {t('studioVaralUi.viewerNoVideoSupport')}
                  </video>
                ) : (
                  <iframe
                    src={mediaInfo.embedUrl}
                    title={docItem.titre}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                )}
              </div>
            </div>
          )}

          {isPdf && targetUrl && (
            <div className="w-full flex-1 flex flex-col min-h-[45dvh] md:min-h-[60dvh] rounded border-2 border-encre-noire shadow-[3px_3px_0px_0px_#181716] overflow-hidden bg-white">
              <iframe src={`${targetUrl}#toolbar=1&navpanes=0`} title={docItem.titre} className="w-full h-full flex-1 border-0 min-h-[45dvh] md:min-h-[60dvh]" />
            </div>
          )}

          {isAudio && targetUrl && (
            <div className="p-6 bg-white border-2 border-encre-noire rounded shadow-[3px_3px_0px_0px_#181716] flex flex-col items-center gap-4">
              <span className="text-4xl">🎵</span>
              <audio controls src={targetUrl} className="w-full max-w-md">
                {t('studioVaralUi.viewerNoAudioSupport')}
              </audio>
            </div>
          )}

          {isImage && targetUrl && (
            <div className="w-full flex items-center justify-center p-2 bg-black/10 rounded border-2 border-encre-noire">
              <img src={targetUrl} alt={docItem.titre} loading="lazy" decoding="async" className="max-h-[68dvh] w-auto object-contain rounded shadow" />
            </div>
          )}

          {isDropOnly ? (
            <div className="p-6 sm:p-8 bg-amber-50/80 border-2 border-dashed border-cordel-master-dark/30 rounded-[6px_10px_4px_8px] text-center flex flex-col items-center gap-4 my-auto">
              <span className="text-5xl">📥</span>
              <div className="max-w-md">
                <h4 className="font-extrabold text-base text-cordel-wood uppercase">{t('studioVaralUi.viewerDropHeading')}</h4>
                <p className="text-xs text-stone-600 mt-1">{t('studioVaralUi.viewerDropDesc')}</p>
              </div>
              {targetUrl && (
                <button
                  type="button"
                  onClick={() => window.open(targetUrl, '_blank', 'noopener,noreferrer')}
                  className="px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] bg-[var(--theme-bg-ocre,#c05621)] hover:brightness-110 text-white border-2 border-encre-noire shadow-[3px_3px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center gap-2 transition-all mt-2"
                >
                  <span>📤 {t('studioVaralUi.viewerDropActionBtn')}</span>
                  <span>↗</span>
                </button>
              )}
            </div>
          ) : isFramaspaceShare ? (
            <div className="w-full flex flex-col my-auto">
              <FramaspaceGalleryViewer albumUrl={targetUrl} eventId={docItem.eventId} groupId={docItem.groupId} title={docItem.titre} />
            </div>
          ) : (
            (isCloudDrive || (!isProjectPresentation && !isCommission && !isReport && !isStatuts && !isVideo && !isPdf && !isAudio && !isImage && targetUrl)) && (
              <div className="p-6 sm:p-8 bg-amber-50/70 border-2 border-dashed border-cordel-master-dark/30 rounded-[6px_10px_4px_8px] text-center flex flex-col items-center gap-4 my-auto">
                <span className="text-5xl">📂</span>
                <div className="max-w-md">
                  <h4 className="font-extrabold text-base text-cordel-wood uppercase">{t('studioVaralUi.viewerExternalHeading')}</h4>
                  <p className="text-xs text-stone-600 mt-1">{t('studioVaralUi.viewerExternalDesc')}</p>
                </div>
                <a
                  href={targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] bg-[var(--color-cordel-vert,#2d6a4f)] text-white border-2 border-encre-noire shadow-[3px_3px_0px_0px_#181716] hover:brightness-110 active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center gap-2 transition-all mt-2"
                >
                  <span>{t('studioVaralUi.viewerExternalBtn')}</span>
                  <span>➜</span>
                </a>
              </div>
            )
          )}

          <DocumentViewerReportSection docItem={docItem} isReport={isReport} isStatuts={isStatuts} targetUrl={targetUrl} />

          {isCommission && (
            <div className="flex flex-col gap-4">
              <div className="bg-amber-50/80 border-2 border-dashed border-[var(--color-cordel-ocre,#c05621)]/40 p-4 rounded-[6px_10px_4px_8px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-black uppercase text-cordel-wood tracking-wider">
                    🎪 {docItem.eventTitle || docItem.projetTitre || t('studioVaralUi.viewerCommissionFallback')}
                  </span>
                  <span className="font-bold text-stone-800 text-sm">{docItem.titre}</span>
                </div>
                {docItem.auteur && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/90 rounded border border-encre-noire/20 text-xs font-bold text-stone-800 shrink-0">
                    <span>👤</span>
                    <span>{docItem.auteur}</span>
                  </div>
                )}
              </div>
              <CommissionDocReader docItem={docItem} />
            </div>
          )}

          {isProjectPresentation && <ProjectPresentationReader docItem={docItem} />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4 pb-safe border-t-2 border-dashed border-cordel-master-dark/25 bg-[var(--cordel-bg-light,#fffcf5)] shrink-0">
          <div className="text-[9px] font-black uppercase tracking-wider text-stone-500 select-none">
            {formattedDate ? t('studioVaralUi.viewerAddedOn', { date: formattedDate }) : t('studioVaralUi.viewerVaralDocFallback')}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {targetUrl && !isFramaspaceShare && (
              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] bg-white text-encre-noire border border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716] hover:bg-stone-50 active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center gap-1.5 transition-all"
                title={t('studioVaralUi.viewerOpenNewTabTitle')}
              >
                <span>{isPdf ? t('studioVaralUi.viewerFullscreenBtn') : isVideo ? t('studioVaralUi.viewerOpenPlatformBtn') : t('studioVaralUi.viewerNewTabBtn')}</span>
                <span>↗</span>
              </a>
            )}

            {targetUrl && !isFramaspaceShare && (isPdf || mediaInfo?.type === 'video-file' || mediaInfo?.type === 'audio-file' || isImage) && (
              <a
                href={targetUrl}
                download={docItem.titre || 'document'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] bg-[var(--color-cordel-vert,#2d6a4f)] text-white border border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716] hover:brightness-110 active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center gap-1.5 transition-all"
                title={t('studioVaralUi.viewerDownloadFileTitle')}
              >
                <span>{t('studioVaralUi.downloadBtn')}</span>
                <span>📥</span>
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] bg-[var(--cordel-bg)] text-encre-noire border border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716] hover:bg-stone-200 active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer transition-all"
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
