import React, { useEffect } from 'react';
import { useTranslation } from '../../LanguageContext';

/**
 * Lightbox plein écran navigable (`‹ / ›` + clavier) sur 100 % des photos
 * d'une proposition Studio Social, y compris les visuels masqués sous le calque `+N`.
 */
export default function ThreadMultiPhotoLightbox({
  photos = [],
  activeIndex = null,
  onChangeIndex,
  onClose
}) {
  const { t } = useTranslation();
  const total = Array.isArray(photos) ? photos.length : 0;
  const isOpen = activeIndex !== null && total > 0;

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowLeft') onChangeIndex((prev) => (prev > 0 ? prev - 1 : total - 1));
      else if (event.key === 'ArrowRight') onChangeIndex((prev) => (prev < total - 1 ? prev + 1 : 0));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, total, onChangeIndex, onClose]);

  if (!isOpen) return null;

  const safeIndex = Math.min(Math.max(activeIndex, 0), total - 1);
  const activeUrl = photos[safeIndex] || photos[0];

  const handlePrev = (e) => {
    e?.stopPropagation();
    onChangeIndex((prev) => (prev > 0 ? prev - 1 : total - 1));
  };

  const handleNext = (e) => {
    e?.stopPropagation();
    onChangeIndex((prev) => (prev < total - 1 ? prev + 1 : 0));
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out animate-fade-in"
    >
      <div
        className="relative max-w-4xl max-h-[90vh] flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex items-center justify-center">
          {total > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center font-black text-xl hover:bg-black/90 transition-colors shadow-lg cursor-pointer"
              title={t('commsUi.prevPhotoTooltip')}
            >
              ‹
            </button>
          )}
          <img
            src={activeUrl}
            alt={t('commsUi.zoomAlt', { index: safeIndex + 1 })}
            className="max-w-full max-h-[80vh] object-contain rounded-lg border-2 border-white/20 shadow-2xl"
          />
          {total > 1 && (
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center font-black text-xl hover:bg-black/90 transition-colors shadow-lg cursor-pointer"
              title={t('commsUi.nextPhotoTooltip')}
            >
              ›
            </button>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between w-full text-white text-xs font-bold px-2">
          <span>{t('commsUi.photoCounter', { current: safeIndex + 1, total })}</span>
          <div className="flex gap-2">
            <a
              href={activeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1 bg-white/20 hover:bg-white/30 rounded text-[11px]"
            >
              {t('commsUi.openOriginal')}
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 bg-red-800/80 hover:bg-red-800 rounded text-[11px] font-black cursor-pointer"
            >
              {t('commsUi.closeLightbox')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
