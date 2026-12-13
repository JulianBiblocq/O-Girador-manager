import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

/**
 * Formulaire d'ajout/édition d'un outil d'atelier (Lutherie, Costumerie ou Artisanat).
 * Extrait de `WorkshopToolsListView.jsx` pour respecter la loi anti-monolithe.
 */
export default function WorkshopToolFormCard({
  editingId,
  domaine,
  formData,
  tools = [],
  tutorialTools = [],
  suggestedLocations = [],
  submitting = false,
  currencySymbol = '',
  onChange,
  onSelectTutorialTool,
  onSubmit
}) {
  const { t } = useTranslation();
  const isCostumerie = domaine === 'costumerie';

  return (
    <CordelCard className="p-4 bg-cordel-bg-light border-dashed border-cordel-master-dark/30">
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <h4 className="text-xs font-bold text-encre-noire uppercase mb-1">
          {editingId ? t('lutherieUi.editToolFormTitle') : t('lutherieUi.newToolFormTitle')}
        </h4>

        {!editingId && tutorialTools.length > 0 && (
          <div className="bg-white/90 p-2.5 rounded border border-amber-300 flex flex-col gap-1.5 text-left">
            <span className="text-[9.5px] font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1">
              <span>💡</span> {t('lutherie.toolsRequiredByVaralTutos')}
            </span>
            <div className="flex flex-wrap gap-1">
              {tutorialTools.map((tTool) => {
                const alreadyInStock = tools.some((ex) => ex.nom.toLowerCase().trim() === tTool.toLowerCase().trim());
                return (
                  <button
                    key={tTool}
                    type="button"
                    onClick={() => onSelectTutorialTool(tTool)}
                    className={`text-[9px] px-2 py-0.5 rounded border font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      alreadyInStock
                        ? 'bg-stone-100 text-stone-500 border-stone-300'
                        : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 shadow-2xs'
                    }`}
                    title={alreadyInStock ? t('lutherie.statusInStock') : t('lutherieUi.clickToSelectToolTitle')}
                  >
                    <span>{alreadyInStock ? '✓' : '+'}</span> {tTool}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.toolNameRequiredLabel')}</label>
            <input
              required
              name="nom"
              list="tutorial-tools-datalist"
              value={formData.nom}
              onChange={onChange}
              className="theme-input text-xs"
              placeholder={t('lutherie.toolNamePlaceholder')}
            />
            <datalist id="tutorial-tools-datalist">
              {tutorialTools.map((tTool) => <option key={tTool} value={tTool} />)}
            </datalist>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.thCategory')}</label>
            <select name="domaine" value={formData.domaine} onChange={onChange} className="theme-input text-xs bg-white font-semibold">
              {isCostumerie ? (
                <>
                  <option value="costumerie">{t('lutherie.craftDomainCostumerie')}</option>
                  <option value="artisanat">{t('lutherie.filterCategoryArtisanat')}</option>
                </>
              ) : (
                <>
                  <option value="lutherie">{t('lutherie.filterCategoryLutherie')}</option>
                  <option value="artisanat">{t('lutherie.filterCategoryArtisanat')}</option>
                </>
              )}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.locationKeeperLabel')}</label>
            <input
              name="emplacement"
              list="locations-datalist"
              value={formData.emplacement}
              onChange={onChange}
              className="theme-input text-xs"
              placeholder={t('lutherie.locationKeeperPlaceholder')}
            />
            <datalist id="locations-datalist">
              {suggestedLocations.map((loc) => <option key={loc} value={loc} />)}
            </datalist>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.initialConditionLabel')}</label>
            <select name="etat" value={formData.etat} onChange={onChange} className="theme-input text-xs">
              <option value="neuf">{t('lutherie.stateNew')}</option>
              <option value="bon">{t('lutherie.optConditionGood')}</option>
              <option value="a_reparer">{t('lutherie.optConditionToRepair')}</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">
              {t('lutherieUi.toolPurchasePriceLabel', { symbol: currencySymbol })}
            </label>
            <input
              type="number"
              name="prixAchat"
              value={formData.prixAchat}
              onChange={onChange}
              className="theme-input text-xs"
              min="0"
              step="0.01"
              placeholder="0.00"
            />
          </div>

          <div className="flex items-center gap-2 pb-2">
            <input
              type="checkbox"
              id="isResidentCheck"
              name="isResident"
              checked={formData.isResident}
              onChange={onChange}
              className="w-4 h-4 cursor-pointer"
            />
            <label htmlFor="isResidentCheck" className="text-[10px] font-bold text-cordel-master-dark uppercase cursor-pointer">
              {t('lutherie.residentAtLocalNonMobileLabel')}
            </label>
          </div>
        </div>

        <div className="flex justify-end mt-2">
          <CordelButton type="submit" variant="vert" disabled={submitting} className="px-6 py-2 text-xs font-black uppercase">
            {submitting ? t('common.saving') : editingId ? `💾 ${t('common.update')}` : `💾 ${t('lutherie.btnSaveTool')}`}
          </CordelButton>
        </div>
      </form>
    </CordelCard>
  );
}
