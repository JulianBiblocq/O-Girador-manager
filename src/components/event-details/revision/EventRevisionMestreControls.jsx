import React from 'react';
import { useTranslation } from '../../LanguageContext';

/**
 * Contrôles compacts Mestre (↑, ↓, ✕) pour réordonner ou retirer un morceau du Fil conducteur.
 */
export default function EventRevisionMestreControls({
  index,
  total,
  morceauId,
  updatingSetlist = false,
  handleMoveMorceau,
  handleRemoveMorceau
}) {
  const { t } = useTranslation();
  const moveBtnClass =
    'px-1.5 py-0.5 rounded border border-[var(--encre-noire)]/30 bg-[var(--cordel-bg-light)] text-[10px] font-black disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed';

  return (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        disabled={updatingSetlist || index === 0}
        onClick={() => handleMoveMorceau?.(index, -1)}
        title={t('agenda.movePieceUp') || "Monter dans l'ordre"}
        className={moveBtnClass}
      >
        ↑
      </button>
      <button
        type="button"
        disabled={updatingSetlist || index >= total - 1}
        onClick={() => handleMoveMorceau?.(index, 1)}
        title={t('agenda.movePieceDown') || "Descendre dans l'ordre"}
        className={moveBtnClass}
      >
        ↓
      </button>
      <button
        type="button"
        disabled={updatingSetlist}
        onClick={() => handleRemoveMorceau?.(morceauId, index)}
        title={t('agenda.removePieceFromProgram') || 'Retirer du fil conducteur'}
        className="px-1.5 py-0.5 text-[10px] text-[var(--color-cordel-rouge,#8b2a1a)] hover:underline font-black cursor-pointer select-none"
      >
        ✕
      </button>
    </div>
  );
}
