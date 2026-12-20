import React, { useRef, useState, useEffect, useCallback } from 'react';
import LiteYouTubeEmbed from '../common/LiteYouTubeEmbed';

/**
 * Carrousel « Ruban Cinéma » responsive pour la carte « À la une » :
 * - 1 vidéo : lecteur unique centré équilibré (`max-w-3xl mx-auto`).
 * - 2 vidéos : grille 2 colonnes sur tablette/PC, ruban tactile sur mobile.
 * - 3+ vidéos : 3 cartes de front sur PC, 2 sur tablette, 1 + amorce sur mobile,
 *   avec flèches Cordel ◀ / ▶ aux extrémités et lecture unique sans superposition sonore.
 */
export default function CinemaRibbonCarousel({
  items = [],
  activePlayingId = null,
  onPlayVideo,
  onOpenCinema,
  t
}) {
  const trackRef = useRef(null);
  const [scrollState, setScrollState] = useState({ hasOverflow: false, canPrev: false, canNext: false });

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const hasOverflow = maxScroll > 4;
    setScrollState({
      hasOverflow,
      canPrev: hasOverflow && el.scrollLeft > 4,
      canNext: hasOverflow && el.scrollLeft < maxScroll - 4
    });
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    updateScrollState();
    el.addEventListener('scroll', updateScrollState, { passive: true });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(updateScrollState) : null;
    if (observer) observer.observe(el);
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      if (observer) observer.disconnect();
    };
  }, [items.length, updateScrollState]);

  const scrollTrackBy = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.85));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  if (!items.length) return null;

  const isSingle = items.length === 1;
  const isPair = items.length === 2;
  const containerClass = isSingle
    ? 'max-w-3xl mx-auto w-full'
    : isPair
      ? 'flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible'
      : 'flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1';
  const cardWidthClass = isSingle
    ? 'w-full'
    : isPair
      ? 'w-[86%] sm:w-[88%] shrink-0 snap-start md:w-auto md:shrink'
      : 'w-[86%] sm:w-[88%] md:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)] shrink-0 snap-start';
  const navBtnClass =
    'w-7 h-7 rounded-[4px_6px_3px_5px] border-2 border-encre-noire bg-cordel-bg-light text-encre-noire font-black text-xs shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] hover:brightness-95 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';

  return (
    <div className="relative w-full">
      {scrollState.hasOverflow && (
        <div className="flex items-center justify-end gap-1.5 mb-2">
          <button
            type="button"
            onClick={() => scrollTrackBy(-1)}
            disabled={!scrollState.canPrev}
            className={navBtnClass}
            title={t('lot9Ui.featuredVideoScrollPrev')}
            aria-label={t('lot9Ui.featuredVideoScrollPrev')}
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => scrollTrackBy(1)}
            disabled={!scrollState.canNext}
            className={navBtnClass}
            title={t('lot9Ui.featuredVideoScrollNext')}
            aria-label={t('lot9Ui.featuredVideoScrollNext')}
          >
            ▶
          </button>
        </div>
      )}

      <div ref={trackRef} className={containerClass}>
        {items.map((item, idx) => {
          const watchUrl = `https://www.youtube.com/watch?v=${item.videoId}`;
          const itemTitle = item.title || t('lot9Ui.featuredVideoDefaultTitle');

          return (
            <article key={item.videoId} className={`flex flex-col gap-2 ${cardWidthClass}`}>
              <LiteYouTubeEmbed
                videoId={item.videoId}
                url={watchUrl}
                title={itemTitle}
                isPlaying={activePlayingId === item.videoId}
                onActivate={onPlayVideo}
              />

              <div className="flex items-center justify-between gap-2 px-0.5 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {item.isPinned && (
                    <span className="text-xs shrink-0" title={t('lot9Ui.featuredVideoPinnedBadge')}>
                      📌
                    </span>
                  )}
                  <p className="font-bold text-sm text-encre-noire line-clamp-1" title={itemTitle}>
                    {itemTitle}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenCinema(idx)}
                    className="px-2 py-0.5 text-[11px] font-black bg-cordel-bg-light text-encre-noire border border-encre-noire rounded hover:brightness-95 cursor-pointer"
                    title={t('lot9Ui.featuredVideoOpenCinemaItem')}
                    aria-label={t('lot9Ui.featuredVideoOpenCinemaItem')}
                  >
                    ⛶
                  </button>
                  <a
                    href={watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-1.5 py-0.5 text-xs font-black text-cordel-wood hover:text-encre-noire transition-colors"
                    title={t('lot9Ui.featuredVideoOpenYoutubeTitle')}
                  >
                    ↗
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
