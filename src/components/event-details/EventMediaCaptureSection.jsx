/**
 * Composant modulaire : EventMediaCaptureSection
 * Affiche sur la fiche événement :
 * 1. Sur Répétition / Atelier / Stage (ou enableVideoDrop === true) : bouton Cordel « 🎥 Filmer pour le Quilombo »
 *    ouvrant EcoVideoCaptureModal et épinglant automatiquement le mémo dans le Quilombo du pupitre.
 * 2. Bloc de restitution YouTube (bouton direct et lecteur 16:9 lazy-loadé) lorsque event.videoUrl est renseigné.
 */

import React, { useMemo, useState } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { parseYouTubeMedia } from '../../utils/mediaUrlUtils';
import { resolvePupitreForInstrument } from '../../utils/tagUtils';
import { publishRehearsalVideoToQuilombo } from '../../services/quilomboForumService';
import EcoVideoCaptureModal from '../forum/video/EcoVideoCaptureModal';
import { useTranslation } from '../LanguageContext';

function formatShortEventDate(rawDate, dateLocale) {
  if (!rawDate) return '';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate).slice(0, 10);
  return d.toLocaleDateString(dateLocale, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function EventMediaCaptureSection({
  event, groupId = '', user = null, profileData = null, pupitresList = [], linkedInstruments = [], onToastMessage = null
}) {
  const { t, locale } = useTranslation();
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [pinnedFeedback, setPinnedFeedback] = useState('');

  const isAtelierOrRepetition = ['atelier', 'repetition', 'stage'].includes(event?.type);
  const showQuilomboCapture = event ? (isAtelierOrRepetition ? event.enableVideoDrop !== false : event.enableVideoDrop === true) : false;
  const rawVideoUrl = (event?.videoUrl || '').trim();
  const youtubeMedia = rawVideoUrl ? parseYouTubeMedia(rawVideoUrl) : null;

  const defaultPupitreId = useMemo(() => {
    const options = Array.isArray(pupitresList) ? pupitresList : [];
    const rawInst = profileData?.instrumentPrincipal || profileData?.instrument || (Array.isArray(profileData?.instrumentsJoues) ? profileData.instrumentsJoues[0] : '');
    const canon = resolvePupitreForInstrument(rawInst, options, linkedInstruments);
    const exact = canon ? options.find((p) => p.toLowerCase().trim() === canon.toLowerCase().trim()) : null;
    return exact || options[0] || '';
  }, [profileData, pupitresList, linkedInstruments]);

  if (!event || (!showQuilomboCapture && !youtubeMedia)) return null;

  const effectiveGroupId = event.groupId || groupId || profileData?.groupId || '';
  const shortDate = formatShortEventDate(event.date || event.dateDebut, locale === 'pt' ? 'pt-BR' : 'fr-FR');
  const baseEventTitle = event.titre || event.title || t('quilombo.rehearsalFallbackTitle');
  const defaultVideoTitle = shortDate ? `${baseEventTitle} — ${shortDate}` : baseEventTitle;

  const watchButtonLabel = youtubeMedia?.isPlaylistOnly
    ? (isAtelierOrRepetition ? t('quilombo.watchRehearsalPlaylist') : t('quilombo.watchCaptationPlaylist'))
    : (isAtelierOrRepetition ? t('quilombo.watchRehearsalVideo') : t('quilombo.watchCaptationVideo'));

  const handleVideoReady = async (videoAttachment) => {
    const res = await publishRehearsalVideoToQuilombo({
      groupId: effectiveGroupId, pupitreId: videoAttachment?.pupitreId || defaultPupitreId,
      event, videoAttachment, profileData, user, memoThreadTitle: t('quilombo.memoThreadTitle')
    });
    const confirmText = t('quilombo.pinnedSuccessToast', { channel: res.channelName });
    setPinnedFeedback(confirmText);
    if (typeof onToastMessage === 'function') onToastMessage(confirmText);
  };

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-4 sm:p-5 flex flex-col gap-4 text-left select-none bg-cordel-bg-light border-2 border-encre-noire shadow-[2.5px_2.5px_0px_0px_var(--encre-noire)]">
      <div className="flex items-center justify-between border-b border-dashed border-cordel-master-dark/20 pb-2 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xl">📹</span>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-cordel-wood">{t('agenda.mediaBoxTitle') || 'Boîte à souvenirs & vidéos'}</h4>
            <p className="text-[10px] text-encre-noire/70 font-semibold">{t('quilombo.filmForQuilomboHint')}</p>
          </div>
        </div>
        {youtubeMedia && (
          <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--color-cordel-vert)] text-white border border-encre-noire">
            {youtubeMedia.isPlaylistOnly ? t('agendaUi.youtubePlaylistBadge') : t('agendaUi.youtubeVideoBadge')}
          </span>
        )}
      </div>

      {showQuilomboCapture && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-cordel-bg border-2 border-dashed border-cordel-wood/35 rounded-[6px_9px_7px_8px]">
          <div className="flex flex-col text-left">
            <span className="text-xs font-black uppercase text-encre-noire flex items-center gap-1.5"><span>🥁</span> {t('quilombo.filmForQuilomboTitle')}</span>
            <span className="text-[10px] text-encre-noire/75 font-medium leading-tight mt-0.5">{t('quilombo.filmForQuilomboHint')}</span>
          </div>
          <CordelButton type="button" variant="ocre" useExtremeBorder={true} onClick={() => setIsCameraOpen(true)} className="w-full sm:w-auto px-4 py-2.5 text-xs font-black uppercase tracking-wider whitespace-nowrap">
            {t('quilombo.filmForQuilomboBtn')}
          </CordelButton>
        </div>
      )}

      {pinnedFeedback && (
        <div className="p-2.5 rounded border-2 border-encre-noire bg-[var(--color-cordel-vert)] text-white text-xs font-bold">
          {pinnedFeedback}
        </div>
      )}

      {youtubeMedia && (
        <div className="flex flex-col gap-3 pt-1 border-t border-dashed border-cordel-master-dark/15">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-encre-noire flex items-center gap-1.5"><span>🎬</span> {t('quilombo.sessionRestitutionLabel')}</span>
            <a href={youtubeMedia.directUrl} target="_blank" rel="noopener noreferrer" className="theme-btn theme-btn-extreme theme-bg-vert py-1.5 px-3 text-[10.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 w-full sm:w-auto text-white cursor-pointer">
              <span>{watchButtonLabel}</span><span className="text-[9px] opacity-80">↗</span>
            </a>
          </div>
          {youtubeMedia.embedUrl && (
            <div className="relative w-full aspect-video overflow-hidden rounded-[8px_6px_10px_7px] border-2 border-encre-noire bg-black shadow-[2.5px_2.5px_0px_0px_var(--encre-noire)]">
              <iframe src={youtubeMedia.embedUrl} title={watchButtonLabel} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="absolute inset-0 w-full h-full border-0" />
            </div>
          )}
        </div>
      )}

      <EcoVideoCaptureModal isOpen={isCameraOpen} onClose={() => setIsCameraOpen(false)} groupId={effectiveGroupId} user={user} allowPupitreSelect={true} pupitresOptions={pupitresList} defaultPupitreId={defaultPupitreId} defaultTitle={defaultVideoTitle} eventId={event.id} onVideoReady={handleVideoReady} />
    </CordelCard>
  );
}
