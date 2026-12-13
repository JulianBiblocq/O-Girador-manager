import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import AddressAutocomplete from '../AddressAutocomplete';

/**
 * Panneau pliable de configuration des défraiements kilométriques et règles de covoiturage.
 * Utilise exclusivement un vocabulaire neutre multi-univers et le symbole de devise actif.
 */
export default function KilometricConfigPanel({
  formEnableCarpool,
  setFormEnableCarpool,
  formIndemnite,
  setFormIndemnite,
  formPointRassemblement,
  setFormPointRassemblement,
  formReimbursementRule,
  setFormReimbursementRule,
  savingSettings,
  onSave,
  currencySymbol = '€',
  t
}) {
  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
      <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3">
        🚗 {t('treasury.kmConfigTitle')}
      </h3>
      <div className="flex flex-col gap-3.5">
        <div className="flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={formEnableCarpool}
            onChange={(e) => setFormEnableCarpool(e.target.checked)}
            disabled={savingSettings}
            className="w-4 h-4 cursor-pointer mt-0.5 shrink-0"
            id="formEnableCarpool"
          />
          <div className="flex flex-col text-left">
            <label htmlFor="formEnableCarpool" className="text-xs font-bold text-encre-noire cursor-pointer">
              {t('treasury.kmEnableAutoCalc')}
            </label>
          </div>
        </div>

        {formEnableCarpool && (
          <div className="flex flex-col gap-3.5 border-t border-dashed border-cordel-master-dark/10 pt-3 mt-1">
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                {t('treasury.kmRatePerKmLabel', { symbol: currencySymbol })}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formIndemnite}
                onChange={(e) => setFormIndemnite(parseFloat(e.target.value) || 0)}
                disabled={savingSettings}
                placeholder="0.40"
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
              />
            </div>

            <div className="flex flex-col gap-1 text-left">
              <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                {t('treasury.kmDefaultAddressLabel')}
              </label>
              <React.Suspense
                fallback={
                  <div className="text-[10px] font-bold py-2 text-cordel-wood animate-pulse">
                    ⏳ {t('treasury.kmAddressLoading')}
                  </div>
                }
              >
                <AddressAutocomplete
                  name="pointRassemblementDefaut"
                  value={formPointRassemblement}
                  onChange={(e) => setFormPointRassemblement(e.target.value)}
                  disabled={savingSettings}
                  placeholder={t('treasury.kmAddressPlaceholder')}
                  className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
                />
              </React.Suspense>
            </div>

            <div className="flex flex-col gap-1 text-left">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('treasury.kmEligibilityRuleLabel')}
              </label>
              <select
                value={formReimbursementRule}
                onChange={(e) => setFormReimbursementRule(e.target.value)}
                disabled={savingSettings}
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full cursor-pointer"
              >
                <option value="all_drivers">{t('treasury.kmRuleAllDriversOpt')}</option>
                <option value="full_cars_only">{t('treasury.kmRuleFullCarsOpt')}</option>
              </select>
            </div>
          </div>
        )}

        <CordelButton
          type="button"
          variant="ocre"
          useExtremeBorder={true}
          onClick={onSave}
          disabled={savingSettings}
          className="py-2 text-[10px] font-black uppercase tracking-widest mt-2"
        >
          {savingSettings ? t('treasury.btnSavingEllipsis') : t('treasury.kmSaveConfigBtn')}
        </CordelButton>
      </div>
    </CordelCard>
  );
}
