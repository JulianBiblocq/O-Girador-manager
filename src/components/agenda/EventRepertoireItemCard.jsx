import React from 'react';
import { useTranslation } from '../LanguageContext';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';

/**
 * Carte individuelle d'un morceau au programme (création/édition d'événement).
 * Permet le réordonnancement (↑ / ↓), le retrait et la saisie de la note d'intention.
 */
export default function EventRepertoireItemCard({
  index = 0,
  total = 0,
  item,
  badges = [],
  disabled = false,
  onMove,
  onRemove,
  onNoteChange
}) {
  const { t } = useTranslation();
  const itemId = item.pieceId || item.repertoireId || item.id;
  const displayTitle = extractPieceDisplayTitle(item, t('repertoire.untitledPiece') || 'Morceau sans titre');

  return (
    <div className="p-2.5 rounded border border-encre-noire/20 bg-white shadow-2xs flex flex-col gap-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="text-[11px] font-black text-cordel-wood shrink-0">
            {index + 1}.
          </span>
          <span className="font-extrabold text-encre-noire text-sm truncate">
            {displayTitle}
          </span>
          <div className="flex items-center gap-1">
            {badges.map((b) => (
              <span
                key={b.key}
                className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded border flex items-center gap-0.5 ${b.cls}`}
              >
                <span>{b.emoji}</span>
                <span className="hidden sm:inline">{b.label}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {typeof onMove === 'function' && (
            <>
              <button
                type="button"
                onClick={() => onMove(index, -1)}
                disabled={disabled || index === 0}
                title={t('agenda.movePieceUp') || "Monter dans l'ordre"}
                className="px-1.5 py-0.5 rounded border border-encre-noire/25 bg-cordel-bg-light text-[10px] font-black disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => onMove(index, 1)}
                disabled={disabled || index >= total - 1}
                title={t('agenda.movePieceDown') || "Descendre dans l'ordre"}
                className="px-1.5 py-0.5 rounded border border-encre-noire/25 bg-cordel-bg-light text-[10px] font-black disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
              >
                ↓
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onRemove(itemId)}
            disabled={disabled}
            className="text-[10px] text-[var(--color-cordel-rouge,#8b2a1a)] hover:underline font-black cursor-pointer shrink-0 ml-1"
            title="Retirer ce morceau du programme"
          >
            ✕ Retirer
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-0.5">
        <label className="text-[8px] uppercase font-bold text-cordel-master-dark/70">
          🎯 Note d&apos;intention / Focus de travail
        </label>
        <input
          type="text"
          value={item.notes || ''}
          onChange={(e) => onNoteChange(itemId, e.target.value)}
          disabled={disabled}
          placeholder="Ex : Bien travailler le chant cette semaine, break à 95 BPM..."
          className="theme-input text-xs py-1 px-2 bg-[#fdfaf2] border-dashed border-encre-noire/25 focus:bg-white"
        />
      </div>
    </div>
  );
}
