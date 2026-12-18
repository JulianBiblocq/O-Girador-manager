import React from 'react';
import { useTranslation } from '../../LanguageContext';
import {
  resolveFacebookLayout,
  getFacebookLayoutMeta,
  getFacebookOverflowCount
} from './facebookLayoutCatalog';

/**
 * Définition des classes CSS Grid anti-écrasement pour chaque gabarit Facebook.
 * Chaque case est toujours un `<div>` direct avec `min-h-0 min-w-0 overflow-hidden`.
 */
const GRID_CONTAINER_CLASSES = {
  'cols-2': 'grid grid-cols-2 grid-rows-1 gap-0.5 aspect-square w-full bg-stone-200',
  'rows-2': 'grid grid-cols-1 grid-rows-2 gap-0.5 aspect-square w-full bg-stone-200',
  'left-1-2': 'grid grid-cols-2 grid-rows-2 gap-0.5 aspect-square w-full bg-stone-200',
  'top-1-2': 'grid grid-cols-2 grid-rows-2 gap-0.5 aspect-square w-full bg-stone-200',
  'cols-3': 'grid grid-cols-3 grid-rows-1 gap-0.5 aspect-square w-full bg-stone-200',
  'grid-2x2': 'grid grid-cols-2 grid-rows-2 gap-0.5 aspect-square w-full bg-stone-200',
  'top-1-3': 'grid grid-cols-3 grid-rows-3 gap-0.5 aspect-square w-full bg-stone-200',
  'left-1-3': 'grid grid-cols-3 grid-rows-3 gap-0.5 aspect-square w-full bg-stone-200',
  'classic-2-3': 'grid grid-cols-6 grid-rows-5 gap-0.5 aspect-square w-full bg-stone-200'
};

function getTileSpanClass(layoutId, index) {
  if (layoutId === 'left-1-2' && index === 0) return 'row-span-2';
  if (layoutId === 'top-1-2' && index === 0) return 'col-span-2';
  if (layoutId === 'top-1-3' && index === 0) return 'col-span-3 row-span-2';
  if (layoutId === 'left-1-3' && index === 0) return 'col-span-2 row-span-3';
  if (layoutId === 'classic-2-3') {
    return index < 2 ? 'col-span-3 row-span-3' : 'col-span-2 row-span-2';
  }
  return '';
}

function normalizeMediaItems(urlsOrMedia, photoLabel) {
  return (Array.isArray(urlsOrMedia) ? urlsOrMedia : [])
    .map((entry, idx) => {
      const url = typeof entry === 'string' ? entry : entry?.url;
      if (!url) return null;
      return {
        key: (typeof entry === 'object' && entry?.id) ? entry.id : `fb-photo-${idx}`,
        url,
        alt: `${photoLabel} ${idx + 1}`
      };
    })
    .filter(Boolean);
}

/**
 * Grille multi-photos Facebook pure et réutilisable (Studio Social & Porte-Voix).
 * Verrouille chaque piste CSS Grid contre l'écrasement et affiche un calque `+N` fidèle.
 */
export default function FacebookPhotoGrid({
  urlsOrMedia = [],
  layoutId = null,
  activeIndex = null,
  onSelectPhoto = null,
  emptyLabel = ''
}) {
  const { t } = useTranslation();
  const photoLabel = t('studio.communication.photo', { defaultValue: 'Photo' });
  const items = normalizeMediaItems(urlsOrMedia, photoLabel);
  const count = items.length;

  if (count === 0) {
    return (
      <div className="aspect-square w-full bg-stone-200 flex items-center justify-center text-xs text-stone-500 font-bold p-4 text-center">
        {emptyLabel || t('studio.communication.aucunePhotoSelectionnee')}
      </div>
    );
  }

  const resolvedLayout = resolveFacebookLayout(count, layoutId);
  const { maxVisible } = getFacebookLayoutMeta(count, resolvedLayout);
  const overflowCount = getFacebookOverflowCount(count, resolvedLayout);
  const visibleItems = items.slice(0, maxVisible);
  const isSelectable = typeof onSelectPhoto === 'function';

  if (resolvedLayout === 'single') {
    const first = visibleItems[0];
    return (
      <div className="relative aspect-square w-full min-h-0 min-w-0 overflow-hidden bg-stone-200">
        <img
          src={first.url}
          alt={first.alt}
          className="absolute inset-0 w-full h-full object-cover block"
        />
        {isSelectable && (
          <button
            type="button"
            onClick={() => onSelectPhoto(0)}
            aria-label={first.alt}
            className="absolute inset-0 w-full h-full cursor-pointer hover:bg-black/10 transition-colors focus:outline-none"
          />
        )}
      </div>
    );
  }

  const containerClass = GRID_CONTAINER_CLASSES[resolvedLayout] || GRID_CONTAINER_CLASSES['grid-2x2'];

  return (
    <div className={containerClass} data-facebook-layout={resolvedLayout}>
      {visibleItems.map((item, idx) => {
        const isLastVisible = idx === maxVisible - 1;
        const showOverflow = isLastVisible && overflowCount > 0;
        const isActive = typeof activeIndex === 'number' && activeIndex === idx;
        const spanClass = getTileSpanClass(resolvedLayout, idx);

        return (
          <div
            key={item.key}
            className={`relative min-h-0 min-w-0 overflow-hidden bg-stone-200 ${spanClass}`}
          >
            <img
              src={item.url}
              alt={item.alt}
              className="absolute inset-0 w-full h-full object-cover block"
            />
            {showOverflow && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white font-bold text-2xl pointer-events-none">
                +{overflowCount}
              </div>
            )}
            {isSelectable && (
              <button
                type="button"
                onClick={() => onSelectPhoto(idx)}
                aria-label={item.alt}
                className={`absolute inset-0 w-full h-full cursor-pointer transition-all focus:outline-none ${
                  isActive
                    ? 'ring-2 ring-inset ring-[var(--color-cordel-ocre)] bg-black/5'
                    : 'hover:bg-black/10'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
