import React from 'react';
import CordelButton from '../CordelButton';
import CostumePieceFormBox from './CostumePieceFormBox';
import { resolveCostumeTargetOptions } from '../../utils/wardrobeDisplayUtils';

/**
 * Modale d'édition/création d'un modèle de costume et de ses pièces associées.
 */
export default function CostumeEditorModal({
  editingCostume,
  costumeForm,
  setCostumeForm,
  pieceForm,
  setPieceForm,
  workshops = [],
  associationConfig = null,
  saving,
  onAddPiece,
  onEditPiece,
  onRemovePiece,
  onSave,
  onClose,
  t
}) {
  const targetOptions = resolveCostumeTargetOptions(
    associationConfig,
    costumeForm.targetCategory,
    t
  );
  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && !saving && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-encre-noire/70 backdrop-blur-xs select-none outline-none animate-fade-in"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg bg-cordel-bg shadow-2xl border-2 border-cordel-master-dark/40 overflow-hidden text-left">
        <div className="flex-shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/25 flex justify-between items-center bg-cordel-bg">
          <h3 className="font-heading font-black text-base text-encre-noire tracking-wider uppercase">
            {editingCostume ? t('wardrobeUi.editCostumeModalTitle') : t('costumerie.modalNewCostumeTitle')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-base font-extrabold text-cordel-wood hover:text-red-600 cursor-pointer"
            title={t('costumerie.fermerEchap')}
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSave} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('costumerie.titreDuCostume')}
              </label>
              <input
                type="text"
                value={costumeForm.title}
                onChange={(e) => setCostumeForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder={t('costumerie.exCostumeBlancPercussion')}
                required
                disabled={saving}
                className="theme-input text-xs font-bold w-full"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('costumerie.categorieCible')}
              </label>
              <select
                value={costumeForm.targetCategory}
                onChange={(e) => setCostumeForm((prev) => ({ ...prev, targetCategory: e.target.value }))}
                disabled={saving}
                className="theme-input text-xs font-bold w-full bg-cordel-bg-light"
              >
                {targetOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('costumerie.descriptionFacultative')}
              </label>
              <textarea
                value={costumeForm.description}
                onChange={(e) => setCostumeForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder={t('costumerie.descriptionDuCostumeEvenementsAssocies')}
                rows={2}
                disabled={saving}
                className="theme-input text-xs w-full resize-none"
              />
            </div>

            <div className="border-t border-dashed border-cordel-master-dark/20 pt-3 flex flex-col gap-3">
              <h4 className="font-extrabold text-xs text-cordel-wood uppercase tracking-wider">
                {t('costumerie.piecesComposantCeCostume')}{costumeForm.pieces.length})
              </h4>

              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
                {(costumeForm.pieces || []).length === 0 ? (
                  <span className="text-[10px] italic opacity-60">{t('costumerie.aucunePieceAjouteePourLe')}</span>
                ) : (
                  (costumeForm.pieces || []).map((piece, index) => (
                    <div key={piece.id || index} className="p-2.5 bg-white/40 border border-dashed border-cordel-master-dark/20 rounded flex justify-between items-center text-xs">
                      <div className="flex flex-col">
                        <span className="font-bold text-encre-noire">{piece.name}</span>
                        <span className="text-[9px] text-cordel-master-dark opacity-75">
                          {piece.isMandatory !== false ? `★ ${t('costumerie.badgePieceMandatory')}` : t('costumerie.badgePieceOptional')}
                          {piece.tutorialNotes ? ` • ${t('wardrobeUi.tutorialSavedSuffix')}` : ''}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => onEditPiece(piece)} className="text-cordel-wood hover:text-cordel-master-dark font-extrabold text-xs cursor-pointer px-2 py-0.5">
                          {t('costumerie.btnEdit')}
                        </button>
                        <button type="button" onClick={() => onRemovePiece(piece.id)} className="text-red-700 hover:text-red-900 font-extrabold text-xs cursor-pointer px-2 py-0.5">
                          {t('costumerie.supprimer')}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <CostumePieceFormBox
                pieceForm={pieceForm}
                setPieceForm={setPieceForm}
                workshops={workshops}
                onAddPiece={onAddPiece}
                t={t}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-dashed border-cordel-master-dark/20">
              <CordelButton type="button" variant="default" onClick={onClose} disabled={saving} className="py-2 px-4 text-xs font-bold uppercase">
                {t('costumerie.annuler')}
              </CordelButton>
              <CordelButton type="submit" variant="ocre" useExtremeBorder={true} disabled={saving || costumeForm.pieces.length === 0} className="py-2 px-4 text-xs font-black uppercase tracking-wider">
                {saving ? t('common.saving') : t('costumerie.btnSaveCostume')}
              </CordelButton>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
