import React, { useState, useMemo } from 'react';
import { useTranslation } from '../LanguageContext';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';

/**
 * Tiroir dépliable « Parcourir le répertoire » avec recherche par titre,
 * témoin « En préparation » et sélection rapide par cases à cocher.
 */
export default function EventRepertoireBrowseDrawer({
  activePieces = [],
  selectedPieceIds,
  getDisciplineBadges,
  disabled = false,
  onTogglePiece
}) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');

  const filteredPieces = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return activePieces;
    return activePieces.filter((p) =>
      extractPieceDisplayTitle(p, '').toLowerCase().includes(term)
    );
  }, [activePieces, searchTerm]);

  return (
    <div className="p-2.5 rounded border border-dashed border-[var(--encre-noire)]/30 bg-[var(--cordel-bg-light)] flex flex-col gap-2 animate-fadeIn">
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        placeholder={t('agenda.filterPiecesPlaceholder') || 'Filtrer les morceaux par titre...'}
        className="theme-input text-xs py-1 px-2 bg-white w-full"
      />
      <div className="max-h-44 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
        {filteredPieces.map((piece) => {
          const isChecked = selectedPieceIds.has(piece.id);
          const badges = getDisciplineBadges(piece);
          const displayTitle = extractPieceDisplayTitle(piece, t('repertoire.untitledPiece') || 'Morceau sans titre');
          const isInPreparation = piece.statutSaison === 'chantier';

          return (
            <label
              key={piece.id}
              className={`flex items-center justify-between p-1.5 rounded text-xs cursor-pointer transition-colors select-none gap-2 ${
                isChecked ? 'bg-emerald-100/70 font-bold' : 'hover:bg-black/5'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={disabled}
                  onChange={() => onTogglePiece(piece.id, isChecked)}
                  className="w-3.5 h-3.5 accent-[var(--color-cordel-vert,#2d6a4f)] cursor-pointer shrink-0"
                />
                <span className="truncate text-[var(--encre-noire)]">{displayTitle}</span>
                {isInPreparation && (
                  <span className="shrink-0 text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                    🔨 {t('agenda.pieceInPreparation') || 'En préparation'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0 ml-1">
                {badges.map((b) => (
                  <span key={b.key} className="text-[10px]" title={b.label}>
                    {b.emoji}
                  </span>
                ))}
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}
