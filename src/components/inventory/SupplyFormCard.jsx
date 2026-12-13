import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

/**
 * Formulaire d'ajout/édition d'une matière première ou fourniture d'atelier.
 * Partagé entre Lutherie, Costumerie et Artisanat ; extrait de `SuppliesListView.jsx`.
 */
export default function SupplyFormCard({
  editingId,
  domaine,
  formData,
  supplies = [],
  tutorialSupplies = [],
  submitting = false,
  currencySymbol = '',
  onChange,
  onSelectTutorialSupply,
  onSubmit
}) {
  const { t } = useTranslation();
  const isCostumerie = domaine === 'costumerie';

  return (
    <CordelCard className="p-4 bg-cordel-bg-light border-dashed border-cordel-master-dark/30">
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <h4 className="text-xs font-bold text-encre-noire uppercase mb-1">
          {editingId ? t('lutherieUi.editSupplyFormTitle') : t('lutherieUi.newSupplyFormTitle')}
        </h4>

        {!editingId && tutorialSupplies.length > 0 && (
          <div className="bg-white/90 p-2.5 rounded border border-amber-300 flex flex-col gap-1.5 text-left">
            <span className="text-[9.5px] font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1">
              <span>💡</span> {t('lutherie.rawMaterialsRequiredByVaralTutos')}
            </span>
            <div className="flex flex-wrap gap-1">
              {tutorialSupplies.map((s) => {
                const alreadyInStock = supplies.some((ex) => ex.nom.toLowerCase().trim() === s.toLowerCase().trim());
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSelectTutorialSupply(s)}
                    className={`text-[9px] px-2 py-0.5 rounded border font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      alreadyInStock
                        ? 'bg-stone-100 text-stone-500 border-stone-300'
                        : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 shadow-2xs'
                    }`}
                    title={alreadyInStock ? t('lutherie.statusInStock') : t('lutherieUi.clickToSelectMaterialTitle')}
                  >
                    <span>{alreadyInStock ? '✓' : '+'}</span> {s}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.itemNameRequiredLabel')}</label>
            <input
              required
              name="nom"
              list="tutorial-supplies-datalist"
              value={formData.nom}
              onChange={onChange}
              className="theme-input text-xs"
              placeholder={t('lutherie.itemNamePlaceholder')}
            />
            <datalist id="tutorial-supplies-datalist">
              {tutorialSupplies.map((s) => <option key={s} value={s} />)}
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
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.categoryLabel')}</label>
            <input name="categorie" value={formData.categorie} onChange={onChange} className="theme-input text-xs" placeholder={t('lutherie.categoryPlaceholder')} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.initialStockLabel')}</label>
            <input type="number" name="quantiteStock" value={formData.quantiteStock} onChange={onChange} className="theme-input text-xs" min="0" step="0.1" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.unitLabel')}</label>
            <select name="unite" value={formData.unite} onChange={onChange} className="theme-input text-xs">
              <option value="unités">{t('lutherie.optUnitUnites')}</option>
              <option value="mètres">{t('lutherie.optUnitMetres')}</option>
              <option value="bobines">{t('lutherie.optUnitBobines')}</option>
              <option value="kg">{t('lutherie.optUnitKg')}</option>
              <option value="litres">{t('lutherie.optUnitLitres')}</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.criticalThresholdLabel')}</label>
            <input type="number" name="seuilCritique" value={formData.seuilCritique} onChange={onChange} className="theme-input text-xs" min="0" step="0.1" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">
              {t('lutherieUi.unitPriceLabel', { symbol: currencySymbol })}
            </label>
            <input type="number" name="prixUnitaire" value={formData.prixUnitaire} onChange={onChange} className="theme-input text-xs" min="0" step="0.01" placeholder="0.00" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.purchasePackageLabel')}</label>
            <input name="conditionnementAchat" value={formData.conditionnementAchat} onChange={onChange} className="theme-input text-xs" placeholder={t('lutherie.purchasePackagePlaceholder')} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.supplierLabel')}</label>
            <input name="fournisseur" value={formData.fournisseur} onChange={onChange} className="theme-input text-xs" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-cordel-master-dark uppercase">{t('lutherie.purchaseUrlLabel')}</label>
            <input type="url" name="urlFournisseur" value={formData.urlFournisseur} onChange={onChange} className="theme-input text-xs" />
          </div>
        </div>
        <div className="flex justify-end mt-2">
          <CordelButton type="submit" variant="vert" disabled={submitting} className="px-6 py-2 text-xs font-black uppercase">
            {submitting ? t('common.saving') : editingId ? `💾 ${t('common.update')}` : `💾 ${t('lutherie.btnSaveSupply')}`}
          </CordelButton>
        </div>
      </form>
    </CordelCard>
  );
}
