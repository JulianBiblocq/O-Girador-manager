// Panneau gauche (1/3) : recherche instantanée, filtres optionnels et liste compacte des morceaux.
import React from 'react';
import { XiloClose } from '../XiloIcons';
import RepertoirePieceListItem from './RepertoirePieceListItem';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { useTranslation } from '../LanguageContext';

/**
 * Panneau liste partagé du Répertoire (Adhérent & Mestria).
 *
 * @param {Object} props
 * @param {Array} props.pieces - Morceaux filtrés à afficher
 * @param {string|null} props.selectedPieceId - Identifiant du morceau sélectionné
 * @param {Function} props.onSelectPiece - Callback de sélection d'un morceau
 * @param {string} props.searchQuery - Recherche textuelle active
 * @param {Function} props.onSearchChange - Callback de mise à jour de la recherche
 * @param {'member'|'mestre'} [props.mode='member'] - Contexte d'affichage
 * @param {Array} [props.trainings=[]] - Entraînements du groupe
 * @param {Object} [props.piecesProgress={}] - Progression élève { [pieceId]: { confort } }
 * @param {Object} [props.revisionsDemandees={}] - Demandes de révision { [pieceId]: boolean }
 * @param {React.ReactNode} [props.listFiltersSlot=null] - Slot filtres (saison/chantier/archive Lot 2)
 * @param {Function|null} [props.renderItemStatusDot=null] - Slot témoin droit par morceau (Lot 2)
 */
export default function RepertoirePieceListPanel({
  pieces = [],
  selectedPieceId = null,
  onSelectPiece,
  searchQuery = '',
  onSearchChange,
  mode = 'member',
  trainings = [],
  piecesProgress = {},
  revisionsDemandees = {},
  listFiltersSlot = null,
  renderItemStatusDot = null
}) {
  const { t } = useTranslation();

  const countLabel =
    pieces.length > 1
      ? t('repertoire.pieceCountPlural', { count: pieces.length })
      : t('repertoire.pieceCountSingular', { count: pieces.length });

  return (
    <aside className="bg-cordel-bg-light border-2 border-encre-noire rounded-lg shadow-[2px_2px_0px_0px_var(--encre-noire)] flex flex-col overflow-hidden md:sticky md:top-4 md:max-h-[calc(100vh-8rem)] text-left">
      {/* En-tête fixe du panneau gauche : recherche + slot filtres */}
      <div className="p-3 border-b-2 border-dashed border-cordel-master-dark/25 bg-cordel-card-bg flex flex-col gap-2 shrink-0">
        <div className="relative w-full">
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={`🔍 ${t('repertoire.searchPlaceholder')}`}
            className="theme-input w-full text-xs font-bold py-1.5 pl-3 pr-8 bg-theme-input border-2 border-encre-noire rounded text-encre-noire"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={t('common.close')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-encre-noire/60 hover:text-cordel-wood p-0.5 cursor-pointer"
            >
              <XiloClose size={12} />
            </button>
          )}
        </div>

        {listFiltersSlot}

        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-cordel-master-dark/70">
          <span>{countLabel}</span>
        </div>
      </div>

      {/* Liste défilante des morceaux */}
      <div className="flex-1 overflow-y-auto divide-y divide-encre-noire/15">
        {pieces.length === 0 ? (
          <div className="p-6 text-center text-xs font-bold text-cordel-master-dark/70">
            {t('repertoire.noPiecesFound')}
          </div>
        ) : (
          pieces.map((piece) => (
            <RepertoirePieceListItem
              key={piece.id}
              piece={piece}
              displayTitle={extractPieceDisplayTitle(piece, t('repertoire.untitledPiece'))}
              isSelected={piece.id === selectedPieceId}
              onSelect={onSelectPiece}
              mode={mode}
              trainings={trainings}
              comfortLevel={piecesProgress[piece.id]?.confort}
              isRevisionRequested={Boolean(revisionsDemandees[piece.id])}
              renderItemStatusDot={renderItemStatusDot}
            />
          ))
        )}
      </div>
    </aside>
  );
}
