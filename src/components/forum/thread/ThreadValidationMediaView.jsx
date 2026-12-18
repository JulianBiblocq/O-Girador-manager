import React, { useState } from 'react';
import { useTranslation } from '../../LanguageContext';
import FacebookPhotoGrid from '../../studio/preview/FacebookPhotoGrid';
import {
  resolveFacebookLayout,
  getFacebookLayoutMeta
} from '../../studio/preview/facebookLayoutCatalog';
import ThreadMediaGallery from './ThreadMediaGallery';
import ThreadMultiPhotoLightbox from './ThreadMultiPhotoLightbox';

/**
 * Visionneuse média pour la carte de validation Studio Social dans le Porte-Voix :
 * - 1 photo : conserve l'affichage simple avec zoom Lightbox (`ThreadMediaGallery`).
 * - 2+ photos : affiche par défaut la disposition Facebook prévue (cliquable vers une
 *   Lightbox navigable sur 100 % des photos) avec bascule vers le Carrousel Instagram.
 */
export default function ThreadValidationMediaView({ mediaUrls = [], facebookLayout = null }) {
  const { t } = useTranslation();
  const photos = Array.isArray(mediaUrls) ? mediaUrls.filter(Boolean) : [];
  const [viewMode, setViewMode] = useState('facebook');
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const total = photos.length;
  if (total === 0) return null;
  if (total === 1) return <ThreadMediaGallery mediaUrls={photos} />;

  const resolvedLayout = resolveFacebookLayout(total, facebookLayout);
  const layoutMeta = getFacebookLayoutMeta(total, resolvedLayout);
  const layoutLabel = layoutMeta?.labelKey ? t(layoutMeta.labelKey) : resolvedLayout;

  const openLightboxAt = (idx) => {
    const safeIdx = Math.min(Math.max(Number(idx) || 0, 0), total - 1);
    setLightboxIndex(safeIdx);
  };

  return (
    <div className="flex flex-col gap-2 w-full select-none">
      {/* Barre de commutation compacte Cordel (Facebook par défaut / Carrousel Instagram) */}
      <div className="flex flex-wrap gap-1 bg-cordel-bg p-1 rounded border border-encre-noire/30">
        <button
          type="button"
          onClick={() => setViewMode('facebook')}
          aria-pressed={viewMode === 'facebook'}
          className={`flex-1 min-w-[130px] px-2 py-1 rounded text-[10px] font-black transition-colors cursor-pointer text-center ${
            viewMode === 'facebook'
              ? 'bg-cordel-wood text-white shadow-xs'
              : 'text-stone-700 hover:bg-stone-200'
          }`}
        >
          {t('studioSocial.validationTabFacebook', { layout: layoutLabel })}
        </button>
        <button
          type="button"
          onClick={() => setViewMode('instagram')}
          aria-pressed={viewMode === 'instagram'}
          className={`flex-1 min-w-[120px] px-2 py-1 rounded text-[10px] font-black transition-colors cursor-pointer text-center ${
            viewMode === 'instagram'
              ? 'bg-cordel-wood text-white shadow-xs'
              : 'text-stone-700 hover:bg-stone-200'
          }`}
        >
          {t('studioSocial.validationTabInstagram', { count: total })}
        </button>
      </div>

      {viewMode === 'facebook' ? (
        <div className="w-full max-w-[420px] mx-auto flex flex-col gap-1.5">
          <div className="rounded-lg border-2 border-encre-noire overflow-hidden shadow-md bg-stone-200">
            <FacebookPhotoGrid
              urlsOrMedia={photos}
              layoutId={resolvedLayout}
              onSelectPhoto={openLightboxAt}
            />
          </div>
          <p className="text-[10px] text-center text-cordel-master-dark/80 font-semibold">
            {t('studioSocial.validationClickTileToInspect', { count: total })}
          </p>
        </div>
      ) : (
        <ThreadMediaGallery mediaUrls={photos} />
      )}

      <ThreadMultiPhotoLightbox
        photos={photos}
        activeIndex={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </div>
  );
}
