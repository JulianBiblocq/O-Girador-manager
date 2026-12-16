import React from 'react';
import CordelCard from '../CordelCard';

/**
 * Barre d'outils « Mode Studio » du Trombinoscope :
 * strictement absente du DOM lorsque `canAccessStudio` est faux.
 */
export default function TrombiStudioBar({ studio, t }) {
  if (!studio?.canAccessStudio) return null;

  const {
    studioMode,
    setStudioMode,
    onlyMissingPhotos,
    setOnlyMissingPhotos,
    missingPhotosCount
  } = studio;

  return (
    <CordelCard
      variant="default"
      useExtremeBorder={false}
      className="p-2.5 sm:px-3 bg-cordel-bg flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full select-none"
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
        <button
          type="button"
          aria-pressed={studioMode}
          onClick={() => setStudioMode((prev) => !prev)}
          className={`px-3 py-1.5 rounded border-2 border-encre-noire text-xs font-black uppercase tracking-wider cursor-pointer transition-all shadow-[2px_2px_0px_0px_var(--color-cordel-encre)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none ${
            studioMode
              ? 'bg-[var(--color-cordel-vert)] text-white'
              : 'bg-cordel-bg-light text-encre-noire hover:brightness-95'
          }`}
        >
          📷 {studioMode ? t('trombiUi.studioModeActiveLabel') : t('trombiUi.studioModeToggle')}
        </button>

        {studioMode && (
          <button
            type="button"
            aria-pressed={onlyMissingPhotos}
            onClick={() => setOnlyMissingPhotos((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-full border-2 border-encre-noire text-[11px] font-black cursor-pointer transition-all ${
              onlyMissingPhotos
                ? 'bg-[var(--color-cordel-ocre)] text-white'
                : 'bg-cordel-bg-light text-encre-noire hover:brightness-95'
            }`}
          >
            {t('trombiUi.studioMissingFilter', { count: missingPhotosCount })}
          </button>
        )}
      </div>

      {studioMode && (
        <span className="text-[11px] font-semibold text-cordel-master-dark/80 min-w-0 max-w-full break-words">
          {t('trombiUi.studioMobileHint')}
        </span>
      )}
    </CordelCard>
  );
}
