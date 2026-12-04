/**
 * Carte de lecture d'une pièce jointe vidéo structurée (`videoAttachment`) hors TipTap
 * avec en-tête Cordel et lecteur HTML5 adaptatif portrait / paysage (< 140 lignes).
 */

import React from 'react';
import { useTranslation } from '../../LanguageContext';

export default function ForumVideoAttachmentCard({ videoAttachment }) {
  const { t } = useTranslation();
  if (!videoAttachment?.url) return null;

  const displayTitle = videoAttachment.title || videoAttachment.fileName || 'Vidéo';
  const durationSec = typeof videoAttachment.duration === 'number' && videoAttachment.duration > 0
    ? Math.round(videoAttachment.duration)
    : null;
  const pupitreLabel = videoAttachment.pupitreId ? String(videoAttachment.pupitreId).trim() : '';

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="my-2 w-full rounded-[6px_9px_6px_8px] border-2 border-encre-noire bg-cordel-bg text-encre-noire shadow-[2px_2px_0px_0px_var(--encre-noire)] overflow-hidden select-none"
    >
      {/* En-tête compact Cordel */}
      <div className="px-2.5 py-1.5 bg-cordel-bg-light border-b border-dashed border-encre-noire/25 flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-black text-cordel-wood truncate flex items-center gap-1.5 min-w-0">
          <span className="shrink-0">🎬</span>
          <span className="truncate text-encre-noire">{displayTitle}</span>
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {pupitreLabel && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-[var(--color-cordel-ocre)]/20 text-cordel-wood border border-cordel-wood/30">
              🥁 {pupitreLabel}
            </span>
          )}
          {durationSec !== null && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-cordel-bg border border-encre-noire/30 text-encre-noire">
              ⏱ {t('ecoVideo.durationBadge', { duration: durationSec })}
            </span>
          )}
        </div>
      </div>

      {/* Lecteur adaptatif respectant les ratios portrait (9:16) et paysage (16:9) */}
      <div className="p-1.5 bg-cordel-bg-dark/95 flex items-center justify-center">
        <video
          controls
          playsInline
          preload="metadata"
          src={videoAttachment.url}
          className="max-h-[60vh] w-auto max-w-full mx-auto rounded-md bg-black/90 block"
        />
      </div>
    </div>
  );
}
