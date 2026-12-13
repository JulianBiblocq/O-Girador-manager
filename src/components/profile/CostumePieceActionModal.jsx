import React from 'react';
import CordelButton from '../CordelButton';
import { translateCostumeEmplacement } from '../../utils/wardrobeDisplayUtils';

/**
 * Modale interactive ouverte au clic sur un marqueur du mannequin dans `MonVestiaire`.
 * Permet de cocher/décocher la pièce ou d'ouvrir son tutoriel de fabrication.
 */
export default function CostumePieceActionModal({
  actionPiece,
  isChecked = false,
  isSasBlocked = false,
  onTogglePiece,
  onOpenTutorial,
  onClose,
  t
}) {
  if (!actionPiece) return null;

  const locationLabel = translateCostumeEmplacement(actionPiece.emplacement || 'corps', t);

  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-encre-noire/70 backdrop-blur-xs select-none outline-none animate-fade-in"
    >
      <div className="relative w-full max-w-sm max-h-[90vh] flex flex-col rounded-lg bg-cordel-bg border-2 border-cordel-master-dark/40 shadow-2xl overflow-hidden text-left">
        {/* En-tête fixe */}
        <div className="flex-shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/25 flex justify-between items-start bg-cordel-bg">
          <div>
            <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] uppercase tracking-wider mb-1 inline-block">
              {t('costumerie.elementDeCostume')}
            </span>
            <h3 className="font-heading font-black text-base text-encre-noire tracking-wide">
              {actionPiece.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-base font-extrabold text-cordel-wood hover:text-red-600 cursor-pointer"
            title={t('costumerie.fermerEchap')}
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </div>

        {/* Corps défilable */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="flex items-center gap-2">
            <span className="theme-stamp-badge theme-stamp-badge-dark text-[8px] uppercase">
              {t('costumerie.location')} {locationLabel}
            </span>
            {actionPiece.isMandatory !== false ? (
              <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] uppercase">
                {t('costumerie.obligatoire')}
              </span>
            ) : (
              <span className="theme-stamp-badge theme-stamp-badge-ocre text-[8px] uppercase opacity-80">
                {t('costumerie.optionnel')}
              </span>
            )}
          </div>

          {(actionPiece.description || actionPiece.tutorialNotes) && (
            <div className="text-xs bg-white/50 p-2.5 rounded border border-dashed border-cordel-master-dark/20 text-cordel-wood font-bold">
              {actionPiece.description || actionPiece.tutorialNotes}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex-shrink-0 p-4 border-t border-dashed border-cordel-master-dark/20 flex flex-col gap-2 bg-cordel-bg">
          <CordelButton
            type="button"
            variant={isChecked ? 'default' : 'ocre'}
            useExtremeBorder={true}
            disabled={isSasBlocked}
            onClick={async () => {
              await onTogglePiece(actionPiece.costumeId, actionPiece.id, isChecked);
              onClose();
            }}
            className="w-full py-2.5 text-xs font-black uppercase tracking-wider"
          >
            {isChecked ? t('wardrobeUi.markNotOwnedBtn') : t('wardrobeUi.markOwnedBtn')}
          </CordelButton>

          <CordelButton
            type="button"
            variant="default"
            onClick={() => {
              onOpenTutorial(actionPiece);
              onClose();
            }}
            className="w-full py-2 text-xs font-bold uppercase tracking-wider"
          >
            {t('costumerie.tutorielDeFabrication')}
          </CordelButton>
        </div>
      </div>
    </div>
  );
}
