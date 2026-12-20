import React, { useState, useMemo } from 'react';
import CordelCard from '../CordelCard';
import ModalVideoALaUne from './ModalVideoALaUne';
import CinemaVideoModal from './CinemaVideoModal';
import CinemaRibbonCarousel from './CinemaRibbonCarousel';
import FeaturedVideoEmptyBanner from './FeaturedVideoEmptyBanner';
import { normalizeVideoALaUne } from '../../utils/videoALaUneConfigHelper';
import { useTranslation } from '../LanguageContext';

/**
 * Carte d'accueil « À la une » présentant une vidéo unique ou un Ruban Cinéma
 * multi-vidéos (3 cartes de front sur PC) avec lecture exclusive et Mode Cinéma plein écran.
 */
export default function WidgetVideoALaUne({
  videoALaUne,
  groupId,
  isAuthorized = false,
  className = ''
}) {
  const { t } = useTranslation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activePlayingId, setActivePlayingId] = useState(null);
  const [cinemaIndex, setCinemaIndex] = useState(null);

  const normalized = useMemo(() => normalizeVideoALaUne(videoALaUne), [videoALaUne]);
  const items = normalized.items;
  const isVideoActive = normalized.active === true && items.length > 0;
  const isCinemaOpen = cinemaIndex !== null;

  const openCinemaAt = (index) => {
    setActivePlayingId(null);
    setCinemaIndex(Math.max(0, Math.min(index, Math.max(0, items.length - 1))));
  };

  if (!isVideoActive) {
    if (!isAuthorized) return null;
    return (
      <>
        <FeaturedVideoEmptyBanner
          onConfigure={() => setIsModalOpen(true)}
          className={className}
          t={t}
        />
        <ModalVideoALaUne
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          videoALaUne={normalized}
          groupId={groupId}
        />
      </>
    );
  }

  const sectionTitle = normalized.titre || items[0]?.title || t('lot9Ui.featuredVideoDefaultTitle');
  const playingIndex = activePlayingId ? items.findIndex((it) => it.videoId === activePlayingId) : -1;
  const activeItem = items[playingIndex >= 0 ? playingIndex : 0] || items[0];
  const externalYoutubeUrl = normalized.playlistId
    ? `https://www.youtube.com/playlist?list=${encodeURIComponent(normalized.playlistId)}`
    : `https://www.youtube.com/watch?v=${activeItem.videoId}`;

  return (
    <>
      <CordelCard
        variant="default"
        useExtremeBorder={true}
        className={`p-4 sm:p-5 bg-cordel-bg text-left select-none flex flex-col gap-3 transition-all duration-300 ${className}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-dashed border-cordel-master-dark/25 pb-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[9px] font-black uppercase tracking-widest text-cordel-wood bg-cordel-bg-light px-2 py-0.5 rounded border border-cordel-wood/30 shrink-0">
                🎬 {t('dashboard.featuredBadge')}
              </span>
              {items.length > 1 && (
                <span className="text-[9px] font-black uppercase tracking-wider text-encre-noire bg-cordel-card-bg px-2 py-0.5 rounded border border-encre-noire/25 shrink-0">
                  {t('lot9Ui.featuredVideoCountBadge', { count: items.length })}
                </span>
              )}
            </div>
            <h3 className="font-sans font-black text-sm sm:text-base text-encre-noire tracking-wide uppercase mt-1 truncate">
              {sectionTitle}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center flex-wrap">
            <button
              type="button"
              onClick={() => openCinemaAt(playingIndex >= 0 ? playingIndex : 0)}
              className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 bg-cordel-bg-light hover:brightness-95 text-encre-noire border border-encre-noire rounded-[4px_6px_3px_5px] shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] cursor-pointer flex items-center gap-1.5 transition-all"
              title={t('dashboard.btnCinemaMode')}
              aria-label={t('dashboard.btnCinemaMode')}
            >
              <span className="text-xs">⛶</span>
              <span>{t('dashboard.btnCinemaMode')}</span>
            </button>

            {isAuthorized && (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 bg-cordel-bg-light text-encre-noire border border-encre-noire rounded-[4px_6px_3px_5px] shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] hover:brightness-95 cursor-pointer flex items-center gap-1 transition-all"
                title={t('dashboard.btnEditFeatured')}
              >
                <span>✏️ {t('dashboard.btnEditFeatured')}</span>
              </button>
            )}

            <a
              href={externalYoutubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-black uppercase tracking-wider text-cordel-wood hover:text-encre-noire transition-colors ml-1"
              title={
                normalized.playlistId
                  ? t('lot9Ui.featuredVideoOpenPlaylistYoutubeTitle')
                  : t('lot9Ui.featuredVideoOpenYoutubeTitle')
              }
            >
              <span>YouTube ↗</span>
            </a>
          </div>
        </div>

        <CinemaRibbonCarousel
          items={items}
          activePlayingId={isCinemaOpen ? null : activePlayingId}
          onPlayVideo={setActivePlayingId}
          onOpenCinema={openCinemaAt}
          t={t}
        />
      </CordelCard>

      <CinemaVideoModal
        isOpen={isCinemaOpen}
        onClose={() => setCinemaIndex(null)}
        videos={items}
        activeIndex={cinemaIndex ?? 0}
        onChangeIndex={setCinemaIndex}
        videoId={activeItem?.videoId}
        title={activeItem?.title || sectionTitle}
      />

      <ModalVideoALaUne
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        videoALaUne={normalized}
        groupId={groupId}
      />
    </>
  );
}
