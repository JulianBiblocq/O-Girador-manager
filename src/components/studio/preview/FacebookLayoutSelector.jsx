import React from 'react';
import { useTranslation } from '../../LanguageContext';
import {
  getAvailableFacebookLayouts,
  resolveFacebookLayout
} from './facebookLayoutCatalog';

/** Miniatures SVG géométriques représentant les cases de chaque gabarit Facebook. */
const LAYOUT_ICON_RECTS = {
  'cols-2': [[1, 1, 6.5, 14], [8.5, 1, 6.5, 14]],
  'rows-2': [[1, 1, 14, 6.5], [1, 8.5, 14, 6.5]],
  'left-1-2': [[1, 1, 6.5, 14], [8.5, 1, 6.5, 6.5], [8.5, 8.5, 6.5, 6.5]],
  'top-1-2': [[1, 1, 14, 6.5], [1, 8.5, 6.5, 6.5], [8.5, 8.5, 6.5, 6.5]],
  'cols-3': [[1, 1, 4, 14], [6, 1, 4, 14], [11, 1, 4, 14]],
  'grid-2x2': [[1, 1, 6.5, 6.5], [8.5, 1, 6.5, 6.5], [1, 8.5, 6.5, 6.5], [8.5, 8.5, 6.5, 6.5]],
  'top-1-3': [[1, 1, 14, 8.5], [1, 10.5, 4, 4.5], [6, 10.5, 4, 4.5], [11, 10.5, 4, 4.5]],
  'left-1-3': [[1, 1, 8.5, 14], [10.5, 1, 4.5, 4], [10.5, 6, 4.5, 4], [10.5, 11, 4.5, 4]],
  'classic-2-3': [
    [1, 1, 6.5, 7.5],
    [8.5, 1, 6.5, 7.5],
    [1, 9.5, 4, 5.5],
    [6, 9.5, 4, 5.5],
    [11, 9.5, 4, 5.5]
  ]
};

function FacebookLayoutGlyph({ layoutId }) {
  const rects = LAYOUT_ICON_RECTS[layoutId] || LAYOUT_ICON_RECTS['grid-2x2'];
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      {rects.map(([x, y, w, h], idx) => (
        <rect key={idx} x={x} y={y} width={w} height={h} rx="1" />
      ))}
    </svg>
  );
}

/**
 * Barre de pilules compacts permettant de choisir la disposition multi-photos Facebook
 * (affichée uniquement dès 2 photos sélectionnées).
 */
export default function FacebookLayoutSelector({
  count = 0,
  selectedLayout = null,
  onSelectLayout
}) {
  const { t } = useTranslation();
  const options = getAvailableFacebookLayouts(count);
  if (options.length === 0) return null;

  const activeId = resolveFacebookLayout(count, selectedLayout);

  return (
    <div className="w-full flex flex-col gap-1.5">
      <span className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
        {t('studioSocial.fbLayoutSelectorLabel')}
      </span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('studioSocial.fbLayoutSelectorLabel')}>
        {options.map((opt) => {
          const isActive = opt.id === activeId;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectLayout && onSelectLayout(opt.id)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[10px] font-bold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-cordel-wood text-white border-encre-noire shadow-xs'
                  : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
              }`}
            >
              <FacebookLayoutGlyph layoutId={opt.id} />
              <span>{t(opt.labelKey)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
