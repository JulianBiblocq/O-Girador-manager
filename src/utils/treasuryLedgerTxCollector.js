/**
 * Collecteur des transactions enregistrées (`/transactions`) et index anti-doublon
 * pour le moteur comptable unifié de Trésorerie.
 */

import { toCents, normalizeTextKey, getEffectiveTxDateStr } from './treasuryMathUtils.js';

/**
 * Identifie si une écriture `/transactions` relève des Cotisations / Adhésions.
 *
 * @param {Object} tx Document transaction Firestore
 * @returns {boolean} true si écriture de cotisation
 */
export function isCotisationTransaction(tx) {
  if (!tx || tx.type !== 'recette') return false;
  const cat = normalizeTextKey(tx.categorie || '');
  if (cat === 'cotisations' || cat === 'cotisation' || cat === 'adhesions' || cat === 'adhesion') {
    return true;
  }
  const txId = String(tx.id || '');
  return Boolean((tx.source === 'helloasso' || txId.startsWith('ha_pay_')) && cat !== 'dons' && !txId.endsWith('_don'));
}

/**
 * Détermine la catégorie consolidée du Tableau de Bord pour une écriture `/transactions`.
 *
 * @param {Object} tx Document transaction
 * @returns {string} Clé de ventilation Dashboard
 */
export function resolveDashboardCategoryForTx(tx) {
  if (isCotisationTransaction(tx)) return 'Cotisations';
  if (tx.type === 'depense' && (tx.source === 'kilometric_reimbursement' || String(tx.id || '').startsWith('km_refund_'))) {
    return 'Frais Kilométriques';
  }
  if (tx.source === 'facturation_gig' || tx.source === 'facturation' || tx.gigId || tx.eventId) {
    return 'Événements';
  }
  return 'Opérations Diverses';
}

/**
 * Construit l'index global anti-doublon des événements et dossiers Diffusion déjà couverts
 * par une écriture de recette `/transactions`, indépendamment de la fenêtre de dates filtrée
 * (évite tout double comptage inter-saisons entre fin N-1 et encaissement N).
 *
 * @param {Array<Object>} transactions Toutes les transactions brutes du groupe
 * @returns {{ coveredEventIds: Set<string>, coveredGigIds: Set<string> }}
 */
export function buildCoveredEventTxIndex(transactions = []) {
  const coveredEventIds = new Set();
  const coveredGigIds = new Set();

  (transactions || []).forEach((tx) => {
    if (!tx || tx.type !== 'recette') return;
    if (toCents(tx.montant) <= 0) return;
    if (tx.eventId) coveredEventIds.add(tx.eventId);
    if (tx.gigId) coveredGigIds.add(tx.gigId);
  });

  return { coveredEventIds, coveredGigIds };
}

/**
 * Collecte les transactions `/transactions` sur la période et bâtit les index anti-doublon.
 *
 * @param {Object} params Transactions, filtre de période, callback pushEntry et traducteur
 * @returns {Object} Index des cotisations, événements et remboursements km déjà encaissés/décaissés
 */
export function collectTransactionLedgerEntries({
  transactions = [],
  allTransactions = null,
  inRange,
  pushEntry,
  t = null
}) {
  const globalCoverage = buildCoveredEventTxIndex(Array.isArray(allTransactions) ? allTransactions : transactions);
  const index = {
    coveredMemberIds: new Set(),
    coveredEmails: new Set(),
    coveredOrderIds: new Set(),
    coveredNames: new Set(),
    coveredEventIds: globalCoverage.coveredEventIds,
    coveredGigIds: globalCoverage.coveredGigIds,
    reimbursedKmKeys: new Set(),
    hasBulkCotisationCover: false
  };

  (transactions || []).forEach((tx) => {
    const dateStr = getEffectiveTxDateStr(tx);
    if (!inRange(dateStr)) return;

    const amountCents = toCents(tx.montant);
    if (amountCents <= 0) return;

    const txType = tx.type === 'recette' ? 'recette' : 'depense';
    const dashboardCategory = resolveDashboardCategoryForTx(tx);

    if (dashboardCategory === 'Cotisations') {
      if (tx.coversAllMembers === true) index.hasBulkCotisationCover = true;
      if (tx.userId) index.coveredMemberIds.add(tx.userId);
      if (tx.memberId) index.coveredMemberIds.add(tx.memberId);
      if (tx.payerEmail) index.coveredEmails.add(String(tx.payerEmail).trim().toLowerCase());
      if (tx.helloAssoOrderId) index.coveredOrderIds.add(String(tx.helloAssoOrderId));
      const labelKey = normalizeTextKey(tx.libelle || '');
      if (labelKey) index.coveredNames.add(labelKey);
    }

    if (txType === 'recette') {
      if (tx.eventId) index.coveredEventIds.add(tx.eventId);
      if (tx.gigId) index.coveredGigIds.add(tx.gigId);
    }
    if (tx.source === 'kilometric_reimbursement' && tx.eventId && tx.driverId) {
      index.reimbursedKmKeys.add(`${tx.eventId}__${tx.driverId}`);
    } else if (String(tx.id || '').startsWith('km_refund_')) {
      const suffix = String(tx.id).slice('km_refund_'.length);
      if (suffix) index.reimbursedKmKeys.add(suffix);
    }

    const ledgerCat = dashboardCategory === 'Cotisations'
      ? (t ? t('treasury.catCotisationsAdhesions') : 'Cotisations & Adhésions')
      : `${txType === 'recette' ? 'Recette' : 'Dépense'} - ${tx.categorie || 'Opérations Diverses'}`;

    pushEntry({
      id: `tx_${tx.id}`,
      date: dateStr,
      category: ledgerCat,
      dashboardCategory,
      label: tx.libelle || (txType === 'recette' ? 'Recette' : 'Dépense'),
      amountCents,
      type: txType,
      source: tx.source || 'transaction',
      settled: true
    });
  });

  return index;
}
