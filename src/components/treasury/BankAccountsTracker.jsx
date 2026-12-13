import React, { useState, useEffect } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import {
  DEFAULT_BANK_ACCOUNTS as defaultAccounts,
  buildUpdatedBankAccounts,
  formatBankAccountDate,
  formatCurrencyAmount,
  getCurrencySymbol
} from '../../utils/bankAccountsHelper';
import { toCents, fromCents } from '../../utils/treasuryLedgerEngine';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import TreasuryFeedbackBanner from './TreasuryFeedbackBanner';

export default function BankAccountsTracker({
  associationSettings,
  handleSaveAssociationSettings,
  bilanOperationnel = 0,
  engagementsAVenir = 0,
  readOnly = false
}) {
  const { t, locale } = useTranslation();
  const isReadOnly = Boolean(readOnly || !handleSaveAssociationSettings);
  const [isEditing, setIsEditing] = useState(false);
  const [accounts, setAccounts] = useState(defaultAccounts);
  const [saving, setSaving] = useState(false);
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(5000);

  const currencySymbol = getCurrencySymbol(associationSettings);
  const fmtMoney = (val, signed = false) =>
    formatCurrencyAmount(val, { currency: associationSettings, locale, signed });

  // Synchronisation avec les comptes bancaires Firestore
  useEffect(() => {
    if (!isEditing) {
      setAccounts(Array.isArray(associationSettings?.bankAccounts) ? associationSettings.bankAccounts : defaultAccounts);
    }
  }, [associationSettings, isEditing]);

  // Séparation stricte Cash (Solde bancaire pointé) vs P&L (Solde comptable de l'exercice)
  const totalBankBalance = fromCents(accounts.reduce((sum, acc) => sum + toCents(acc.balance), 0));
  const futureImpact = fromCents(toCents(engagementsAVenir));
  const projectedBalance = fromCents(toCents(totalBankBalance) + toCents(futureImpact));

  const handleFieldChange = (id, field, value) => {
    const isNumeric = field === 'balance' || field === 'threshold';
    const parsedValue = isNumeric ? (value === '' ? '' : parseFloat(value) || 0) : value;
    setAccounts((prev) => prev.map((acc) => (acc.id === id ? { ...acc, [field]: parsedValue } : acc)));
  };

  const handleAddAccount = () => {
    const newId = `acc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setAccounts((prev) => [...prev, { id: newId, name: '', balance: 0, threshold: 0, updatedAt: null }]);
  };

  const handleRemoveAccount = (id) => {
    setAccounts((prev) => prev.filter((acc) => acc.id !== id));
  };

  const handleCancel = () => {
    setIsEditing(false);
    clearFeedback();
    setAccounts(Array.isArray(associationSettings?.bankAccounts) ? associationSettings.bankAccounts : defaultAccounts);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isReadOnly) return;
    setSaving(true);
    clearFeedback();

    try {
      const hasEmptyName = accounts.some((acc) => !acc.name.trim());
      if (hasEmptyName) {
        showFeedback('error', t('treasury.bankAllNamesRequired'));
        return;
      }

      const originalAccounts = associationSettings?.bankAccounts || defaultAccounts;
      const updatedAccounts = buildUpdatedBankAccounts(accounts, originalAccounts);
      await handleSaveAssociationSettings({ bankAccounts: updatedAccounts });
      setIsEditing(false);
    } catch (err) {
      showFeedback('error', t('treasury.saveErrorPrefix', { error: err.message || err }));
    } finally {
      setSaving(false);
    }
  };

  const getAccountDisplayName = (acc) => {
    if (acc.name === 'Compte Courant' || acc.id === 'acc_courant') return t('treasury.accountChecking');
    if (acc.name === 'Livret A' || acc.id === 'acc_livreta') return t('treasury.accountSavings');
    if (acc.name === 'Caisse Espèces' || acc.id === 'acc_caisse') return t('treasury.accountCash');
    return acc.name || t('treasury.bankUnnamedAccount');
  };

  const formatDate = (isoString) => formatBankAccountDate(isoString, t, locale);

  return (
    <div className="flex flex-col gap-6 w-full mt-6 text-left">
      <div className="flex justify-between items-center pb-2 border-b border-dashed border-cordel-master-dark/20">
        <h3 className="text-xs font-black tracking-widest text-cordel-wood uppercase">
          🏦 {t('treasury.cashProjectionTitle')}
        </h3>
        {!isEditing && !isReadOnly && (
          <CordelButton variant="ocre" onClick={() => setIsEditing(true)} className="text-[10px] py-1 px-3">
            ✏️ {t('treasury.btnEditBalances')}
          </CordelButton>
        )}
      </div>

      <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />

      {/* Cartes de projection Cash vs Exercice */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="border border-encre-noire/25 p-3.5 bg-cordel-master-bg dark:bg-cordel-master-dark/10 rounded-[5px_3px_6px_4px] text-center shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]">
          <div className="text-[10px] uppercase font-black text-cordel-wood opacity-80 tracking-wider">
            {t('treasury.currentBankBalance')}
          </div>
          <div className="text-xl font-black text-cordel-wood mt-1">
            {fmtMoney(totalBankBalance)}
          </div>
        </div>

        <div className={`border p-3.5 rounded-[4px_6px_3px_5px] text-center shadow-[1px_1px_0px_0px_var(--cordel-shadow-color)] ${bilanOperationnel >= 0 ? 'bg-[var(--finance-positive-bg)] border-[var(--finance-positive-border)]/40' : 'bg-[var(--finance-negative-bg)] border-[var(--finance-negative-border)]/40'}`}>
          <div className="text-[10px] uppercase font-black text-encre-noire/80 dark:text-cordel-bg-light/80 tracking-wider">
            {t('treasury.operationalBalancePeriod')}
          </div>
          <div className={`text-xl font-black mt-1 ${bilanOperationnel >= 0 ? 'text-[var(--finance-positive-text)]' : 'text-[var(--finance-negative-text)]'}`}>
            {fmtMoney(bilanOperationnel, true)}
          </div>
        </div>

        <div className={`border-2 border-[var(--theme-border)] p-3.5 rounded-[6px_4px_5px_3px] text-center shadow-[2px_2px_0px_0px_var(--theme-border)] ${projectedBalance >= 0 ? 'bg-[var(--finance-positive-badge-bg)]' : 'bg-[var(--finance-negative-badge-bg)]'}`}>
          <div className="text-[10px] uppercase font-black text-[var(--theme-text)] tracking-wider">
            {t('treasury.projectedTreasury')} ({t('treasury.upcomingCommitmentsSuffix', { amount: fmtMoney(futureImpact, true) })})
          </div>
          <div className={`text-xl font-black mt-1 ${projectedBalance >= 0 ? 'text-[var(--finance-positive-text)]' : 'text-[var(--finance-negative-text)]'}`}>
            {fmtMoney(projectedBalance, true)}
          </div>
        </div>
      </div>

      {isEditing ? (
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <CordelCard variant="jaune" useExtremeBorder={false} className="p-4 text-left">
            <h4 className="text-[10px] uppercase font-black text-cordel-wood mb-3 tracking-wider">
              {t('treasury.bankFormTitle')}
            </h4>
            <div className="flex flex-col gap-3.5">
              {accounts.map((acc) => (
                <div key={acc.id} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pb-3.5 border-b border-dashed border-encre-noire/10 last:border-0 last:pb-0">
                  <div className="flex-1 flex flex-col gap-1 text-left">
                    <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                      {t('treasury.bankAccountNameLabel')}
                    </label>
                    <input
                      type="text"
                      value={acc.name}
                      onChange={(e) => handleFieldChange(acc.id, 'name', e.target.value)}
                      placeholder={t('treasury.bankAccountNamePlaceholder')}
                      className="theme-input font-bold text-xs"
                      required
                    />
                  </div>

                  <div className="w-full sm:w-32 flex flex-col gap-1 text-left">
                    <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                      {t('treasury.bankCurrentBalanceLabel', { symbol: currencySymbol })}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={acc.balance === '' ? '' : acc.balance}
                      onChange={(e) => handleFieldChange(acc.id, 'balance', e.target.value)}
                      className="theme-input font-bold text-xs"
                    />
                  </div>

                  <div className="w-full sm:w-32 flex flex-col gap-1 text-left">
                    <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                      {t('treasury.bankCriticalThresholdLabel', { symbol: currencySymbol })}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={acc.threshold === '' ? '' : acc.threshold}
                      onChange={(e) => handleFieldChange(acc.id, 'threshold', e.target.value)}
                      className="theme-input font-bold text-xs"
                    />
                  </div>

                  <div className="flex items-end justify-end sm:self-end pt-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveAccount(acc.id)}
                      className="p-2 border border-red-700/30 rounded bg-red-50 dark:bg-red-950/10 text-red-700 dark:text-red-400 hover:bg-red-100 transition-colors cursor-pointer text-xs flex items-center justify-center h-8"
                      title={t('treasury.bankDeleteAccountTitle')}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-start">
              <button
                type="button"
                onClick={handleAddAccount}
                className="text-[10px] font-black uppercase tracking-widest bg-cordel-bg border border-dashed border-encre-noire px-3 py-1.5 rounded hover:bg-cordel-hover cursor-pointer"
              >
                {t('treasury.bankAddAccountBtn')}
              </button>
            </div>
          </CordelCard>

          <div className="flex gap-3 justify-end">
            <CordelButton type="button" variant="default" onClick={handleCancel} disabled={saving} className="text-xs">
              {t('common.cancel')}
            </CordelButton>
            <CordelButton type="submit" variant="vert" disabled={saving} className="text-xs">
              {saving ? t('treasury.btnSavingEllipsis') : t('common.save')}
            </CordelButton>
          </div>
        </form>
      ) : (
        <CordelCard className="p-0 overflow-hidden">
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-cordel-master-dark text-cordel-bg-light uppercase tracking-wider text-[9px] font-black border-b border-encre-noire">
                  <th className="py-2 px-1.5 md:py-2.5 md:px-3">{t('treasury.thAccountName')}</th>
                  <th className="py-2 px-1.5 md:py-2.5 md:px-3 text-right">{t('treasury.thCurrentBalance')}</th>
                  <th className="py-2 px-1.5 md:py-2.5 md:px-3 text-center">{t('treasury.thAlertThreshold')}</th>
                  <th className="py-2 px-1.5 md:py-2.5 md:px-3 text-right">{t('treasury.thLastUpdate')}</th>
                </tr>
              </thead>
              <tbody>
                {accounts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center italic opacity-60">
                      {t('treasury.bankNoAccountsConfigured')}
                    </td>
                  </tr>
                ) : (
                  accounts.map((acc) => {
                    const balanceVal = parseFloat(acc.balance) || 0;
                    const thresholdVal = parseFloat(acc.threshold) || 0;
                    const isBelowThreshold = thresholdVal !== 0 && balanceVal < thresholdVal;

                    return (
                      <tr key={acc.id} className="border-b border-dashed border-encre-noire/15 hover:bg-cordel-hover/30 transition-colors">
                        <td className="py-2 px-1.5 md:py-2.5 md:px-3 font-bold text-encre-noire dark:text-cordel-bg-light">
                          {getAccountDisplayName(acc)}
                        </td>
                        <td className={`py-2 px-1.5 md:py-2.5 md:px-3 text-right font-black ${isBelowThreshold ? 'text-[var(--finance-negative-text)] animate-pulse font-extrabold' : 'text-encre-noire dark:text-cordel-bg-light'}`}>
                          {isBelowThreshold && <span className="mr-1.5" title={t('treasury.bankBelowThresholdTitle')}>⚠️</span>}
                          {fmtMoney(balanceVal)}
                        </td>
                        <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-center font-semibold text-encre-noire/60 dark:text-cordel-bg-light/60">
                          {thresholdVal !== 0 ? fmtMoney(thresholdVal) : '-'}
                        </td>
                        <td className="py-2 px-1.5 md:py-2.5 md:px-3 text-right text-encre-noire/60 dark:text-cordel-bg-light/60 font-mono text-[10px]">
                          {formatDate(acc.updatedAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CordelCard>
      )}
    </div>
  );
}
