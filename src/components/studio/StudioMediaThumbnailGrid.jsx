import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Grille des miniatures ordonnables du carrousel multi-photos du Studio Social.
 * Permet le réordonnancement (◀ / ▶), la définition de la couverture (★) et la suppression (✕).
 */
export default function StudioMediaThumbnailGrid({
  mediaList = [],
  onMove,
  onSetCover,
  onRemove
}) {
  const { t } = useTranslation();

  if (!Array.isArray(mediaList) || mediaList.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1">
      {mediaList.map((item, index) => (
        <div
          key={item.id}
          className={`relative group rounded border-2 overflow-hidden bg-white shadow-xs flex flex-col ${
            item.isCover
              ? 'border-amber-600 ring-2 ring-[var(--color-cordel-ocre)]'
              : 'border-stone-300'
          }`}
        >
          <div className="relative aspect-square w-full overflow-hidden bg-stone-100">
            <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
            {item.isUploading && (
              <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white text-[10px] font-bold">
                <span className="animate-spin text-sm">⏳</span>
                <span>{t('studio.photos.uploadEnCours')}</span>
              </div>
            )}
            {item.error && (
              <div className="absolute inset-0 bg-red-900/80 flex flex-col items-center justify-center text-white text-[9px] font-bold p-1 text-center">
                <span className="text-sm">⚠️</span>
                <span>{t('studio.photos.echecEnvoi')}</span>
              </div>
            )}
            {item.isCover && (
              <span className="absolute top-1 left-1 bg-amber-600 text-white text-[8px] font-black uppercase px-1.5 py-0.5 rounded shadow-xs">
                ★ {t('studio.photos.couverture')}
              </span>
            )}
            <span className="absolute bottom-1 right-1 bg-black/70 text-white text-[8px] font-bold px-1 rounded">
              #{index + 1}
            </span>
          </div>

          {/* Boutons d'action sur la miniature */}
          <div className="flex items-center justify-between p-1 bg-stone-50 border-t border-stone-200 text-[10px]">
            <div className="flex gap-1">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onMove(index, -1)}
                className="p-0.5 hover:bg-stone-200 rounded disabled:opacity-30 cursor-pointer"
                title={t('studio.photos.deplacerVersLaGauche')}
              >
                ◀
              </button>
              <button
                type="button"
                disabled={index === mediaList.length - 1}
                onClick={() => onMove(index, 1)}
                className="p-0.5 hover:bg-stone-200 rounded disabled:opacity-30 cursor-pointer"
                title={t('studio.photos.deplacerVersLaDroite')}
              >
                ▶
              </button>
              {!item.isCover && (
                <button
                  type="button"
                  onClick={() => onSetCover(index)}
                  className="p-0.5 text-amber-700 hover:bg-amber-100 rounded cursor-pointer font-black"
                  title={t('studio.photos.definirEnPhotoDeCouverture')}
                >
                  ★
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="p-0.5 text-[var(--color-cordel-rouge)] hover:bg-red-100 rounded cursor-pointer font-black"
              title={t('studio.photos.supprimerLaPhoto')}
            >
              ✕
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
