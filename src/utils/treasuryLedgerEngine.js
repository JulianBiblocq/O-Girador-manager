/**
 * Moteur comptable unifié de la Trésorerie (vérité unique en centimes entiers).
 * Partagé entre le Tableau de Bord (useTreasury), le Grand Livre (ReportsExports) et les Événements.
 */

import {
  parseAmountFloat,
  toCents,
  fromCents,
  resolveCurrencyCode,
  getCurrencySymbol,
  formatCurrencyAmount,
  normalizeTextKey,
  toIsoDateString,
  getEffectiveTxDateStr,
  isMemberExempted,
  isInvoiceBillable
} from './treasuryMathUtils.js';
import {
  calculateCarStatusUnified,
  collectEventKilometricDrivers,
  computeEventExpensesCents
} from './treasuryCarpoolUtils.js';
import {
  isCotisationTransaction,
  collectTransactionLedgerEntries
} from './treasuryLedgerTxCollector.js';
import { collectMemberCotisationEntries } from './treasuryLedgerMembersCollector.js';
import { collectEventLedgerEntries } from './treasuryLedgerEventsCollector.js';

export {
  parseAmountFloat,
  toCents,
  fromCents,
  resolveCurrencyCode,
  getCurrencySymbol,
  formatCurrencyAmount,
  normalizeTextKey,
  toIsoDateString,
  getEffectiveTxDateStr,
  isMemberExempted,
  isInvoiceBillable,
  calculateCarStatusUnified,
  collectEventKilometricDrivers,
  computeEventExpensesCents,
  isCotisationTransaction
};

/**
 * Compile la vérité comptable unifiée sur une période donnée en centimes entiers.
 * Élimine tout double comptage (/users vs /transactions), exclut les archivés et exonérés,
 * et distingue le solde comptable de l'exercice des engagements futurs non encore encaissés/décaissés.
 *
 * @param {Object} params Sources comptables et bornes temporelles
 * @returns {Object} Écritures, totaux en euros exacts, ventilation et engagements à venir
 */
export function compileTreasuryLedger({
  members = [],
  transactions = [],
  allTransactions = null,
  events = [],
  associationSettings = null,
  startDate = '',
  endDate = '',
  todayIso = new Date().toISOString().slice(0, 10),
  t = null
} = {}) {
  const normStart = toIsoDateString(startDate);
  const normEnd = toIsoDateString(endDate);
  const inRange = (dateStr) => Boolean(dateStr && (!normStart || dateStr >= normStart) && (!normEnd || dateStr <= normEnd));

  const entries = [];
  const pushEntry = ({ id, date, category, dashboardCategory, label, amountCents, type, source, settled = false }) => {
    if (amountCents <= 0) return;
    const amount = fromCents(amountCents);
    entries.push({
      id,
      date,
      category,
      dashboardCategory,
      label,
      amount,
      amountCents,
      type,
      debit: type === 'depense' ? amount : 0,
      credit: type === 'recette' ? amount : 0,
      source,
      settled
    });
  };

  // 1. Transactions enregistrées (/transactions) + index anti-doublon inter-périodes
  const txIndex = collectTransactionLedgerEntries({
    transactions,
    allTransactions: Array.isArray(allTransactions) ? allTransactions : transactions,
    inRange,
    pushEntry,
    t
  });

  // 2. Cotisations adhérents manuelles sans écriture dans /transactions
  collectMemberCotisationEntries({
    members,
    associationSettings,
    txIndex,
    normStart,
    todayIso,
    inRange,
    pushEntry,
    t
  });

  // 3. Événements et frais kilométriques non encore remboursés
  collectEventLedgerEntries({ events, associationSettings, txIndex, inRange, pushEntry });

  // 4. Agrégation exacte en centimes entiers
  entries.sort((a, b) => a.date.localeCompare(b.date));

  let totalRecettesCents = 0;
  let totalDepensesCents = 0;
  let futureNetCents = 0;
  const breakdownCents = {
    recette: { 'Cotisations': 0, 'Événements': 0, 'Opérations Diverses': 0 },
    depense: { 'Événements': 0, 'Frais Kilométriques': 0, 'Opérations Diverses': 0 }
  };

  entries.forEach((e) => {
    if (e.type === 'recette') {
      totalRecettesCents += e.amountCents;
      if (breakdownCents.recette[e.dashboardCategory] !== undefined) {
        breakdownCents.recette[e.dashboardCategory] += e.amountCents;
      }
      if (!e.settled && e.date > todayIso) futureNetCents += e.amountCents;
    } else {
      totalDepensesCents += e.amountCents;
      if (breakdownCents.depense[e.dashboardCategory] !== undefined) {
        breakdownCents.depense[e.dashboardCategory] += e.amountCents;
      }
      if (!e.settled && e.date > todayIso) futureNetCents -= e.amountCents;
    }
  });

  return {
    entries,
    totalRecettes: fromCents(totalRecettesCents),
    totalDepenses: fromCents(totalDepensesCents),
    solde: fromCents(totalRecettesCents - totalDepensesCents),
    engagementsAVenir: fromCents(futureNetCents),
    categoriesBreakdown: {
      recette: {
        'Cotisations': fromCents(breakdownCents.recette['Cotisations']),
        'Événements': fromCents(breakdownCents.recette['Événements']),
        'Opérations Diverses': fromCents(breakdownCents.recette['Opérations Diverses'])
      },
      depense: {
        'Événements': fromCents(breakdownCents.depense['Événements']),
        'Frais Kilométriques': fromCents(breakdownCents.depense['Frais Kilométriques']),
        'Opérations Diverses': fromCents(breakdownCents.depense['Opérations Diverses'])
      }
    }
  };
}
