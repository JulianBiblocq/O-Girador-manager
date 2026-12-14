import React, { useState, useRef } from 'react';
import { useTranslation } from '../LanguageContext';
import { DEFAULT_VITRINE_TEXTS } from '../../constants/associationPublicThemeDefaults';
import { resolveVitrineText } from '../../utils/vitrineUniverseDefaults';
import { resolvePublicGalleryItem } from '../../utils/publicLocalizedTextHelper';
import PublicPhotoLightbox from './PublicPhotoLightbox';

/**
 * Composant de Galerie Photos & Carrousel pour la vitrine publique (`Mostrador`).
 * Offre un défilement horizontal fluide (scroll snap), des commandes de navigation (flèches + puces)
 * et délègue la visionneuse grand écran à `PublicPhotoLightbox`.
 */
export default function PublicPhotoGallery({ photos = [], publicTheme = {} }) {
  const { t, locale } = useTranslation();
  const vitrineTexts = publicTheme?.vitrineTexts || {};
  const badgeGalerie = resolveVitrineText(
    vitrineTexts.badgeGalerie,
    DEFAULT_VITRINE_TEXTS.badgeGalerie,
    t('vitrine.public.defaultBadgeGalerie')
  );
  const titreGalerie = resolveVitrineText(
    vitrineTexts.titreGalerie,
    DEFAULT_VITRINE_TEXTS.titreGalerie,
    t('vitrine.public.defaultTitreGalerie')
  );
  const accrocheGalerie = resolveVitrineText(
    vitrineTexts.accrocheGalerie,
    DEFAULT_VITRINE_TEXTS.accrocheGalerie,
    t('vitrine.public.defaultAccrocheGalerie')
  );
  const scrollRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  if (!Array.isArray(photos) || photos.length === 0) {
    return null;
  }

  const handleScroll = (direction) => {
    if (!scrollRef.current) return;
    const container = scrollRef.current;
    const scrollAmount = container.clientWidth * 0.85;
    container.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };

  const handleScrollEvent = () => {
    if (!scrollRef.current) return;
    const container = scrollRef.current;
    const newIndex = Math.round(container.scrollLeft / container.clientWidth);
    if (newIndex >= 0 && newIndex < photos.length) {
      setActiveIndex(newIndex);
    }
  };

  const scrollToPhoto = (index) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({ left: scrollRef.current.clientWidth * index, behavior: 'smooth' });
    setActiveIndex(index);
  };

  return (
    <section id="galerie" className="py-16 bg-stone-100/70 border-b border-stone-200/60 overflow-hidden relative select-none">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-10">
        {/* En-tête de section */}
        <div className="text-center flex flex-col items-center gap-3">
          <span
            className="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded text-white shadow-xs"
            style={{ backgroundColor: 'var(--public-secondary, #15803D)' }}
          >
            {badgeGalerie}
          </span>

          <h2
            className="text-3xl sm:text-4xl font-extrabold tracking-tight uppercase"
            style={{
              fontFamily: 'var(--public-font-heading, sans-serif)',
              color: 'var(--public-primary, #8B2A1A)'
            }}
          >
            {titreGalerie}
          </h2>

          <div
            className="w-16 h-1 rounded-full"
            style={{ backgroundColor: 'var(--public-primary, #8B2A1A)' }}
          />

          <p className="text-sm text-stone-600 max-w-md">{accrocheGalerie}</p>
        </div>

        {/* Carrousel avec flèches */}
        <div className="relative group">
          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => handleScroll('left')}
              aria-label={t('vitrine.public.galleryPrevPhoto')}
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-stone-800 shadow-xl backdrop-blur-xs flex items-center justify-center transition-all opacity-80 hover:opacity-100 hover:scale-110 active:scale-95 cursor-pointer border border-stone-200"
            >
              ❮
            </button>
          )}

          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => handleScroll('right')}
              aria-label={t('vitrine.public.galleryNextPhoto')}
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/90 hover:bg-white text-stone-800 shadow-xl backdrop-blur-xs flex items-center justify-center transition-all opacity-80 hover:opacity-100 hover:scale-110 active:scale-95 cursor-pointer border border-stone-200"
            >
              ❯
            </button>
          )}

          <div
            ref={scrollRef}
            onScroll={handleScrollEvent}
            className="flex gap-4 sm:gap-6 overflow-x-auto scrollbar-none snap-x snap-mandatory py-4 px-2 sm:px-4 scroll-smooth"
            style={{ scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}
          >
            {photos.map((photoEntry, idx) => {
              const { url: photoUrl, caption } = resolvePublicGalleryItem(photoEntry, locale);
              return (
                <div
                  key={`${photoUrl}-${idx}`}
                  onClick={() => setLightboxIndex(idx)}
                  className="shrink-0 w-80 sm:w-[500px] md:w-[650px] snap-center rounded-2xl overflow-hidden shadow-lg border border-stone-200/80 bg-stone-900 group/card cursor-pointer relative transition-transform duration-300 hover:shadow-2xl hover:-translate-y-1"
                >
                  <img
                    src={photoUrl}
                    alt={caption || t('vitrine.public.galleryPhotoAlt', { index: idx + 1 })}
                    className="w-full h-64 sm:h-96 md:h-[440px] object-cover transition-transform duration-500 group-hover/card:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 flex items-end p-6">
                    <span className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      🔍 {caption || t('vitrine.public.galleryZoomPhoto', { index: idx + 1, total: photos.length })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {photos.length > 1 && (
            <div className="flex justify-center items-center gap-2 mt-6">
              {photos.map((_, dotIdx) => (
                <button
                  key={dotIdx}
                  type="button"
                  onClick={() => scrollToPhoto(dotIdx)}
                  aria-label={t('vitrine.public.galleryGoToPhoto', { index: dotIdx + 1 })}
                  className={`transition-all duration-300 rounded-full cursor-pointer ${
                    activeIndex === dotIdx
                      ? 'w-8 h-2.5 bg-[var(--public-primary,#8B2A1A)] shadow-sm'
                      : 'w-2.5 h-2.5 bg-stone-300 hover:bg-stone-400'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <PublicPhotoLightbox
        photos={photos}
        lightboxIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </section>
  );
}
