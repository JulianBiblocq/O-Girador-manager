import React from 'react';
import CordelCard from '../../CordelCard';
import { useTranslation } from '../../LanguageContext';

const CURRENCY_OPTIONS = [
  { code: 'EUR', symbol: '€', labelKey: 'settings.identity.currencyLanguage.eurLabel' },
  { code: 'BRL', symbol: 'R$', labelKey: 'settings.identity.currencyLanguage.brlLabel' }
];

const LANGUAGE_OPTIONS = [
  { code: 'fr', badge: 'FR', labelKey: 'settings.identity.currencyLanguage.frLabel' },
  { code: 'pt', badge: 'PT-BR', labelKey: 'settings.identity.currencyLanguage.ptLabel' }
];

/**
 * Carte dédiée au réglage explicite de la Devise (`EUR | BRL`) et de la Langue par défaut
 * (`FR | PT-BR`) de l'association dans l'onglet Identité (`config-identity`).
 */
export default function CurrencyLanguageCard({ formData = {}, handleChange, saving = false }) {
  const { t } = useTranslation();

  const activeCurrency = String(
    formData.currency || formData.devise || formData.publicTheme?.currency || 'EUR'
  ).trim().toUpperCase() === 'BRL'
    ? 'BRL'
    : 'EUR';

  const activeDefaultLanguage = String(formData.defaultLanguage || 'fr').trim().toLowerCase().startsWith('pt')
    ? 'pt'
    : 'fr';

  const handleSelectCurrency = (code) => {
    handleChange('currency', code);
    handleChange('devise', code);
    handleChange('publicTheme.currency', code);
  };

  const handleSelectDefaultLanguage = (langCode) => {
    handleChange('defaultLanguage', langCode);
  };

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-4">
      <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-1 flex items-center gap-2">
        <span>🌍</span>
        <span>{t('settings.identity.currencyLanguage.title')}</span>
      </h3>
      <p className="text-[10px] text-cordel-master-dark/75 font-semibold mb-3">
        {t('settings.identity.currencyLanguage.subtitle')}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Sélecteur de Devise de l'association */}
        <div className="flex flex-col gap-1.5 p-3 rounded border border-encre-noire/20 bg-cordel-bg-light/60">
          <label
            htmlFor="association-currency"
            className="text-[9.5px] uppercase font-extrabold tracking-wider text-cordel-master-dark"
          >
            💱 {t('settings.identity.currencyLanguage.currencyLabel')}
          </label>
          <select
            id="association-currency"
            name="currency"
            value={activeCurrency}
            onChange={(e) => handleSelectCurrency(e.target.value)}
            disabled={saving}
            className="theme-input text-xs font-bold py-1.5 bg-white w-full cursor-pointer"
          >
            {CURRENCY_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.code} ({opt.symbol}) — {t(opt.labelKey)}
              </option>
            ))}
          </select>
          <span className="text-[9px] text-cordel-master-dark/70 font-medium">
            {t('settings.identity.currencyLanguage.currencyHelp')}
          </span>
        </div>

        {/* Sélecteur de Langue par défaut de l'association */}
        <div className="flex flex-col gap-1.5 p-3 rounded border border-encre-noire/20 bg-cordel-bg-light/60">
          <label
            htmlFor="association-default-language"
            className="text-[9.5px] uppercase font-extrabold tracking-wider text-cordel-master-dark"
          >
            🗣️ {t('settings.identity.currencyLanguage.defaultLanguageLabel')}
          </label>
          <select
            id="association-default-language"
            name="defaultLanguage"
            value={activeDefaultLanguage}
            onChange={(e) => handleSelectDefaultLanguage(e.target.value)}
            disabled={saving}
            className="theme-input text-xs font-bold py-1.5 bg-white w-full cursor-pointer"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.badge} — {t(opt.labelKey)}
              </option>
            ))}
          </select>
          <span className="text-[9px] text-cordel-master-dark/70 font-medium">
            {t('settings.identity.currencyLanguage.defaultLanguageHelp')}
          </span>
        </div>
      </div>
    </CordelCard>
  );
}
