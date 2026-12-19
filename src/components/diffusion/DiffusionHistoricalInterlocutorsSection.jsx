import React from 'react';
import { useTranslation } from '../LanguageContext';
import {
  MAX_HISTORICAL_INTERLOCUTORS,
  promoteHistoricalInterlocutor
} from '../../utils/diffusionHistoryUtils';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Section dépliable listant les interlocuteurs historiques croisés sur une structure,
 * avec ajout, suppression et promotion en contact principal sans perte de coordonnées.
 */
export default function DiffusionHistoricalInterlocutorsSection({ form, setForm }) {
  const { t } = useTranslation();
  const list = Array.isArray(form.interlocuteurs_historiques) ? form.interlocuteurs_historiques : [];

  const handleAdd = () => {
    if (list.length >= MAX_HISTORICAL_INTERLOCUTORS) return;
    const entry = {
      id: `intl_${Date.now()}_${list.length}`,
      nom: '',
      role: '',
      email: '',
      telephone: '',
      annee: String(new Date().getFullYear()),
      notes: ''
    };
    setForm((prev) => ({
      ...prev,
      interlocuteurs_historiques: [...(prev.interlocuteurs_historiques || []), entry]
    }));
  };

  const handleChange = (id, key, value) => {
    setForm((prev) => ({
      ...prev,
      interlocuteurs_historiques: (prev.interlocuteurs_historiques || []).map((item) => (
        item.id === id ? { ...item, [key]: value } : item
      ))
    }));
  };

  const handleRemove = (id) => {
    setForm((prev) => ({
      ...prev,
      interlocuteurs_historiques: (prev.interlocuteurs_historiques || []).filter((item) => item.id !== id)
    }));
  };

  const handlePromote = (id) => {
    setForm((prev) => promoteHistoricalInterlocutor(prev, id));
  };

  return (
    <details className="rounded-lg border border-stone-200 bg-cordel-card-bg p-3" open={list.length > 0}>
      <summary className="cursor-pointer text-[11px] font-extrabold uppercase text-[var(--encre-noire)] select-none">
        👥 {t('diffusion.crm.historicalInterlocutorsTitle', { count: list.length })}
      </summary>
      <div className="flex flex-col gap-2.5 pt-3">
        {list.length === 0 && (
          <p className="text-[11px] italic text-stone-500">{t('diffusion.crm.historicalInterlocutorsEmpty')}</p>
        )}
        {list.map((item) => (
          <div key={item.id} className="p-2.5 rounded border border-stone-200 bg-stone-50 flex flex-col gap-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="flex flex-col gap-0.5">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldContact')}</label>
                <input type="text" value={item.nom || ''} onChange={(e) => handleChange(item.id, 'nom', e.target.value)} className={DIFFUSION_INPUT_CLASS} />
              </div>
              <div className="flex flex-col gap-0.5">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldRole')}</label>
                <input type="text" value={item.role || ''} onChange={(e) => handleChange(item.id, 'role', e.target.value)} className={DIFFUSION_INPUT_CLASS} />
              </div>
              <div className="flex flex-col gap-0.5">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldYear')}</label>
                <input type="text" maxLength={4} value={item.annee || ''} onChange={(e) => handleChange(item.id, 'annee', e.target.value)} placeholder="2024" className={DIFFUSION_INPUT_CLASS} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex flex-col gap-0.5">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldEmail')}</label>
                <input type="email" value={item.email || ''} onChange={(e) => handleChange(item.id, 'email', e.target.value)} className={DIFFUSION_INPUT_CLASS} />
              </div>
              <div className="flex flex-col gap-0.5">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.fieldPhone')}</label>
                <input type="tel" value={item.telephone || ''} onChange={(e) => handleChange(item.id, 'telephone', e.target.value)} className={DIFFUSION_INPUT_CLASS} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => handlePromote(item.id)}
                className="px-2 py-1 text-[10px] font-extrabold uppercase rounded border border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)] cursor-pointer hover:brightness-95"
              >
                ↺ {t('diffusion.crm.btnPromoteInterlocutor')}
              </button>
              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                className="px-2 py-1 text-[10px] font-bold uppercase rounded border border-red-200 bg-red-50 text-[var(--color-cordel-rouge)] cursor-pointer"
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
          disabled={list.length >= MAX_HISTORICAL_INTERLOCUTORS}
          className="self-start px-2.5 py-1 text-[10px] font-extrabold uppercase rounded border border-stone-300 bg-stone-100 text-[var(--encre-noire)] cursor-pointer disabled:opacity-50"
        >
          + {t('diffusion.crm.btnAddHistoricalInterlocutor')}
        </button>
      </div>
    </details>
  );
}
