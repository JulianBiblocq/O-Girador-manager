import React from 'react';
import { useTranslation } from '../LanguageContext';
import { RELATION_HISTORIES } from '../../utils/diffusionHistoryUtils';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';
import DiffusionHistoricalInterlocutorsSection from './DiffusionHistoricalInterlocutorsSection';
import DiffusionHistoricalPrestationsSection from './DiffusionHistoricalPrestationsSection';

/**
 * Bloc d'édition de l'historique relationnel CRM : qualification (`aucun`, `deja_echange`, `deja_joue`),
 * point d'attention « À vérifier », interlocuteurs croisés et prestations passées.
 */
export default function DiffusionContactHistoryFields({
  form,
  setForm,
  currency = 'EUR',
  currencySymbol = '€'
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3 pt-1">
      <div className={`${DIFFUSION_PANEL_CLASS} grid grid-cols-1 sm:grid-cols-2 gap-3`}>
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.relationHistoryLabel')}</label>
          <select
            value={form.historique_relation || 'aucun'}
            onChange={(e) => setForm((prev) => ({ ...prev, historique_relation: e.target.value }))}
            className={DIFFUSION_INPUT_CLASS}
          >
            {RELATION_HISTORIES.map((key) => (
              <option key={key} value={key}>{t(`diffusion.crm.relationHistoryOptions.${key}`)}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.historyYearsLabel')}</label>
          <input
            type="text"
            value={form.annees_historique || ''}
            onChange={(e) => setForm((prev) => ({ ...prev, annees_historique: e.target.value }))}
            placeholder={t('diffusion.crm.historyYearsPlaceholder')}
            className={DIFFUSION_INPUT_CLASS}
          />
        </div>
      </div>

      <div className={`p-3 rounded-lg border flex flex-col gap-2 ${form.a_verifier ? 'border-[var(--color-cordel-ocre)] bg-amber-50/70' : 'border-stone-200 bg-cordel-card-bg'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-bold text-[var(--encre-noire)] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.a_verifier)}
              onChange={(e) => setForm((prev) => ({ ...prev, a_verifier: e.target.checked }))}
            />
            <span>{t('diffusion.crm.fieldToVerify')}</span>
          </label>
          {form.a_verifier && (
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, a_verifier: false, motif_verification: '' }))}
              className="px-2 py-1 text-[10px] font-extrabold uppercase rounded border border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)] cursor-pointer"
            >
              ✓ {t('diffusion.crm.markVerifiedBtn')}
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldVerifyReason')}</label>
          <input
            type="text"
            value={form.motif_verification || ''}
            onChange={(e) => setForm((prev) => ({ ...prev, motif_verification: e.target.value }))}
            placeholder={t('diffusion.crm.fieldVerifyReasonPlaceholder')}
            className={DIFFUSION_INPUT_CLASS}
          />
        </div>
      </div>

      <DiffusionHistoricalInterlocutorsSection form={form} setForm={setForm} />
      <DiffusionHistoricalPrestationsSection
        form={form}
        setForm={setForm}
        currency={currency}
        currencySymbol={currencySymbol}
      />
    </div>
  );
}
