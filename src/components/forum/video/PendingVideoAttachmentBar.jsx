/**
 * Bandeau compact d'aperçu d'une vidéo prête à être publiée dans un sujet ou une réponse
 * du Porte-Voix, avec bouton de retrait avant envoi (< 140 lignes).
 */

import React from 'react';
import { useTranslation } from '../../LanguageContext';

export default function PendingVideoAttachmentBar({ videoAttachment, onClear, disabled = false }) {
  const { t } = useTranslation();
  if (!videoAttachment?.url) return null;

  const displayTitle = videoAttachment.title || videoAttachment.fileName || 'Vidéo';
  const durationSec = typeof videoAttachment.duration === 'number' && videoAttachment.duration > 0
    ? Math.round(videoAttachment.duration)
    : null;

  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[5px_7px_5px_7px] bg-[var(--color-cordel-vert)]/15 border-2 border-[var(--color-cordel-vert)] text-left select-none">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-sm shrink-0">🎬</span>
        <div className="flex flex-col min-w-0">
          <span className="text-[9px] font-black uppercase tracking-wider text-cordel-wood">
            {t('ecoVideo.readyBannerLabel')}
          </span>
          <span className="text-xs font-extrabold text-encre-noire truncate">
            {displayTitle}
            {durationSec !== null ? ` (${t('ecoVideo.durationBadge', { duration: durationSec })})` : ''}
          </span>
        </div>
      </div>

      {onClear && (
        <button
          type="button"
          onClick={onClear}
          disabled={disabled}
          title={t('ecoVideo.removeAttachmentTitle')}
          className="w-6 h-6 rounded border border-encre-noire/30 bg-cordel-bg hover:bg-[var(--color-cordel-rouge)] hover:text-white text-encre-noire text-xs font-black flex items-center justify-center cursor-pointer transition-colors shrink-0 disabled:opacity-40"
        >
          ✕
        </button>
      )}
    </div>
  );
}
