import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Bloc des totaux (net à payer, acompte optionnel et solde) partagé par les générateurs de Devis et de Facture.
 * Les montants sont formatés par `formatMoney` selon la devise de l'association (EUR / BRL).
 */
export default function BillingTotalsBox({ totals, acomptePct, onAcomptePctChange, formatMoney, totalLabel }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-end gap-1 p-3 bg-cordel-card-bg border border-cordel-master-dark/20 rounded">
      <label className={`${DIFFUSION_LABEL_CLASS} flex items-center gap-1.5`}>
        <span>{t('diffusion.billing.acomptePct')}</span>
        <input
          type="number"
          min="0"
          max="100"
          value={acomptePct}
          onChange={(e) => onAcomptePctChange(e.target.value)}
          className="w-14 px-1.5 py-0.5 text-right font-mono border border-stone-300 rounded bg-[var(--theme-input-bg)] text-[var(--encre-noire)]"
        />
      </label>
      <span className="text-[9px] font-extrabold uppercase text-stone-500">{totalLabel}</span>
      <span className="text-xl font-black text-[var(--color-cordel-vert)] font-mono">
        {formatMoney(totals.totalTTC)}
      </span>
      {totals.acompteMontant > 0 && (
        <span className="text-[10px] font-mono font-bold text-[var(--color-cordel-ocre)]">
          {t('diffusion.billing.acompteAndSolde', {
            acompte: formatMoney(totals.acompteMontant),
            solde: formatMoney(totals.soldeMontant)
          })}
        </span>
      )}
    </div>
  );
}
