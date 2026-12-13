import React from 'react';
import CordelButton from '../CordelButton';

/**
 * Formulaire modulaire d'ajout ou d'édition d'une pièce rattachée à un modèle de costume.
 */
export default function CostumePieceFormBox({
  pieceForm,
  setPieceForm,
  workshops = [],
  onAddPiece,
  t
}) {
  return (
    <div className="p-3 bg-cordel-master-light/10 border border-cordel-master-dark/20 rounded flex flex-col gap-2 mt-1">
      <span className="text-[10px] font-black uppercase text-cordel-wood">
        {pieceForm.id ? t('wardrobeUi.editPieceFormHeading') : t('costumerie.btnAddPieceToCostume')}
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="text"
          placeholder={t('costumerie.nomDeLaPieceEx')}
          value={pieceForm.name}
          onChange={(e) => setPieceForm((prev) => ({ ...prev, name: e.target.value }))}
          className="theme-input text-xs font-bold"
        />
        <select
          value={pieceForm.emplacement || 'torse'}
          onChange={(e) => setPieceForm((prev) => ({ ...prev, emplacement: e.target.value }))}
          className="theme-input text-xs font-bold bg-cordel-bg-light"
        >
          <option value="tete">{t('costumerie.teteAccessoireHaut')}</option>
          <option value="torse">{t('costumerie.torseHaut')}</option>
          <option value="jambes">{t('costumerie.jambesBas')}</option>
          <option value="pieds">{t('costumerie.piedsChaussures')}</option>
          <option value="accessoire">{t('costumerie.accessoirePortatif')}</option>
        </select>
      </div>

      <label className="flex items-center gap-1.5 text-xs font-bold text-encre-noire cursor-pointer">
        <input
          type="checkbox"
          checked={pieceForm.isMandatory !== false}
          onChange={(e) => setPieceForm((prev) => ({ ...prev, isMandatory: e.target.checked }))}
          className="w-4 h-4 cursor-pointer"
        />
        <span>{t('costumerie.pieceObligatoirePourCeCostume')}</span>
      </label>

      <input
        type="text"
        placeholder={t('costumerie.descriptionMateriauxExFaitAvec')}
        value={pieceForm.description || ''}
        onChange={(e) => setPieceForm((prev) => ({ ...prev, description: e.target.value }))}
        className="theme-input text-xs font-bold w-full"
      />

      <div className="flex flex-col gap-1">
        <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
          {t('costumerie.liaisonAvecUnTutorielDe')}
        </label>
        <select
          value={pieceForm.tutorialId || ''}
          onChange={(e) => setPieceForm((prev) => ({ ...prev, tutorialId: e.target.value }))}
          className="theme-input text-xs font-bold bg-white"
        >
          <option value="">{t('costumerie.aucunTutorielLie')}</option>
          {workshops.map((ws) => (
            <option key={ws.id} value={ws.id}>📖 {ws.titre}</option>
          ))}
        </select>
        <span className="text-[8px] text-cordel-master-dark opacity-70 italic">
          {t('costumerie.lierCettePieceAUn')}
        </span>
      </div>

      <div className="flex justify-end mt-1">
        <CordelButton
          type="button"
          variant="default"
          onClick={onAddPiece}
          disabled={!pieceForm.name.trim()}
          className="text-[9px] py-1 px-3 uppercase font-black"
        >
          {t('costumerie.validerCettePiece')}
        </CordelButton>
      </div>
    </div>
  );
}
