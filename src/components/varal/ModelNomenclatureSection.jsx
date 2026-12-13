import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Affiche le résumé compilé des matériaux/outils et la liste de nomenclature
 * des pièces d'un modèle d'instrument. Extrait d'`InstrumentModelEditor.jsx`.
 */
export default function ModelNomenclatureSection({
  aggregatedData = { materiels: [], outils: [] },
  parts = [],
  onAddPart,
  onEditPart,
  onDeletePart
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-2 p-3 bg-cordel-master-dark/5 rounded border border-dashed border-cordel-master-dark/20">
        <div>
          <h5 className="text-[10px] font-bold text-cordel-wood uppercase mb-1">
            {t('lutherie.summaryMaterialsRequired')}
          </h5>
          <div className="flex flex-wrap gap-1">
            {aggregatedData.materiels.length === 0 ? (
              <span className="text-[9px] opacity-60">{t('lutherie.noMaterialsDefined')}</span>
            ) : (
              aggregatedData.materiels.map((m, i) => (
                <span key={i} className="text-[9px] bg-white px-1.5 py-0.5 rounded border border-cordel-master-dark/20">
                  {m}
                </span>
              ))
            )}
          </div>
        </div>
        <div>
          <h5 className="text-[10px] font-bold text-cordel-wood uppercase mb-1">
            {t('lutherie.summaryToolsRequired')}
          </h5>
          <div className="flex flex-wrap gap-1">
            {aggregatedData.outils.length === 0 ? (
              <span className="text-[9px] opacity-60">{t('lutherie.noToolsDefined')}</span>
            ) : (
              aggregatedData.outils.map((o, i) => (
                <span key={i} className="text-[9px] bg-white px-1.5 py-0.5 rounded border border-cordel-master-dark/20">
                  {o}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center border-b border-dashed border-cordel-master-dark/30 pb-2">
          <label className="text-[10px] uppercase font-bold text-cordel-master-dark">
            {t('lutherie.nomenclaturePiecesToMake')}
          </label>
          <button
            type="button"
            onClick={onAddPart}
            className="text-[10px] bg-cordel-wood text-white px-3 py-1 rounded font-bold shadow hover:brightness-110 cursor-pointer"
          >
            {t('lutherie.btnAddPiece')}
          </button>
        </div>

        {parts.length === 0 && (
          <div className="text-center py-6 border border-dashed border-stone-300 rounded bg-white/50">
            <span className="text-[10px] text-stone-500 italic">{t('lutherie.noPiecesDefined')}</span>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {parts.map((part) => (
            <div key={part.id} className="flex justify-between items-center p-2 bg-white border border-encre-noire/15 rounded shadow-sm">
              <div>
                <h6 className="text-xs font-bold text-encre-noire">{part.nom}</h6>
                <p className="text-[9px] text-stone-500 mt-0.5">
                  {t('lutherieUi.partSpecSummary', {
                    materials: part.materiels?.length || 0,
                    tools: part.outils?.length || 0,
                    steps: part.chapitres?.length || 0
                  })}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onEditPart(part)}
                  className="text-[10px] font-bold text-cordel-wood hover:underline cursor-pointer"
                >
                  {t('common.edit')}
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePart(part.id)}
                  className="text-[10px] font-bold text-red-500 hover:underline cursor-pointer"
                >
                  {t('common.delete')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
