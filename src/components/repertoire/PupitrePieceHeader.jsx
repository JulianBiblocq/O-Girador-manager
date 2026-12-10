// En-tête fixe du pupitre Répertoire (titre, BPM, badges, actions et notes du Mestre).
import React from 'react';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { useTranslation } from '../LanguageContext';

/**
 * En-tête fixe du panneau droit du Répertoire, extensible par slots pour Adhérent et Mestria.
 */
export default function PupitrePieceHeader({
  piece,
  displayTitle = '',
  pupitreMetaBadgesSlot = null,
  pupitreHeaderActionsSlot = null
}) {
  const { t } = useTranslation();

  if (!piece) return null;

  const resolvedTitle = displayTitle || extractPieceDisplayTitle(piece, t('repertoire.untitledPiece'));
  const hasNotes = Boolean(piece.notes && piece.notes.trim() !== '');

  return (
    <div className="p-4 bg-cordel-card-bg border-b-2 border-dashed border-cordel-master-dark/25 flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base sm:text-lg font-black uppercase tracking-wide text-cordel-wood leading-tight break-words">
              {resolvedTitle}
            </h3>
            {piece.activeBpm && (
              <span className="text-[10px] font-black text-encre-noire/80 bg-cordel-bg px-2 py-0.5 rounded border border-encre-noire/20 shrink-0">
                {t('repertoire.tempoBpm', { bpm: piece.activeBpm })}
              </span>
            )}
          </div>
          {pupitreMetaBadgesSlot}
        </div>

        {pupitreHeaderActionsSlot && (
          <div className="flex items-center gap-2 flex-wrap sm:justify-end shrink-0">
            {pupitreHeaderActionsSlot}
          </div>
        )}
      </div>

      {/* Notes d'intention du Mestre si renseignées */}
      {hasNotes && (
        <div className="p-2.5 rounded bg-cordel-bg border border-dashed border-[var(--color-cordel-ocre)]/60 text-left">
          <span className="text-[10px] uppercase font-black text-cordel-wood flex items-center gap-1.5 mb-1">
            <span>📝</span>
            <span>{t('pedagogy.modals.notesDuMestre')}</span>
          </span>
          <p className="text-xs text-encre-noire whitespace-pre-wrap leading-relaxed">
            {piece.notes}
          </p>
        </div>
      )}
    </div>
  );
}
