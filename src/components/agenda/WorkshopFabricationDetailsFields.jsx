import React from 'react';

/**
 * Sous-composant d'affichage des chantiers sélectionnés, outils requis,
 * matériaux et consignes de sécurité pour un atelier de fabrication.
 * Extrait de WorkshopProgramSelector.jsx conformément à la Règle du Boy-Scout.
 */
export default function WorkshopFabricationDetailsFields({
  currentProgramme,
  disabled = false,
  onRemovePieceCible,
  onOutilsChange,
  onMateriauxChange,
  onSecuriteChange,
  t
}) {
  return (
    <>
      {/* Liste des chantiers actuellement ajoutés au programme */}
      {currentProgramme.piecesCibles && currentProgramme.piecesCibles.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-700">
            {t('agendaUi.workshopPlannedProjects')}
          </p>
          <div className="flex flex-col gap-1.5">
            {currentProgramme.piecesCibles.map((item, idx) => (
              <div
                key={`${item.projetId}-${item.partId}-${idx}`}
                className="flex items-center justify-between bg-white p-2 rounded border border-stone-200 shadow-2xs"
              >
                <div className="flex flex-col text-left">
                  <span className="text-xs font-black text-cordel-wood">
                    🥁 {item.nomProjet} — <span className="text-encre-noire font-bold">{item.nomPiece}</span>
                  </span>
                  <span className="text-[10px] text-[var(--color-cordel-vert)] font-bold">
                    {t('agendaUi.workshopStepFraction', {
                      current: item.etapeCibleIndex + 1,
                      total: item.totalEtapes,
                      title: item.titreEtape
                    })}
                  </span>
                  {item.consigneEtape && (
                    <span className="text-[9px] text-stone-500 line-clamp-1 italic">
                      {t('agendaUi.workshopInstructionPrefix')} {item.consigneEtape}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemovePieceCible(idx)}
                  disabled={disabled}
                  className="text-[10px] text-[var(--color-cordel-rouge)] hover:underline font-bold px-2 py-1 cursor-pointer"
                  title={t('agendaUi.workshopRemoveProjectTitle')}
                >
                  {t('agendaUi.removePieceBtn')} ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Boîte à Outils et Matériaux agrégés automatiquement */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-stone-200">
        {/* Outils requis */}
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-black uppercase text-stone-700 flex items-center gap-1">
            <span>🔧 {t('agendaUi.workshopToolsLabel')}</span>
            <span className="text-[8px] font-normal text-stone-500">{t('agendaUi.commaSeparatedHint')}</span>
          </label>
          <input
            type="text"
            value={(currentProgramme.outilsRequis || []).join(', ')}
            onChange={(e) => onOutilsChange(e.target.value)}
            disabled={disabled}
            placeholder={t('agendaUi.workshopToolsPlaceholder')}
            className="theme-input text-[10px] p-1.5 bg-white border rounded"
          />
        </div>

        {/* Matériaux requis */}
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-black uppercase text-stone-700 flex items-center gap-1">
            <span>📦 {t('agendaUi.workshopMaterialsLabel')}</span>
            <span className="text-[8px] font-normal text-stone-500">{t('agendaUi.commaSeparatedHint')}</span>
          </label>
          <input
            type="text"
            value={(currentProgramme.materiauxRequis || []).join(', ')}
            onChange={(e) => onMateriauxChange(e.target.value)}
            disabled={disabled}
            placeholder={t('agendaUi.workshopMaterialsPlaceholder')}
            className="theme-input text-[10px] p-1.5 bg-white border rounded"
          />
        </div>
      </div>

      {/* Consignes de Sécurité & EPI */}
      <div className="flex flex-col gap-1">
        <label className="text-[9px] font-black uppercase text-stone-700 flex items-center gap-1">
          <span>⚠️ {t('agendaUi.workshopSafetyLabel')}</span>
        </label>
        <input
          type="text"
          value={currentProgramme.consignesSecurite || ''}
          onChange={(e) => onSecuriteChange(e.target.value)}
          disabled={disabled}
          placeholder={t('agendaUi.workshopSafetyPlaceholder')}
          className="theme-input text-[10px] p-1.5 bg-white border rounded"
        />
      </div>
    </>
  );
}
