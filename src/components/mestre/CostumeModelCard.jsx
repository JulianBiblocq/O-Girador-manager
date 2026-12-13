import React from 'react';
import CordelCard from '../CordelCard';
import { translateCostumeTargetCategory } from '../../utils/wardrobeDisplayUtils';

/**
 * Carte récapitulative d'un modèle de costume dans `CostumesAdminManager`.
 * Traduit le badge de catégorie cible tout en préservant les valeurs Firestore.
 */
export default function CostumeModelCard({ costume, onEdit, onDelete, t }) {
  const pieces = Array.isArray(costume.pieces) ? costume.pieces : [];
  const targetLabel = translateCostumeTargetCategory(costume.targetCategory || 'Tous', t);

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-4 flex flex-col justify-between gap-3 bg-cordel-bg">
      <div>
        <div className="flex justify-between items-start gap-2 border-b border-dashed border-cordel-master-dark/15 pb-2">
          <div>
            <h4 className="font-black text-xs text-encre-noire uppercase tracking-wider">
              {costume.title}
            </h4>
            <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] uppercase mt-0.5 inline-block">
              {targetLabel}
            </span>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onEdit(costume)}
              className="text-[9px] font-bold px-2 py-0.5 bg-cordel-bg-light border border-encre-noire rounded hover:bg-white cursor-pointer"
            >
              {t('costumerie.btnEditPencil')}
            </button>
            <button
              type="button"
              onClick={() => onDelete(costume.id)}
              aria-label={t('wardrobeUi.deleteCostumeTitle')}
              title={t('wardrobeUi.deleteCostumeTitle')}
              className="text-[9px] font-bold px-2 py-0.5 bg-red-100 text-red-700 border border-red-300 rounded hover:bg-red-200 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {costume.description && (
          <p className="text-[10px] italic text-cordel-master-dark opacity-75 mt-2">
            {costume.description}
          </p>
        )}

        <div className="mt-3 flex flex-col gap-1.5">
          <span className="text-[9px] font-black uppercase text-cordel-master-dark opacity-70">
            {t('costumerie.piecesAssociees')}{pieces.length}) :
          </span>
          {pieces.length === 0 ? (
            <span className="text-[9px] italic opacity-50">{t('costumerie.aucunePieceLiee')}</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {pieces.map((piece) => (
                <span
                  key={piece.id}
                  className={`text-[9px] px-2 py-0.5 rounded border border-dashed flex items-center gap-1 font-bold ${
                    piece.isMandatory !== false
                      ? 'bg-cordel-master-dark/10 text-encre-noire border-cordel-wood'
                      : 'bg-white/40 text-cordel-master-dark/80 border-cordel-master-dark/20'
                  }`}
                >
                  {piece.name}{' '}
                  {piece.isMandatory !== false
                    ? `(${t('costumerie.badgePieceMandatory')})`
                    : `(${t('costumerie.badgePieceOptional')})`}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </CordelCard>
  );
}
