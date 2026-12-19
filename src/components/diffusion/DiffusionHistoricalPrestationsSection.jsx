import React from 'react';
import { useTranslation } from '../LanguageContext';
import {
  MAX_HISTORICAL_PRESTATIONS,
  computeLastTarif
} from '../../utils/diffusionHistoryUtils';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Section dépliable listant les prestations passées et leurs tarifs,
 * ainsi que l'affichage/édition du dernier tarif pratiqué.
 */
export default function DiffusionHistoricalPrestationsSection({
  form,
  setForm,
  currency = 'EUR',
  currencySymbol = '€'
}) {
  const { t } = useTranslation();
  const list = Array.isArray(form.prestations_historiques) ? form.prestations_historiques : [];
  const hasPricedEntry = list.some((p) => Number(p.montant) > 0);

  const updateList = (nextList) => {
    setForm((prev) => ({
      ...prev,
      prestations_historiques: nextList,
      dernier_tarif_pratique: computeLastTarif(nextList, prev.dernier_tarif_pratique)
    }));
  };

  const handleAdd = () => {
    if (list.length >= MAX_HISTORICAL_PRESTATIONS) return;
    const entry = {
      id: `prest_${Date.now()}_${list.length}`,
      annee: String(new Date().getFullYear()),
      evenement: '',
      montant: '',
      devise: currency,
      notes: ''
    };
    setForm((prev) => ({
      ...prev,
      prestations_historiques: [...(prev.prestations_historiques || []), entry]
    }));
  };

  const handleChange = (id, key, value) => {
    const nextList = list.map((item) => (item.id === id ? { ...item, [key]: value } : item));
    updateList(nextList);
  };

  const handleRemove = (id) => {
    updateList(list.filter((item) => item.id !== id));
  };

  return (
    <details className="rounded-lg border border-stone-200 bg-cordel-card-bg p-3" open={list.length > 0}>
      <summary className="cursor-pointer text-[11px] font-extrabold uppercase text-[var(--encre-noire)] select-none">
        💶 {t('diffusion.crm.historicalPrestationsTitle', { count: list.length })}
      </summary>
      <div className="flex flex-col gap-2.5 pt-3">
        <div className="flex flex-col gap-1 max-w-xs">
          <label className={DIFFUSION_LABEL_CLASS}>
            {t('diffusion.crm.fieldLastTarif', { symbol: currencySymbol })}
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.dernier_tarif_pratique ?? ''}
            onChange={(e) => setForm((prev) => ({ ...prev, dernier_tarif_pratique: e.target.value }))}
            placeholder={t('diffusion.crm.fieldAmountPlaceholder')}
            className={DIFFUSION_INPUT_CLASS}
          />
          {hasPricedEntry && (
            <span className="text-[10px] text-stone-500">{t('diffusion.crm.fieldLastTarifAutoHint')}</span>
          )}
        </div>

        {list.length === 0 && (
          <p className="text-[11px] italic text-stone-500">{t('diffusion.crm.historicalPrestationsEmpty')}</p>
        )}

        {list.map((item) => (
          <div key={item.id} className="p-2.5 rounded border border-stone-200 bg-stone-50 flex flex-col gap-2">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="flex flex-col gap-0.5">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldYear')}</label>
                <input type="text" maxLength={4} value={item.annee || ''} onChange={(e) => handleChange(item.id, 'annee', e.target.value)} placeholder="2025" className={DIFFUSION_INPUT_CLASS} />
              </div>
              <div className="flex flex-col gap-0.5 sm:col-span-2">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldEvent')}</label>
                <input type="text" value={item.evenement || ''} onChange={(e) => handleChange(item.id, 'evenement', e.target.value)} className={DIFFUSION_INPUT_CLASS} />
              </div>
              <div className="flex flex-col gap-0.5">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldAmount', { symbol: item.devise || currencySymbol })}</label>
                <input type="number" min="0" step="0.01" value={item.montant ?? ''} onChange={(e) => handleChange(item.id, 'montant', e.target.value)} placeholder={t('diffusion.crm.fieldAmountPlaceholder')} className={DIFFUSION_INPUT_CLASS} />
              </div>
            </div>
            <div className="flex items-end gap-2">
              <div className="flex flex-col gap-0.5 flex-1">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldNotes')}</label>
                <input type="text" value={item.notes || ''} onChange={(e) => handleChange(item.id, 'notes', e.target.value)} className={DIFFUSION_INPUT_CLASS} />
              </div>
              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                className="px-2 py-1.5 text-[10px] font-bold uppercase rounded border border-red-200 bg-red-50 text-[var(--color-cordel-rouge)] cursor-pointer"
                title={t('diffusion.crm.btnRemoveRow')}
              >
                🗑️
              </button>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={handleAdd}
          disabled={list.length >= MAX_HISTORICAL_PRESTATIONS}
          className="self-start px-2.5 py-1 text-[10px] font-extrabold uppercase rounded border border-stone-300 bg-stone-100 text-[var(--encre-noire)] cursor-pointer disabled:opacity-50"
        >
          + {t('diffusion.crm.btnAddHistoricalPrestation')}
        </button>
      </div>
    </details>
  );
}
