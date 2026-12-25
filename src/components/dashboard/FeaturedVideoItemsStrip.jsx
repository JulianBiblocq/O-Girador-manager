import React from 'react';
import { isDemoMode } from '../../demo/demoManager';
import { isCaptureMode, getDemoVideoPosterDataUri } from '../../utils/captureModeUtils';

/**
 * Bandeau d'aperçu des miniatures du ruban « Vidéo à la une » avant sauvegarde.
 * Permet d'épingler en n°1 (`📌`), de réordonner (`◀` / `▶`) ou de retirer (`✕`) une carte.
 */
export default function FeaturedVideoItemsStrip({
  items = [],
  onMoveItem,
  onPinItem,
  onRemoveItem,
  statusMsg = '',
  errorMsg = '',
  disabled = false,
  t
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
          {t('lot9Ui.featuredVideoStripTitle')}
        </span>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cordel-card-bg border border-cordel-master-dark/25 text-encre-noire">
          {t('lot9Ui.featuredVideoStripCount', { count: items.length })}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="p-3 text-center text-[11px] italic text-cordel-master-dark/70 bg-cordel-bg-light border border-dashed border-cordel-master-dark/30 rounded">
          {t('lot9Ui.featuredVideoStripEmpty')}
        </div>
      ) : (
        <div className="flex gap-2.5 overflow-x-auto pb-1.5">
          {items.map((item, idx) => {
            const prevIsPinned = idx > 0 && items[idx - 1]?.isPinned;
            const canMoveLeft = !item.isPinned && idx > 0 && !prevIsPinned;
            const canMoveRight = !item.isPinned && idx < items.length - 1;
            const pinLabel = item.isPinned ? t('lot9Ui.featuredVideoPinnedBadge') : t('lot9Ui.featuredVideoPinItemTitle');

            return (
              <div key={item.videoId} className="w-36 shrink-0 bg-cordel-bg-light border-2 border-encre-noire/30 rounded-[6px_8px_6px_7px] p-1.5 flex flex-col gap-1.5">
                <div className="relative aspect-video w-full rounded overflow-hidden bg-black">
                  <img
                    src={(isDemoMode() || isCaptureMode())
                      ? getDemoVideoPosterDataUri(item.title || item.videoId)
                      : `https://img.youtube.com/vi/${item.videoId}/mqdefault.jpg`}
                    alt={item.title || item.videoId}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  {(item.isPinned || typeof onPinItem === 'function') && (
                    <button
                      type="button"
                      onClick={() => !item.isPinned && onPinItem(item.videoId)}
                      disabled={disabled || item.isPinned}
                      className={`absolute top-1 left-1 w-5 h-5 rounded text-white text-[10px] font-black flex items-center justify-center ${
                        item.isPinned
                          ? 'bg-[var(--color-cordel-ocre)] shadow-xs cursor-default'
                          : 'bg-black/70 hover:bg-[var(--color-cordel-ocre)] cursor-pointer disabled:opacity-50'
                      }`}
                      title={pinLabel}
                      aria-label={pinLabel}
                    >
                      📌
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.videoId)}
                    disabled={disabled}
                    className="absolute top-1 right-1 w-5 h-5 rounded bg-[var(--color-cordel-rouge)] text-white text-[10px] font-black flex items-center justify-center cursor-pointer hover:brightness-110 disabled:opacity-50"
                    title={t('lot9Ui.featuredVideoRemoveItem')}
                    aria-label={t('lot9Ui.featuredVideoRemoveItem')}
                  >
                    ✕
                  </button>
                </div>

                <p className="text-[10px] font-bold text-encre-noire line-clamp-1" title={item.title || item.videoId}>
                  {item.title || item.videoId}
                </p>

                <div className="flex items-center justify-between gap-1 mt-auto">
                  <button
                    type="button"
                    onClick={() => onMoveItem(idx, -1)}
                    disabled={disabled || !canMoveLeft}
                    className="px-1.5 py-0.5 text-[10px] font-black rounded border border-encre-noire/30 bg-cordel-bg text-encre-noire cursor-pointer disabled:opacity-30"
                    title={t('lot9Ui.featuredVideoMoveLeft')}
                    aria-label={t('lot9Ui.featuredVideoMoveLeft')}
                  >
                    ◀
                  </button>
                  <span className="text-[9px] font-mono text-cordel-master-dark/70">#{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => onMoveItem(idx, 1)}
                    disabled={disabled || !canMoveRight}
                    className="px-1.5 py-0.5 text-[10px] font-black rounded border border-encre-noire/30 bg-cordel-bg text-encre-noire cursor-pointer disabled:opacity-30"
                    title={t('lot9Ui.featuredVideoMoveRight')}
                    aria-label={t('lot9Ui.featuredVideoMoveRight')}
                  >
                    ▶
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {errorMsg && (
        <div className="p-2 bg-[var(--color-cordel-rouge)]/10 border border-[var(--color-cordel-rouge)]/40 text-[var(--color-cordel-rouge)] text-xs font-bold rounded">
          ⚠️ {errorMsg}
        </div>
      )}
      {statusMsg && !errorMsg && (
        <div className="p-2 bg-[var(--color-cordel-vert)]/10 border border-[var(--color-cordel-vert)]/40 text-[var(--color-cordel-vert)] text-xs font-bold rounded">
          {statusMsg}
        </div>
      )}
    </div>
  );
}
