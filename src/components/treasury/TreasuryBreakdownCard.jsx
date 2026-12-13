import React from 'react';
import CordelCard from '../CordelCard';
import Tooltip from '../Tooltip';

/**
 * Carte du bilan financier détaillé par postes (Recettes vs Dépenses + Solde Net Global).
 */
export default function TreasuryBreakdownCard({
  totalRecettes,
  totalDepenses,
  solde,
  categoriesBreakdown,
  formatMoney,
  t
}) {
  const columns = [
    {
      key: 'recette',
      icon: '🟢',
      title: t('treasury.categoryIncome'),
      total: totalRecettes,
      color: 'text-[var(--finance-positive-text)]',
      border: 'border-[var(--finance-positive-border)]/35',
      rowBg: 'bg-[var(--finance-positive-bg)]/55',
      rows: [
        { label: t('treasury.catCotisationsAdhesions'), val: categoriesBreakdown.recette['Cotisations'] },
        { label: t('treasury.catRecettesEvents'), val: categoriesBreakdown.recette['Événements'] },
        { label: t('treasury.catOperationsDiverses'), val: categoriesBreakdown.recette['Opérations Diverses'] }
      ]
    },
    {
      key: 'depense',
      icon: '🔴',
      title: t('treasury.categoryExpense'),
      total: totalDepenses,
      color: 'text-[var(--finance-negative-text)]',
      border: 'border-[var(--finance-negative-border)]/35',
      rowBg: 'bg-[var(--finance-negative-bg)]/55',
      rows: [
        { label: t('treasury.catFraisEvents'), val: categoriesBreakdown.depense['Événements'] },
        { label: t('treasury.catDefraiementsKm'), val: categoriesBreakdown.depense['Frais Kilométriques'] },
        { label: t('treasury.catOperationsDiverses'), val: categoriesBreakdown.depense['Opérations Diverses'] }
      ]
    }
  ];

  return (
    <CordelCard variant="default" useExtremeBorder={false} className="p-4 w-full">
      <h3 className="text-xs font-black tracking-widest text-cordel-wood uppercase border-b border-dashed border-cordel-master-dark/15 pb-1.5 mb-3 text-left flex items-center gap-1.5">
        <span>📊 {t('treasury.detailedFinancialBalance')}</span>
        <Tooltip text={t('treasury.tooltipDetailedBalance')} />
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {columns.map((col) => (
          <div key={col.key} className="flex flex-col gap-2">
            <h4 className={`text-[11px] uppercase font-black ${col.color} border-b ${col.border} pb-1 text-left flex justify-between`}>
              <span>{col.icon} {col.title}</span>
              <span className="font-mono">{formatMoney(col.total)}</span>
            </h4>
            <div className="flex flex-col gap-1.5">
              {col.rows.map((row) => (
                <div key={row.label} className={`flex justify-between items-center text-xs px-2 py-1 rounded ${col.rowBg} border-b border-dashed ${col.border} text-left`}>
                  <span className="font-semibold text-encre-noire">{row.label}</span>
                  <span className={`font-black ${col.color}`}>{formatMoney(row.val)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-3 border-t-2 border-dashed border-cordel-master-dark/20 flex justify-between items-center text-sm font-black">
        <span className="uppercase tracking-wider text-cordel-wood">{t('treasury.currentBalance')}</span>
        <span className={`px-3 py-0.5 rounded border-2 shadow-[1.5px_1.5px_0px_0px_var(--theme-border)] ${solde >= 0 ? 'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border-[var(--finance-positive-border)]' : 'bg-[var(--finance-negative-badge-bg)] text-[var(--finance-negative-text)] border-[var(--finance-negative-border)]'}`}>
          {formatMoney(solde, true)}
        </span>
      </div>
    </CordelCard>
  );
}
