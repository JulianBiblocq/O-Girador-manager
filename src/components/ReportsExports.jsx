import React, { useState, useEffect, useCallback } from 'react';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { XiloScroll } from './XiloIcons';
import { useTranslation } from './LanguageContext';
import { getFiscalYearDateRange, DEFAULT_FISCAL_START_MONTH } from '../utils/seasonUtils';
import { compileTreasuryLedger, toCents, fromCents, formatCurrencyAmount } from '../utils/treasuryLedgerEngine';
import { buildLedgerCsvContent } from '../utils/treasuryLedgerCsv';
import { useFeedbackBanner } from '../hooks/useFeedbackBanner';
import TreasuryFeedbackBanner from './treasury/TreasuryFeedbackBanner';

export default function ReportsExports({
  groupId,
  role: _role,
  isSystemAdmin: _isSystemAdmin,
  hasAccessTresorerie: _hasAccessTresorerie,
  profileData: _profileData,
  onBack,
  isEmbedded,
  associationSettings: propAssociationSettings
}) {
  const { t, locale } = useTranslation();
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(5000);

  const initialExerciceDebutMois = propAssociationSettings?.exerciceDebutMois !== undefined && propAssociationSettings?.exerciceDebutMois !== null
    ? Number(propAssociationSettings.exerciceDebutMois)
    : DEFAULT_FISCAL_START_MONTH;

  const initialFiscalRange = getFiscalYearDateRange(new Date(), initialExerciceDebutMois, 0);

  const [startDate, setStartDate] = useState(initialFiscalRange.startDate);
  const [endDate, setEndDate] = useState(initialFiscalRange.endDate);
  const [userHasCustomizedDates, setUserHasCustomizedDates] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [loadingLedger, setLoadingLedger] = useState(false);
  const [exportingAccounting, setExportingAccounting] = useState(false);
  const [associationSettings, setAssociationSettings] = useState(propAssociationSettings || null);
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [engagementsAVenir, setEngagementsAVenir] = useState(0);
  const [bankAccounts, setBankAccounts] = useState(propAssociationSettings?.bankAccounts || []);

  const fmtMoney = (val, signed = false) =>
    formatCurrencyAmount(val, { currency: associationSettings, locale, signed });

  useEffect(() => {
    if (propAssociationSettings) {
      setAssociationSettings(propAssociationSettings);
      if (Array.isArray(propAssociationSettings.bankAccounts)) {
        setBankAccounts(propAssociationSettings.bankAccounts);
      }
    }
  }, [propAssociationSettings]);

  // Charge les réglages associatifs si non fournis en prop (avec garde d'annulation au démontage)
  useEffect(() => {
    if (!groupId || propAssociationSettings) return undefined;
    let cancelled = false;
    const assocRef = doc(db, 'associations', groupId);
    getDoc(assocRef)
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data();
        setAssociationSettings(data);
        if (Array.isArray(data.bankAccounts)) {
          setBankAccounts(data.bankAccounts);
        }
      })
      .catch((err) => {
        if (!cancelled) console.error('ReportsExports - Error loading association settings:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [groupId, propAssociationSettings]);

  useEffect(() => {
    if (!userHasCustomizedDates && associationSettings?.exerciceDebutMois !== undefined && associationSettings?.exerciceDebutMois !== null) {
      const range = getFiscalYearDateRange(new Date(), Number(associationSettings.exerciceDebutMois), 0);
      setStartDate(range.startDate);
      setEndDate(range.endDate);
    }
  }, [associationSettings?.exerciceDebutMois, userHasCustomizedDates]);

  // Chargement et compilation du Grand Livre via le moteur comptable unifié (centimes entiers)
  const fetchLedgerData = useCallback(async () => {
    if (!groupId || !startDate || !endDate) return;
    setLoadingLedger(true);

    try {
      const [eventsSnap, usersSnap, transactionsSnap] = await Promise.all([
        getDocs(query(collection(db, 'events'), where('groupId', '==', groupId))),
        getDocs(query(collection(db, 'users'), where('groupId', '==', groupId))),
        getDocs(query(collection(db, 'transactions'), where('groupId', '==', groupId)))
      ]);

      const events = eventsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const transactions = transactionsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      const compiled = compileTreasuryLedger({
        members: users,
        transactions,
        events,
        associationSettings,
        startDate,
        endDate,
        t
      });

      setLedgerEntries(compiled.entries);
      setEngagementsAVenir(compiled.engagementsAVenir || 0);
    } catch (err) {
      console.error('ReportsExports - Error building ledger entries:', err);
    } finally {
      setLoadingLedger(false);
    }
  }, [groupId, startDate, endDate, associationSettings, t]);

  useEffect(() => {
    fetchLedgerData();
  }, [fetchLedgerData]);

  const filteredEntries = ledgerEntries.filter((entry) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      entry.date.includes(q) ||
      (entry.category && entry.category.toLowerCase().includes(q)) ||
      (entry.label && entry.label.toLowerCase().includes(q))
    );
  });

  const totalCredit = fromCents(filteredEntries.reduce((sum, entry) => sum + toCents(entry.credit), 0));
  const totalDebit = fromCents(filteredEntries.reduce((sum, entry) => sum + toCents(entry.debit), 0));
  const soldePeriode = fromCents(toCents(totalCredit) - toCents(totalDebit));

  const handleExportAccounting = async () => {
    if (filteredEntries.length === 0) {
      showFeedback('error', t('treasury.ledgerNoEntriesError'));
      return;
    }
    setExportingAccounting(true);
    clearFeedback();
    try {
      const csvContent = buildLedgerCsvContent({
        entries: filteredEntries,
        bankAccounts,
        soldePeriode,
        engagementsAVenir,
        associationSettings,
        locale,
        t
      });

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `Grand_Livre_Comptable_${startDate}_au_${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showFeedback('success', t('treasury.ledgerExportSuccess'));
    } catch (error) {
      console.error('ReportsExports - Error exporting accounting:', error);
      showFeedback('error', t('treasury.ledgerExportError'));
    } finally {
      setExportingAccounting(false);
    }
  };

  return (
    <div className={`flex flex-col text-left select-none w-full max-w-none ${isEmbedded ? 'gap-4' : 'gap-6'}`} data-tour="tour-treasury-exports">
      {!isEmbedded && (
        <div className="flex justify-between items-center pb-2 border-b-2 border-dashed border-cordel-master-dark/30">
          <button
            type="button"
            onClick={onBack}
            className="text-[10px] font-black uppercase tracking-widest bg-[var(--cordel-bg)] border border-[var(--theme-border)] px-3 py-1 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer flex items-center justify-center"
          >
            ⬅️ {t('common.back')}
          </button>

          <h2 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase flex items-center gap-2">
            <XiloScroll size={16} /> {t('treasury.ledgerReportsTitle')}
          </h2>
        </div>
      )}

      <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />

      <div className="text-xs text-[var(--theme-text)] opacity-85 border border-dashed border-cordel-master-dark/30 p-3.5 rounded-[6px_4px_8px_5px] bg-[var(--cordel-card-bg)] leading-relaxed">
        📊 {t('treasury.ledgerBannerDesc')}
      </div>

      {/* Filtres de période et export CSV */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-4 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-dashed border-cordel-master-dark/15 pb-2">
          <h3 className="text-xs font-extrabold tracking-wider text-cordel-wood uppercase">
            📅 {t('treasury.ledgerPeriodTitle')}
          </h3>
          <CordelButton
            variant="ocre"
            useExtremeBorder={true}
            onClick={handleExportAccounting}
            disabled={exportingAccounting || ledgerEntries.length === 0}
            className="text-xs px-3 py-1.5 font-black uppercase tracking-wider shrink-0"
          >
            {exportingAccounting ? t('common.loading') : `📥 ${t('treasury.btnExportCsvLedger')}`}
          </CordelButton>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('treasury.dateStart')}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setUserHasCustomizedDates(true);
              }}
              className="theme-input w-full font-bold text-xs"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('treasury.dateEnd')}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setUserHasCustomizedDates(true);
              }}
              className="theme-input w-full font-bold text-xs"
            />
          </div>
        </div>
      </CordelCard>

      {/* Badges KPI de la période */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="border border-[var(--finance-positive-border)] p-3 bg-[var(--finance-positive-bg)] rounded-[5px_3px_6px_4px] text-center shadow-xs">
          <div className="text-[9px] uppercase font-black text-[var(--finance-positive-text)] opacity-85 tracking-wider">{t('treasury.totalIncomePlus')}</div>
          <div className="text-xl font-black text-[var(--finance-positive-text)] mt-0.5">{fmtMoney(totalCredit)}</div>
        </div>
        <div className="border border-[var(--finance-negative-border)] p-3 bg-[var(--finance-negative-bg)] rounded-[4px_6px_3px_5px] text-center shadow-xs">
          <div className="text-[9px] uppercase font-black text-[var(--finance-negative-text)] opacity-85 tracking-wider">{t('treasury.totalExpensesMinus')}</div>
          <div className="text-xl font-black text-[var(--finance-negative-text)] mt-0.5">{fmtMoney(totalDebit)}</div>
        </div>
        <div className={`border-2 p-3 rounded-[6px_4px_5px_3px] text-center shadow-[2px_2px_0px_0px_var(--theme-border)] ${soldePeriode >= 0 ? 'bg-[var(--finance-positive-bg)] border-[var(--finance-positive-border)]' : 'bg-[var(--finance-negative-bg)] border-[var(--finance-negative-border)]'}`}>
          <div className="text-[9px] uppercase font-black text-[var(--theme-text)] tracking-wider">{t('treasury.periodBalance')}</div>
          <div className={`text-xl font-black mt-0.5 ${soldePeriode >= 0 ? 'text-[var(--finance-positive-text)]' : 'text-[var(--finance-negative-text)]'}`}>
            {fmtMoney(soldePeriode, true)}
          </div>
        </div>
      </div>

      {/* Tableau du Grand Livre */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-4 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-dashed border-cordel-master-dark/15 pb-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-extrabold tracking-wider text-cordel-wood uppercase">
              📜 {t('treasury.ledgerTableTitle')}
            </h3>
            <span className="text-[10px] font-black text-cordel-master-dark/60 bg-cordel-bg-light px-2 py-0.5 rounded border border-encre-noire/15">
              {filteredEntries.length > 1
                ? t('treasury.entriesCountPlural', { count: filteredEntries.length })
                : t('treasury.entriesCount', { count: filteredEntries.length })}
            </span>
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('treasury.filterLedgerPlaceholder')}
            className="theme-input text-xs font-semibold py-1 px-2.5 w-full sm:w-64 bg-cordel-bg-light"
          />
        </div>

        {loadingLedger ? (
          <div className="flex justify-center items-center py-10">
            <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">
              ⏳ {t('treasury.ledgerComputing')}
            </span>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-8 text-center bg-white/40 border border-dashed border-cordel-master-dark/20 rounded">
            <p className="text-xs opacity-70 font-bold">
              {searchQuery ? t('treasury.ledgerEmptySearch') : t('treasury.ledgerEmptyPeriod')}
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto border-2 border-[var(--theme-border)] rounded-md bg-[var(--cordel-card-bg)] shadow-xs max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[600px]">
              <thead className="bg-cordel-wood text-white sticky top-0 z-10 text-[10px] uppercase font-black tracking-wider select-none">
                <tr>
                  <th className="p-2 border-b border-[var(--theme-border)]">{t('treasury.thDate')}</th>
                  <th className="p-2 border-b border-[var(--theme-border)]">{t('treasury.thCategory')}</th>
                  <th className="p-2 border-b border-[var(--theme-border)]">{t('treasury.thLabelDetail')}</th>
                  <th className="p-2 border-b border-[var(--theme-border)] text-right text-red-200">{t('treasury.thDebit')}</th>
                  <th className="p-2 border-b border-[var(--theme-border)] text-right text-green-200">{t('treasury.thCredit')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-encre-noire/15 text-[11px] font-semibold">
                {filteredEntries.map((entry) => {
                  const isDebit = entry.debit > 0;
                  const isCredit = entry.credit > 0;
                  const displayCat = (() => {
                    if (entry.category === 'Cotisation (Adhésion)') return t('treasury.catCotisationAdhesion');
                    if (entry.category === 'Cotisation (Option)') return t('treasury.catCotisationOption');
                    const upper = String(entry.category || '').toUpperCase();
                    if (upper === 'COTISATION' || upper === 'COTISATIONS') return t('treasury.tagCotisations');
                    return entry.category;
                  })();
                  const displayLabel = typeof entry.label === 'string' && entry.label.includes('Paiement HelloAsso')
                    ? entry.label.replace('Paiement HelloAsso', t('treasury.helloassoPaymentLabel'))
                    : entry.label;

                  return (
                    <tr key={entry.id} className="hover:bg-amber-50/50 dark:hover:bg-amber-950/20 transition-colors">
                      <td className="p-2 whitespace-nowrap font-mono text-[10px] text-cordel-master-dark/70">{entry.date}</td>
                      <td className="p-2">
                        <span className={`text-[8.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                          isCredit
                            ? 'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border-[var(--finance-positive-border)]'
                            : 'bg-[var(--finance-negative-badge-bg)] text-[var(--finance-negative-text)] border-[var(--finance-negative-border)]'
                        }`}>
                          {displayCat}
                        </span>
                      </td>
                      <td className="p-2 font-bold text-encre-noire dark:text-cordel-bg-light">{displayLabel}</td>
                      <td className="p-2 text-right font-mono font-black text-[var(--finance-negative-text)]">
                        {isDebit ? fmtMoney(entry.debit) : '-'}
                      </td>
                      <td className="p-2 text-right font-mono font-black text-[var(--finance-positive-text)]">
                        {isCredit ? fmtMoney(entry.credit) : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-cordel-bg-light border-t-2 border-[var(--theme-border)] text-[11px] font-black sticky bottom-0 z-10">
                <tr>
                  <td colSpan={3} className="p-2 uppercase text-cordel-wood">{t('treasury.totalPeriod')}</td>
                  <td className="p-2 text-right font-mono text-[var(--finance-negative-text)]">{fmtMoney(totalDebit)}</td>
                  <td className="p-2 text-right font-mono text-[var(--finance-positive-text)]">{fmtMoney(totalCredit)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </CordelCard>
    </div>
  );
}
