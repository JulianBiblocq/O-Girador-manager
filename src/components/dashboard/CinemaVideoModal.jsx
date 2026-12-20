import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useModalEscape } from '../../hooks/useModalEscape';
import { useTranslation } from '../LanguageContext';

/**
 * Modale plein écran façon salle obscure / lightbox vidéo pour la carte « À la une ».
 * Compatible avec une vidéo unique (`videoId`, `title`, `url`) comme avec un ruban
 * multi-vidéos (`videos`, `activeIndex`, `onChangeIndex` + navigation clavier ← / →).
 */
export default function CinemaVideoModal({
  isOpen,
  onClose,
  videoId,
  url,
  youtubeUrl,
  title = 'Vidéo à la une',
  videos = [],
  activeIndex = 0,
  onChangeIndex
}) {
  const { t } = useTranslation();
  useModalEscape(onClose, isOpen);

  const hasPlaylist = Array.isArray(videos) && videos.length > 0;
  const safeIndex = hasPlaylist ? Math.max(0, Math.min(activeIndex, videos.length - 1)) : 0;
  const currentEntry = hasPlaylist ? videos[safeIndex] : null;
  const resolvedVideoId = currentEntry?.videoId || videoId;
  const resolvedTitle = currentEntry?.title || title;
  const canNavigate = hasPlaylist && videos.length > 1 && typeof onChangeIndex === 'function';

  useEffect(() => {
    if (!isOpen || !canNavigate) return undefined;

    const handleArrows = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onChangeIndex((safeIndex - 1 + videos.length) % videos.length);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        onChangeIndex((safeIndex + 1) % videos.length);
      }
    };

    window.addEventListener('keydown', handleArrows);
    return () => window.removeEventListener('keydown', handleArrows);
  }, [isOpen, canNavigate, safeIndex, videos.length, onChangeIndex]);

  if (!isOpen || !resolvedVideoId || typeof document === 'undefined') {
    return null;
  }

  const embedUrl = `https://www.youtube-nocookie.com/embed/${resolvedVideoId}?autoplay=1&rel=0&playsinline=1`;
  const externalYoutubeUrl =
    currentEntry?.url || url || youtubeUrl || `https://www.youtube.com/watch?v=${resolvedVideoId}`;
  const navBtnClass =
    'w-7 h-7 rounded bg-cordel-bg-light/15 hover:bg-cordel-bg-light/25 text-white border border-white/25 font-black text-xs cursor-pointer';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${t('dashboard.btnCinemaMode')} : ${resolvedTitle}`}
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col justify-between p-3 sm:p-6 select-none animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl mx-auto flex items-center justify-between gap-2.5 pb-2 border-b border-white/15 shrink-0 flex-wrap"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest px-2.5 py-1 rounded bg-[var(--color-cordel-ocre)] text-white border border-amber-300/60 shadow-sm shrink-0">
            🎬 {t('dashboard.btnCinemaMode')}
          </span>
          <h2 className="text-cordel-bg-light font-bold text-xs sm:text-base uppercase tracking-wide truncate" title={resolvedTitle}>
            {resolvedTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {canNavigate && (
            <div className="flex items-center gap-1.5 mr-1">
              <button
                type="button"
                onClick={() => onChangeIndex((safeIndex - 1 + videos.length) % videos.length)}
                className={navBtnClass}
                title={t('lot9Ui.cinemaPrevVideo')}
                aria-label={t('lot9Ui.cinemaPrevVideo')}
              >
                ◀
              </button>
              <span className="text-[11px] font-mono font-bold text-amber-300 px-1">
                {safeIndex + 1} / {videos.length}
              </span>
              <button
                type="button"
                onClick={() => onChangeIndex((safeIndex + 1) % videos.length)}
                className={navBtnClass}
                title={t('lot9Ui.cinemaNextVideo')}
                aria-label={t('lot9Ui.cinemaNextVideo')}
              >
                ▶
              </button>
            </div>
          )}

          <a
            href={externalYoutubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-black uppercase tracking-wider text-amber-300 hover:text-white px-2 py-1 rounded border border-amber-300/30 hover:border-white/60 transition-colors"
            title={t('lot9Ui.featuredVideoOpenYoutubeTitle')}
          >
            <span>YOUTUBE ↗</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            className="text-[11px] sm:text-xs font-black uppercase tracking-wider px-3 py-1.5 bg-[var(--color-cordel-ocre)] hover:brightness-110 text-white border-2 border-white/40 rounded-[4px_6px_3px_5px] cursor-pointer flex items-center gap-1.5 transition-all"
            title={t('dashboard.btnExitCinemaMode')}
          >
            <span>✕ {t('dashboard.btnExitCinemaMode')}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center w-full my-2">
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-6xl h-[75dvh] sm:h-[82dvh] rounded-lg overflow-hidden border-2 border-white/20 shadow-2xl bg-black relative"
        >
          <iframe
            key={resolvedVideoId}
            src={embedUrl}
            title={resolvedTitle}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>
      </div>

      <div className="w-full max-w-6xl mx-auto text-center shrink-0">
        <span className="text-[10px] font-semibold text-white/50 tracking-wide">
          {t('lot9Ui.cinemaCloseHint')}
        </span>
      </div>
    </div>,
    document.body
  );
}
