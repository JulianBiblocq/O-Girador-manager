/**
 * Utilitaires purs pour la mise à jour et le formatage des comptes bancaires.
 * Extrait de `BankAccountsTracker.jsx` (protocole anti-monolithe).
 */

import { formatCurrencyAmount, resolveCurrencyCode, getCurrencySymbol } from './treasuryMathUtils.js';

export { formatCurrencyAmount, resolveCurrencyCode, getCurrencySymbol };

export const DEFAULT_BANK_ACCOUNTS = [
  { id: 'acc_courant', name: 'Compte Courant', balance: 0, threshold: 0, updatedAt: null },
  { id: 'acc_livreta', name: 'Livret A', balance: 0, threshold: 0, updatedAt: null },
  { id: 'acc_caisse', name: 'Caisse Espèces', balance: 0, threshold: 0, updatedAt: null }
];

/**
 * Prépare la liste normalisée des comptes en ne mettant à jour `updatedAt`
 * que lorsque le nom, le solde ou le seuil d'un compte a réellement changé.
 */
export function buildUpdatedBankAccounts(accounts, originalAccounts = DEFAULT_BANK_ACCOUNTS) {
  return accounts.map((acc) => {
    const original = originalAccounts.find((o) => o.id === acc.id);
    const nameVal = acc.name.trim();
    const balanceVal = parseFloat(acc.balance) || 0;
    const thresholdVal = parseFloat(acc.threshold) || 0;

    const changed =
      !original ||
      original.name !== nameVal ||
      (parseFloat(original.balance) || 0) !== balanceVal ||
      (parseFloat(original.threshold) || 0) !== thresholdVal;

    return {
      ...acc,
      name: nameVal,
      balance: balanceVal,
      threshold: thresholdVal,
      updatedAt: changed ? new Date().toISOString() : (original?.updatedAt || null)
    };
  });
}

/**
 * Formate la date ISO de dernière mise à jour d'un compte bancaire selon la locale courante.
 */
export function formatBankAccountDate(isoString, t, locale = 'fr') {
  if (!isoString) return t('treasury.neverUpdated');
  try {
    const intlLocale = String(locale || 'fr').toLowerCase().startsWith('pt') ? 'pt-BR' : 'fr-FR';
    return new Date(isoString).toLocaleDateString(intlLocale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return t('treasury.invalidDateFormat') || '-';
  }
}
