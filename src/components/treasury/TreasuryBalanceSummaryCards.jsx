import React from 'react';
import Tooltip from '../Tooltip';
import { formatCurrencyAmount } from '../../utils/treasuryMathUtils';

/**
 * Grille des 3 compteurs financiers principaux (Recettes, Dépenses, Marge nette).
 * Extrait de `TreasuryDashboard.jsx` (protocole anti-monolithe).
 */
export default function TreasuryBalanceSummaryCards({ totalRecettes, totalDepenses, solde, formatMoney = null, t }) {
  const fmt = (val, signed = false) => (formatMoney ? formatMoney(val, signed) : formatCurrencyAmount(val, { signed }));
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 w-full">
      <div className="border border-[var(--finance-positive-border)]/40 p-3 bg-[var(--finance-positive-bg)] rounded-[5px_3px_6px_4px] text-center shadow-[1px_1px_0px_0px_var(--cordel-shadow-color)]">
        <div className="text-[10px] uppercase font-black text-[var(--finance-positive-text)] opacity-90 tracking-wider flex items-center justify-center gap-1">
          <span>{t('treasury.totalIncome')} (+)</span>
          <Tooltip text={t('treasury.tooltipTotalIncome')} />
        </div>
        <div className="text-xl sm:text-2xl font-black text-[var(--finance-positive-text)] mt-0.5">{fmt(totalRecettes)}</div>
      </div>

      <div className="border border-[var(--finance-negative-border)]/40 p-3 bg-[var(--finance-negative-bg)] rounded-[4px_6px_3px_5px] text-center shadow-[1px_1px_0px_0px_var(--cordel-shadow-color)]">
        <div className="text-[10px] uppercase font-black text-[var(--finance-negative-text)] opacity-90 tracking-wider flex items-center justify-center gap-1">
          <span>{t('treasury.totalExpenses')} (-)</span>
          <Tooltip text={t('treasury.tooltipTotalExpenses')} />
        </div>
        <div className="text-xl sm:text-2xl font-black text-[var(--finance-negative-text)] mt-0.5">{fmt(totalDepenses)}</div>
      </div>

      <div className={`border-2 border-[var(--theme-border)] p-3 rounded-[6px_4px_5px_3px] text-center shadow-[2px_2px_0px_0px_var(--theme-border)] ${solde >= 0 ? 'bg-[var(--finance-positive-badge-bg)]' : 'bg-[var(--finance-negative-badge-bg)]'}`}>
        <div className="text-[10px] uppercase font-black text-[var(--theme-text)] tracking-wider flex items-center justify-center gap-1">
          <span>{t('treasury.netMargin')}</span>
          <Tooltip text={t('treasury.tooltipNetMargin')} />
        </div>
        <div className={`text-xl sm:text-2xl font-black mt-0.5 ${solde >= 0 ? 'text-[var(--finance-positive-text)]' : 'text-[var(--finance-negative-text)]'}`}>
          {fmt(solde, true)}
        </div>
      </div>
    </div>
  );
}
