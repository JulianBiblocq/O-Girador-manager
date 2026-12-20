import React from 'react';

/**
 * Champ intelligent universel Vidéo / Playlist pour « Vidéo à la une ».
 * Détecte automatiquement un lien vidéo seule, playlist seule ou mixte
 * sans jamais afficher de faux rejet pour une URL de playlist.
 */
export default function FeaturedVideoUniversalInput({
  universalInput,
  parsedInput,
  loadingPlaylist = false,
  isBusy = false,
  onChange,
  onLoadPlaylist,
  onAddVideo,
  onPinVideo,
  t
}) {
  const hasInput = Boolean(universalInput.trim());
  const actionBtnBase =
    'text-[10px] font-black uppercase tracking-wider px-2.5 py-1 border border-encre-noire rounded shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] hover:brightness-105 cursor-pointer disabled:opacity-50';

  const handleKeyDown = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (parsedInput?.isPlaylistOnly) onLoadPlaylist(universalInput, false);
    else if (parsedInput?.isSingleVideo) onAddVideo(universalInput);
  };

  return (
    <div className="p-3 bg-cordel-bg-light border border-cordel-master-dark/25 rounded flex flex-col gap-2">
      <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
        {t('lot9Ui.featuredVideoUniversalLabel')}
      </label>
      <input
        type="text"
        value={universalInput}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t('lot9Ui.featuredVideoUniversalPlaceholder')}
        disabled={isBusy}
        className="w-full px-3 py-2 text-xs font-semibold bg-cordel-bg text-encre-noire border border-cordel-master-dark/35 rounded focus:outline-hidden focus:border-cordel-wood"
      />

      {hasInput && !parsedInput?.isValid && (
        <p className="text-[10px] font-bold text-[var(--color-cordel-rouge)]">
          {t('lot9Ui.modalVideoInvalidLink')}
        </p>
      )}

      {parsedInput?.isPlaylistOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[10px] font-black text-[var(--color-cordel-vert)]">
            ✓ {t('lot9Ui.featuredVideoDetectedPlaylist')}
          </span>
          <button
            type="button"
            onClick={() => onLoadPlaylist(universalInput, false)}
            disabled={isBusy}
            className={`${actionBtnBase} bg-[var(--color-cordel-ocre)] text-white`}
          >
            {loadingPlaylist ? t('lot9Ui.featuredVideoLoadingPlaylist') : `🔄 ${t('lot9Ui.featuredVideoLoadFullPlaylistBtn')}`}
          </button>
        </div>
      )}

      {parsedInput?.isVideoWithPlaylist && (
        <div className="flex flex-col gap-1.5 pt-1">
          <span className="text-[10px] font-black text-[var(--color-cordel-ocre)]">
            {t('lot9Ui.featuredVideoDetectedBoth')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => onLoadPlaylist(universalInput, false)} disabled={isBusy} className={`${actionBtnBase} bg-[var(--color-cordel-ocre)] text-white`}>
              📺 {t('lot9Ui.featuredVideoLoadFullPlaylistBtn')}
            </button>
            <button type="button" onClick={() => onAddVideo(universalInput)} disabled={isBusy} className={`${actionBtnBase} bg-[var(--color-cordel-vert)] text-white`}>
              {t('lot9Ui.featuredVideoAddOnlyVideoBtn')}
            </button>
            <button type="button" onClick={() => onPinVideo(universalInput)} disabled={isBusy} className={`${actionBtnBase} bg-cordel-bg-light text-encre-noire`}>
              {t('lot9Ui.featuredVideoPinFirstBtn')}
            </button>
          </div>
        </div>
      )}

      {parsedInput?.isSingleVideo && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[10px] font-black text-[var(--color-cordel-vert)]">
            ✓ {t('lot9Ui.featuredVideoDetectedVideo')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => onAddVideo(universalInput)} disabled={isBusy} className={`${actionBtnBase} bg-[var(--color-cordel-vert)] text-white`}>
              {t('lot9Ui.featuredVideoAddToCarouselBtn')}
            </button>
            <button type="button" onClick={() => onPinVideo(universalInput)} disabled={isBusy} className={`${actionBtnBase} bg-[var(--color-cordel-ocre)] text-white`}>
              {t('lot9Ui.featuredVideoPinFirstBtn')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
