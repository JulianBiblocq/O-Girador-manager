import React, { useState, useEffect } from 'react';
import CordelCard from '../CordelCard';
import { useTranslation } from '../LanguageContext';
import BankAccountsTracker from './BankAccountsTracker';
import TreasuryBankDetailsAccordion from './TreasuryBankDetailsAccordion';
import TreasuryBalanceSummaryCards from './TreasuryBalanceSummaryCards';
import TreasuryBreakdownCard from './TreasuryBreakdownCard';
import { getFiscalYearDateRange, DEFAULT_FISCAL_START_MONTH } from '../../utils/seasonUtils';
import { normalizeDashboardBalance, formatCurrencyAmount } from '../../utils/treasuryMathUtils';

/**
 * Tableau de bord principal de la Trésorerie (Synthèse Financière).
 * Optimisé sur Desktop avec une barre d'exercice comptable horizontale compacte
 * permettant d'afficher les 3 compteurs, le bilan détaillé et l'accès aux exports.
 */
export default function TreasuryDashboard({
  calculateGlobalBalance,
  associationSettings,
  handleSaveAssociationSettings,
  groupId: _groupId,
  onSelectTab,
  readOnly = false,
  canAccessReports = true
}) {
  const { t, locale } = useTranslation();
  const fmtMoney = (val, signed = false) =>
    formatCurrencyAmount(val, { currency: associationSettings, locale, signed });

  const exerciceDebutMois = associationSettings?.exerciceDebutMois !== undefined && associationSettings?.exerciceDebutMois !== null
    ? Number(associationSettings.exerciceDebutMois)
    : DEFAULT_FISCAL_START_MONTH;

  const initialFiscalRange = getFiscalYearDateRange(new Date(), exerciceDebutMois, 0);
  const [startDate, setStartDate] = useState(initialFiscalRange.startDate);
  const [endDate, setEndDate] = useState(initialFiscalRange.endDate);
  const [userHasCustomizedDates, setUserHasCustomizedDates] = useState(false);

  useEffect(() => {
    if (!userHasCustomizedDates && associationSettings?.exerciceDebutMois !== undefined && associationSettings?.exerciceDebutMois !== null) {
      const range = getFiscalYearDateRange(new Date(), Number(associationSettings.exerciceDebutMois), 0);
      setStartDate(range.startDate);
      setEndDate(range.endDate);
    }
  }, [associationSettings?.exerciceDebutMois, userHasCustomizedDates]);

  const rawBalance = typeof calculateGlobalBalance === 'function' ? calculateGlobalBalance(startDate, endDate) : null;
  const { totalRecettes, totalDepenses, solde, engagementsAVenir, categoriesBreakdown } = normalizeDashboardBalance(rawBalance);

  return (
    <div className="flex flex-col gap-3.5 w-full max-w-none" data-tour="tour-treasury-dashboard">
      <div className="w-full text-xs text-[var(--theme-text)] opacity-85 border border-dashed border-cordel-master-dark/30 px-3.5 py-2.5 rounded-[6px_4px_8px_5px] bg-[var(--cordel-card-bg)] leading-snug flex flex-wrap items-center justify-between gap-2">
        <span>🪙 <strong>{t('treasury.dashboardTitle')}</strong> : {t('treasury.dashboardBannerDesc')}</span>
        {readOnly && (
          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border border-[var(--color-cordel-ocre)]/40 bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)]">
            🔒 {t('treasury.caReadOnlyBadge')}
          </span>
        )}
      </div>

      {/* Barre d'exercice comptable */}
      <CordelCard variant="default" useExtremeBorder={true} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 w-full">
        <h3 className="text-xs font-extrabold tracking-wider text-cordel-wood uppercase shrink-0 flex items-center gap-1.5">
          <span>📅</span>
          <span>{t('treasury.fiscalYear')}</span>
        </h3>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-left">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark whitespace-nowrap">
              {t('secretariatReports.startDate') || t('treasury.dateStart')}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setUserHasCustomizedDates(true);
              }}
              className="theme-input py-1 px-2.5 font-bold text-xs w-full sm:w-auto"
            />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-left">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark whitespace-nowrap">
              {t('secretariatReports.endDate') || t('treasury.dateEnd')}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setUserHasCustomizedDates(true);
              }}
              className="theme-input py-1 px-2.5 font-bold text-xs w-full sm:w-auto"
            />
          </div>
        </div>
      </CordelCard>

      <TreasuryBalanceSummaryCards
        totalRecettes={totalRecettes}
        totalDepenses={totalDepenses}
        solde={solde}
        formatMoney={fmtMoney}
        t={t}
      />

      <TreasuryBreakdownCard
        totalRecettes={totalRecettes}
        totalDepenses={totalDepenses}
        solde={solde}
        categoriesBreakdown={categoriesBreakdown}
        formatMoney={fmtMoney}
        t={t}
      />

      {/* Accès rapide Rapports Financiers & Exports Comptables (uniquement si autorisé sur reports-exports) */}
      {!readOnly && canAccessReports && onSelectTab && (
        <CordelCard variant="jaune" useExtremeBorder={true} className="px-4 py-3 flex flex-col md:flex-row justify-between items-center gap-3 select-none w-full">
          <div className="flex items-center gap-2">
            <span className="text-xl">📊</span>
            <div className="text-left">
              <h4 className="text-xs font-black text-encre-noire uppercase tracking-wide">
                {t('treasury.reportsExportsTitle')}
              </h4>
              <p className="text-[10px] font-semibold text-cordel-master-dark/75">
                {t('treasury.reportsExportsSubtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('reports-exports')}
            className="text-xs font-extrabold uppercase px-3 py-1.5 rounded-[4px_6px_3px_5px] bg-[var(--theme-primary)] text-white border border-[var(--theme-border)] shadow-[1.5px_1.5px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer shrink-0"
          >
            {t('treasury.btnExportCsv')} ➔
          </button>
        </CordelCard>
      )}

      <TreasuryBankDetailsAccordion
        associationSettings={associationSettings}
        handleSaveAssociationSettings={readOnly ? undefined : handleSaveAssociationSettings}
        readOnly={readOnly}
      />

      <BankAccountsTracker
        associationSettings={associationSettings}
        handleSaveAssociationSettings={readOnly ? undefined : handleSaveAssociationSettings}
        bilanOperationnel={solde}
        engagementsAVenir={engagementsAVenir}
        readOnly={readOnly}
      />
    </div>
  );
}
