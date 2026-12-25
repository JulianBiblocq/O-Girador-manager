import React from 'react';
import { useTranslation } from '../LanguageContext';
import { resolvePublicGalleryItem } from '../../utils/publicLocalizedTextHelper';

/**
 * Visionneuse grand écran (Lightbox) extraite de `PublicPhotoGallery` pour respecter le plafond `<= 220` lignes utiles.
 */
export default function PublicPhotoLightbox({ photos = [], lightboxIndex = null, onClose, onSelectIndex }) {
  const { t, locale } = useTranslation();

  if (lightboxIndex === null || !photos[lightboxIndex]) {
    return null;
  }

  const currentPhoto = resolvePublicGalleryItem(photos[lightboxIndex], locale);

  const handlePrev = (e) => {
    e.stopPropagation();
    onSelectIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1));
  };

  const handleNext = (e) => {
    e.stopPropagation();
    onSelectIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 select-none animate-fade-in"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={t('common.close')}
        className="absolute top-4 right-4 text-white text-2xl font-bold bg-stone-800/80 hover:bg-stone-700 w-11 h-11 rounded-full flex items-center justify-center border border-stone-600 transition-all cursor-pointer z-50"
      >
        ✕
      </button>

      {photos.length > 1 && (
        <button
          type="button"
          onClick={handlePrev}
          aria-label={t('vitrine.public.galleryPrevPhoto')}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-white text-xl bg-stone-800/80 hover:bg-stone-700 w-12 h-12 rounded-full flex items-center justify-center border border-stone-600 transition-all cursor-pointer z-50"
        >
          ❮
        </button>
      )}

      <div
        className="w-full max-w-5xl max-h-[85vh] flex items-center justify-center overflow-hidden rounded-xl shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={currentPhoto.url}
          alt={currentPhoto.caption || t('vitrine.public.galleryLightboxAlt', { index: lightboxIndex + 1 })}
          className="w-auto max-w-full max-h-[85vh] object-contain rounded-xl"
        />
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/75 text-white text-xs font-semibold px-3 py-1 rounded-full border border-white/20 max-w-[90%] truncate">
          {currentPhoto.caption ? `${currentPhoto.caption} · ` : ''}{lightboxIndex + 1} / {photos.length}
        </div>
      </div>

      {photos.length > 1 && (
        <button
          type="button"
          onClick={handleNext}
          aria-label={t('vitrine.public.galleryNextPhoto')}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-white text-xl bg-stone-800/80 hover:bg-stone-700 w-12 h-12 rounded-full flex items-center justify-center border border-stone-600 transition-all cursor-pointer z-50"
        >
          ❯
        </button>
      )}
    </div>
  );
}
