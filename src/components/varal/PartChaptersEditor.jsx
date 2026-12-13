import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Sous-composant d'édition des chapitres / étapes de fabrication d'une pièce
 * de nomenclature. Extrait de `PartEditor.jsx` pour respecter la loi anti-monolithe.
 */
export default function PartChaptersEditor({
  chapitres = [],
  materiels = [],
  outils = [],
  onAddChapitre,
  onUpdateChapitre,
  onRemoveChapitre,
  onToggleChapitreMat,
  onToggleChapitreOutil
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-2 p-2 border border-dashed border-cordel-master-dark/30 rounded mt-2">
      <div className="flex justify-between items-center">
        <label className="text-[10px] uppercase font-bold text-cordel-master-dark">
          {t('lutherieUi.partTutorialStepsLabel')}
        </label>
        <button
          type="button"
          onClick={onAddChapitre}
          className="text-[10px] bg-cordel-master-dark/10 hover:bg-cordel-master-dark/20 px-2 py-1 rounded font-bold cursor-pointer"
        >
          {t('lutherieUi.btnAddStep')}
        </button>
      </div>

      {chapitres.length === 0 && (
        <p className="text-[10px] italic text-stone-500 text-center py-2">
          {t('lutherieUi.noFabricationStepAdded')}
        </p>
      )}

      {chapitres.map((chap, idx) => (
        <div key={chap.id} className="relative flex flex-col gap-2 p-2 bg-white/50 border border-encre-noire/10 rounded mb-2">
          <button
            type="button"
            onClick={() => onRemoveChapitre(idx)}
            className="absolute top-1 right-1 text-red-500 font-bold hover:bg-red-50 px-1 rounded cursor-pointer"
            title={t('common.delete')}
            aria-label={t('common.delete')}
          >
            ✕
          </button>

          <input
            type="text"
            value={chap.titre}
            onChange={(e) => onUpdateChapitre(idx, 'titre', e.target.value)}
            className="theme-input text-[11px] font-bold py-1 w-11/12 bg-transparent border-b border-dashed border-cordel-master-dark/30"
            placeholder={t('lutherieUi.stepTitlePlaceholder', { step: idx + 1 })}
          />
          <textarea
            value={chap.texte}
            onChange={(e) => onUpdateChapitre(idx, 'texte', e.target.value)}
            className="theme-input text-[10px] py-1 min-h-[60px]"
            placeholder={t('lutherieUi.stepInstructionsPlaceholder')}
          />
          <input
            type="url"
            value={chap.photoUrl}
            onChange={(e) => onUpdateChapitre(idx, 'photoUrl', e.target.value)}
            className="theme-input text-[9px] py-1 text-blue-600"
            placeholder={t('lutherieUi.stepImageUrlPlaceholder')}
          />

          {(materiels.length > 0 || outils.length > 0) && (
            <div className="flex flex-col gap-1 mt-2 p-2 bg-black/5 rounded">
              <span className="text-[9px] uppercase font-bold text-cordel-master-dark mb-1">
                {t('lutherieUi.assignToolsAndMaterialsToStep')}
              </span>
              <div className="flex flex-wrap gap-1">
                {materiels.map((mat) => {
                  const isSelected = (chap.materiaux || []).includes(mat);
                  return (
                    <button
                      key={mat}
                      type="button"
                      onClick={() => onToggleChapitreMat(idx, mat)}
                      className={`text-[9px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-cordel-wood text-white border-cordel-wood font-bold'
                          : 'bg-white text-encre-noire border-encre-noire/20'
                      }`}
                    >
                      {mat}
                    </button>
                  );
                })}
                {outils.map((outil) => {
                  const isSelected = (chap.outils || []).includes(outil);
                  return (
                    <button
                      key={outil}
                      type="button"
                      onClick={() => onToggleChapitreOutil(idx, outil)}
                      className={`text-[9px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-cordel-wood text-white border-cordel-wood font-bold'
                          : 'bg-white text-encre-noire border-encre-noire/20'
                      }`}
                    >
                      🛠 {outil}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
