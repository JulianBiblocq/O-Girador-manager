import { getCurrencySymbol, toCents, fromCents } from './treasuryMathUtils.js';
import { serializeCsvMatrix } from './treasuryCsvBuilders.js';

/**
 * Construit le contenu CSV bilingue du Grand Livre comptable avec synthèse Cash vs Exercice.
 *
 * @param {Object} params - Écritures filtrées, comptes bancaires, totaux et contexte i18n
 * @returns {string} Contenu CSV complet
 */
export function buildLedgerCsvContent({
  entries = [],
  bankAccounts = [],
  soldePeriode = 0,
  engagementsAVenir = 0,
  associationSettings,
  locale = 'fr',
  t
}) {
  const symbol = getCurrencySymbol(associationSettings);
  const intlLocale = locale === 'pt' ? 'pt-BR' : 'fr-FR';
  const headers = [
    t('treasury.thDate'),
    t('treasury.thCategory'),
    t('treasury.thLabelDetail'),
    t('treasury.thDebit'),
    t('treasury.thCredit')
  ];

  const rows = entries.map((entry) => [
    entry.date,
    entry.category,
    entry.label,
    entry.debit > 0 ? entry.debit.toFixed(2) : '',
    entry.credit > 0 ? entry.credit.toFixed(2) : ''
  ]);

  const totalBankBalance = fromCents(bankAccounts.reduce((sum, acc) => sum + toCents(acc.balance), 0));
  const projectedBalance = fromCents(toCents(totalBankBalance) + toCents(engagementsAVenir));

  const formatCsvDate = (isoString) => {
    if (!isoString) return '-';
    const date = new Date(isoString);
    return Number.isNaN(date.getTime())
      ? '-'
      : date.toLocaleDateString(intlLocale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const csvLines = [
    headers,
    ...rows,
    ['', '', '', '', ''],
    [t('treasury.ledgerCsvSectionSummary'), '', '', '', ''],
    [t('treasury.ledgerCsvIndicator'), t('treasury.ledgerCsvAmount', { symbol }), '', '', ''],
    [t('treasury.ledgerCsvBankCash'), totalBankBalance.toFixed(2), '', '', ''],
    [t('treasury.ledgerCsvPeriodBalance'), fromCents(toCents(soldePeriode)).toFixed(2), '', '', ''],
    [t('treasury.ledgerCsvUpcoming'), fromCents(toCents(engagementsAVenir)).toFixed(2), '', '', ''],
    [t('treasury.ledgerCsvProjected'), projectedBalance.toFixed(2), '', '', ''],
    ['', '', '', '', ''],
    [t('treasury.ledgerCsvBankDetails'), '', '', '', ''],
    [
      t('treasury.thAccountName'),
      t('treasury.bankCurrentBalanceLabel', { symbol }),
      t('treasury.ledgerCsvThreshold', { symbol }),
      t('treasury.thLastUpdate'),
      ''
    ],
    ...bankAccounts.map((acc) => [
      acc.name || t('treasury.bankUnnamedAccount'),
      fromCents(toCents(acc.balance)).toFixed(2),
      fromCents(toCents(acc.threshold)).toFixed(2),
      formatCsvDate(acc.updatedAt),
      ''
    ])
  ];

  return serializeCsvMatrix(csvLines);
}
