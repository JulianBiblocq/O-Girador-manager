/**
 * Utilitaires purs pour les dates de règlement, la saisie rétroactive de dossiers passés
 * et la neutralisation des notifications internes sur les archives.
 */

import { toIsoDateString } from './treasuryMathUtils.js';
import { normalizeGigStatus, isGigPaidStatus } from './diffusionUtils.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Retourne la date locale du jour au format `YYYY-MM-DD`. */
export function getTodayIsoDate(referenceDate = new Date()) {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Indique si une date est strictement antérieure à la date de référence (`YYYY-MM-DD`). */
export function isPastIsoDate(dateInput, todayIso = getTodayIsoDate()) {
  const iso = toIsoDateString(dateInput);
  return Boolean(iso && ISO_DATE_RE.test(iso) && iso < todayIso);
}

/** Détermine la date de règlement pré-remplie : `gigDate` si passée, sinon aujourd'hui. */
export function resolveDefaultPaymentDate(gigDate, todayIso = getTodayIsoDate()) {
  const iso = toIsoDateString(gigDate);
  if (iso && ISO_DATE_RE.test(iso) && iso < todayIso) {
    return iso;
  }
  return todayIso;
}

/**
 * Convertit une date de règlement `YYYY-MM-DD` en objet `Date` à midi local
 * afin d'éviter tout décalage de jour lors de la conversion en Timestamp Firestore.
 */
export function parsePaymentDateToLocalNoon(rawDate, fallbackDate = new Date()) {
  const clean = String(rawDate || '').trim();
  if (ISO_DATE_RE.test(clean)) {
    const [yearStr, monthStr, dayStr] = clean.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const day = parseInt(dayStr, 10);
    const parsed = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (!Number.isNaN(parsed.getTime())) {
      return { dateObj: parsed, dateIso: clean, hasExplicitDate: true };
    }
  }
  const safeFallback = fallbackDate instanceof Date && !Number.isNaN(fallbackDate.getTime())
    ? fallbackDate
    : new Date();
  return {
    dateObj: safeFallback,
    dateIso: getTodayIsoDate(safeFallback),
    hasExplicitDate: false
  };
}

/**
 * Indique si la création d'un dossier doit notifier l'équipe Diffusion :
 * silence complet sur les dates passées et les dossiers créés directement en `6_paye` ou `7_annule`.
 */
export function shouldNotifyOnGigCreate(gigData = {}, todayIso = getTodayIsoDate()) {
  if (isPastIsoDate(gigData?.date, todayIso)) return false;
  const normalized = normalizeGigStatus(gigData?.status);
  return normalized !== '6_paye' && normalized !== '7_annule';
}

/**
 * Construit le document de création `gigs_pipeline` à partir du formulaire,
 * en séparant proprement les archives hors Trésorerie des encaissements atomiques à créer.
 */
export function buildNewGigDocument(gigForm = {}, groupId = '', todayIso = getTodayIsoDate()) {
  const amount = parseFloat(gigForm.amount) || 0;
  const requestedStatus = gigForm.status || '1_demande';
  const isPaidRequested = isGigPaidStatus(requestedStatus);
  const paymentDate = resolveDefaultPaymentDate(gigForm.paidAt || gigForm.date, todayIso);
  const skipTreasuryTransaction = gigForm.skipTreasuryTransaction === true;
  const shouldSettleAfterCreate = isPaidRequested && !skipTreasuryTransaction && amount > 0;
  const contractNumber = String(gigForm.contractNumber || '').trim();
  const invoiceNumber = String(gigForm.invoiceNumber || '').trim();

  const newDoc = {
    groupId,
    eventName: gigForm.eventName?.trim() || 'Prestation sans nom',
    organizer: gigForm.organizer?.trim() || '',
    contactId: gigForm.contactId || null,
    contactEmail: gigForm.contactEmail?.trim() || '',
    contactPhone: gigForm.contactPhone?.trim() || '',
    date: gigForm.date || '',
    location: gigForm.location?.trim() || '',
    amount,
    heureArrivee: gigForm.heureArrivee || '',
    heureBalances: gigForm.heureBalances || '',
    heurePassage: gigForm.heurePassage || '',
    notes: gigForm.notes?.trim() || '',
    nextRelanceDate: gigForm.nextRelanceDate || '',
    status: shouldSettleAfterCreate ? '5_facture_emise' : requestedStatus,
    ...(contractNumber ? { contractNumber } : {}),
    ...(invoiceNumber ? { invoiceNumber } : {})
  };

  if (isPaidRequested && skipTreasuryTransaction) {
    newDoc.accountingMode = 'external_historical';
    newDoc.paidAt = paymentDate;
  } else if (isPaidRequested && amount <= 0) {
    newDoc.paidAt = paymentDate;
  }

  return { newDoc, skipTreasuryTransaction, paymentDate, shouldSettleAfterCreate, requestedStatus };
}

/**
 * Construit le patch nettoyé lors d'une mise à jour de dossier et indique
 * si une transaction d'encaissement atomique doit être créée.
 */
export function buildGigUpdatePlan(existing = {}, updates = {}, todayIso = getTodayIsoDate()) {
  const skipTreasury = updates?.skipTreasuryTransaction === true;
  const hasSkipFlag = Object.prototype.hasOwnProperty.call(updates || {}, 'skipTreasuryTransaction');
  const sanitized = {};
  Object.entries(updates || {}).forEach(([key, val]) => {
    if (val === undefined || key === 'skipTreasuryTransaction' || key === 'autoPromoteContact') return;
    sanitized[key] = val;
  });
  if (Object.prototype.hasOwnProperty.call(sanitized, 'amount')) {
    const numericAmount = Number(sanitized.amount);
    sanitized.amount = Number.isFinite(numericAmount) ? numericAmount : 0;
  }

  const finalStatus = sanitized.status ?? existing.status;
  const finalAmount = sanitized.amount ?? (Number(existing.amount) || 0);
  const paymentDate = resolveDefaultPaymentDate(sanitized.paidAt || sanitized.date || existing.date, todayIso);
  const shouldSettleNow = hasSkipFlag && !skipTreasury && !existing.paidTransactionId
    && isGigPaidStatus(finalStatus) && !isGigPaidStatus(existing.status) && finalAmount > 0;

  if (hasSkipFlag && skipTreasury && isGigPaidStatus(finalStatus) && !existing.paidTransactionId) {
    sanitized.accountingMode = 'external_historical';
    sanitized.paidAt = paymentDate;
  } else if (shouldSettleNow) {
    sanitized.status = existing.status;
  }

  return { sanitized, finalStatus, finalAmount, paymentDate, shouldSettleNow };
}

/**
 * Construit les patchs Firestore pour `invoices` et `gigs_pipeline` lors d'un encaissement
 * (`acompte`, `solde` en Trésorerie ou archive `external_historical`).
 */
export function buildGigSettlementPatches({ isAcompte, isExternalHistorical, cleanAmount, paidDateValue, txId }) {
  if (isAcompte) {
    const common = {
      acomptePaid: true,
      acomptePaidAmount: cleanAmount,
      acomptePaidAt: paidDateValue,
      acomptePaidTransactionId: txId
    };
    return { invoicePatch: common, gigPatch: common };
  }
  if (isExternalHistorical) {
    return {
      invoicePatch: { statut: 'paye', datePaiement: paidDateValue, accountingMode: 'external_historical' },
      gigPatch: { status: '6_paye', paidAt: paidDateValue, accountingMode: 'external_historical' }
    };
  }
  return {
    invoicePatch: { statut: 'paye', datePaiement: paidDateValue, paidTransactionId: txId },
    gigPatch: { status: '6_paye', paidTransactionId: txId, paidAt: paidDateValue, accountingMode: 'treasury' }
  };
}

