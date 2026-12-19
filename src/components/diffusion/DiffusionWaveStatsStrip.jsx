import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Bandeau de 4 compteurs d'éligibilité pour la préparation de vagues Diffusion
 * (éligibles, sans e-mail, déjà programmés, bloqués `ne_pas_relancer`).
 */
export default function DiffusionWaveStatsStrip({ waveData }) {
  const { t } = useTranslation();
  const stats = [
    { value: waveData.eligibleContacts.length, key: 'waveModalStatEligible', cls: 'border-emerald-300 bg-emerald-50 text-[var(--color-cordel-vert)]' },
    { value: waveData.excludedNoEmail, key: 'waveModalStatNoEmail', cls: 'border-amber-300 bg-amber-50 text-[var(--color-cordel-ocre)]' },
    { value: waveData.excludedBooked, key: 'waveModalStatBooked', cls: 'border-stone-300 bg-stone-100 text-stone-700' },
    { value: waveData.excludedBlocked, key: 'waveModalStatBlocked', cls: 'border-red-200 bg-red-50 text-[var(--color-cordel-rouge)]' }
  ];

  return (
    <div className="grid grid-cols-4 gap-2 text-center">
      {stats.map((s) => (
        <div key={s.key} className={`p-2 rounded border ${s.cls}`}>
          <div className="text-base font-black">{s.value}</div>
          <div className="text-[9px] font-bold uppercase text-stone-700">{t(`diffusion.crm.${s.key}`)}</div>
        </div>
      ))}
    </div>
  );
}
