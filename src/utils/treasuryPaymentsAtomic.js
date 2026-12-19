/**
 * Transactions atomiques d'encaissement (commandes groupées et factures Diffusion)
 * garantissant l'idempotence et zéro double encaissement via `runTransaction`.
 */

import { doc, updateDoc, runTransaction, Timestamp, serverTimestamp } from 'firebase/firestore';
import { toCents, fromCents } from './treasuryMathUtils.js';
import { parsePaymentDateToLocalNoon, buildGigSettlementPatches } from './gigPaymentDateUtils.js';
import { syncGigToLinkedEvent } from '../services/gigAgendaSyncService.js';
import { syncConfirmedGigToContactHistory } from '../services/gigContactHistorySyncService.js';

/**
 * Enregistre la saisie rapide des finances d'un événement en synchronisant `montantRecette`,
 * `montantDepense` et `budgetDepenses` (via callback parent ou écriture Firestore directe).
 *
 * @param {Object} db Instance Firestore
 * @param {Object} params Événement, montants saisis et callback éventuel
 */
export async function saveEventRowFinances(db, { evt, editRecette, editDepense, manualDepensesAmount, onUpdateEventFinances }) {
  const parsedRecette = parseFloat(editRecette) || 0;
  const parsedDepense = parseFloat(editDepense) || 0;
  const hasDepenseChanged = parsedDepense !== manualDepensesAmount;
  const nextBudget = hasDepenseChanged
    ? [{ description: 'Saisie trésorerie', montant: parsedDepense }]
    : (Array.isArray(evt.budgetDepenses) ? evt.budgetDepenses : []);

  if (typeof onUpdateEventFinances === 'function') {
    await onUpdateEventFinances(evt.id, parsedRecette, parsedDepense, nextBudget);
    return;
  }
  await updateDoc(doc(db, 'events', evt.id), {
    montantRecette: parsedRecette,
    montantDepense: parsedDepense,
    budgetDepenses: nextBudget
  });
}

/**
 * Nettoie un segment d'identifiant Firestore déterministe.
 *
 * @param {string} raw Chaîne brute
 * @returns {string} Segment sûr
 */
export function sanitizeAtomicDocSegment(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

/**
 * Encaisse une commande groupée (`campaignRequests`) de façon atomique et idempotente.
 *
 * @param {Object} db Instance Firestore
 * @param {Object} params Demande de commande, groupId et montant
 * @returns {Promise<{ alreadyPaid: boolean, transactionId: string, amountEur: number, nowIso: string }>}
 */
export async function markOrderRequestPaidTransaction(db, { request, groupId, amountEur, now = new Date() }) {
  if (!request?.id) {
    throw new Error('Identifiant de commande manquant.');
  }
  const txId = `order_req_${sanitizeAtomicDocSegment(request.id)}`;
  const cleanAmount = fromCents(toCents(amountEur));
  const nowIso = now.toISOString();
  const effectiveGroupId = request.groupId || groupId;

  let alreadyPaid = false;
  await runTransaction(db, async (transaction) => {
    const reqRef = doc(db, 'campaignRequests', request.id);
    const txRef = doc(db, 'transactions', txId);
    const [reqSnap, txSnap] = await Promise.all([
      transaction.get(reqRef),
      transaction.get(txRef)
    ]);

    if (!reqSnap.exists()) {
      throw new Error('Demande de commande introuvable.');
    }
    const current = reqSnap.data() || {};
    if (current.statutPaiement === 'paye' || current.paidTransactionId || txSnap.exists()) {
      alreadyPaid = true;
      return;
    }

    transaction.update(reqRef, {
      montantFacture: cleanAmount,
      statutPaiement: 'paye',
      datePaiement: nowIso,
      paidTransactionId: txId
    });

    transaction.set(txRef, {
      groupId: current.groupId || effectiveGroupId,
      date: Timestamp.fromDate(now),
      type: 'recette',
      categorie: 'Commandes groupées',
      libelle: `Règlement commande ${current.article || request.article || 'Matériel'} - ${current.userName || request.userName || 'Membre'}`,
      montant: cleanAmount,
      requestId: request.id,
      campaignId: current.campaignId || request.campaignId || null,
      source: 'campaign_order',
      createdAt: serverTimestamp()
    });
  });

  return { alreadyPaid, transactionId: txId, amountEur: cleanAmount, nowIso };
}

/**
 * Encaisse une prestation Diffusion (`gigs_pipeline` + `invoices`) de façon atomique et idempotente.
 * Supporte l'encaissement d'un acompte (`paymentKind: 'acompte'`) ou du solde final (`paymentKind: 'solde'`).
 * Contrat d'IDs déterministes partagé avec `firestore.rules` (Palier 4C) :
 * `gig_pay_${gigId}`, `gig_acompte_${gigId}`, `inv_pay_${invoiceId}`, `inv_acompte_${invoiceId}`.
 *
 * @param {Object} db Instance Firestore
 * @param {Object} params Dossier prestation, facture liée optionnelle, montant et type d'encaissement
 * @returns {Promise<{ alreadyPaid: boolean, transactionId: string, amountEur: number, paymentKind: string }>}
 */
export async function markGigInvoicePaidTransaction(
  db,
  {
    gig,
    groupId,
    invoiceId = null,
    amountEur,
    paymentKind = 'solde',
    now = new Date(),
    paymentDate = '',
    accountingMode = 'treasury'
  }
) {
  if (!gig?.id) {
    throw new Error('Identifiant de prestation manquant.');
  }
  const isAcompte = paymentKind === 'acompte';
  const isExternalHistorical = !isAcompte && accountingMode === 'external_historical';
  const targetInvoiceId = invoiceId || gig.invoiceId || null;
  const txId = isAcompte
    ? (targetInvoiceId
      ? `inv_acompte_${sanitizeAtomicDocSegment(targetInvoiceId)}`
      : `gig_acompte_${sanitizeAtomicDocSegment(gig.id)}`)
    : `gig_pay_${sanitizeAtomicDocSegment(gig.id)}`;
  const cleanAmount = fromCents(toCents(amountEur ?? gig.amount));
  const resolvedDate = parsePaymentDateToLocalNoon(paymentDate, now);
  const paidDateValue = resolvedDate.dateIso;

  let alreadyPaid = false;
  let effectiveGroupId = groupId || gig.groupId || '';
  let mergedGigSnapshot = { ...gig };

  await runTransaction(db, async (transaction) => {
    const gigRef = doc(db, 'gigs_pipeline', gig.id);
    const txRef = doc(db, 'transactions', txId);
    const invRef = targetInvoiceId ? doc(db, 'invoices', targetInvoiceId) : null;

    const reads = [transaction.get(gigRef), transaction.get(txRef)];
    if (invRef) reads.push(transaction.get(invRef));
    const [gigSnap, txSnap, invSnap] = await Promise.all(reads);

    const gigData = gigSnap.exists() ? (gigSnap.data() || {}) : {};
    const invData = invSnap?.exists() ? (invSnap.data() || {}) : null;
    effectiveGroupId = gigData.groupId || effectiveGroupId;
    mergedGigSnapshot = { ...gigData, ...gig, id: gig.id, groupId: effectiveGroupId };

    if (isAcompte) {
      if (gigData.acomptePaidTransactionId || invData?.acomptePaidTransactionId || txSnap.exists()) {
        alreadyPaid = true;
        return;
      }
    } else if (
      gigData.status === '6_paye' ||
      gigData.paidTransactionId ||
      invData?.statut === 'paye' ||
      invData?.paidTransactionId ||
      txSnap.exists()
    ) {
      alreadyPaid = true;
      return;
    }

    const resolvedEventId = gig.eventId || gig.linkedEventId || gigData.eventId || gigData.linkedEventId || null;
    const invNum = gig.invoiceNumber || invData?.numero || (isAcompte ? 'ACOMPTE' : 'SOLDE');
    const eventLabel = gig.eventName || gigData.eventName || 'Prestation';
    const orgLabel = gig.organizer || gigData.organizer || 'Client';

    const { invoicePatch, gigPatch } = buildGigSettlementPatches({
      isAcompte,
      isExternalHistorical,
      cleanAmount,
      paidDateValue,
      txId
    });

    if (invRef && invSnap?.exists()) {
      transaction.update(invRef, { ...invoicePatch, updatedAt: serverTimestamp() });
    }

    if (!isExternalHistorical) {
      transaction.set(txRef, {
        groupId: effectiveGroupId,
        date: Timestamp.fromDate(resolvedDate.dateObj),
        type: 'recette',
        montant: cleanAmount,
        categorie: 'Prestations / Factures',
        libelle: `${isAcompte ? 'Acompte Facture' : 'Facture'} ${invNum} - ${eventLabel} (${orgLabel})`,
        source: 'facturation_gig',
        paymentKind: isAcompte ? 'acompte' : 'solde',
        gigId: gig.id,
        eventId: resolvedEventId,
        invoiceId: targetInvoiceId,
        createdAt: serverTimestamp()
      });
    }

    if (gigSnap.exists()) {
      transaction.update(gigRef, { ...gigPatch, updatedAt: serverTimestamp() });
      mergedGigSnapshot = { ...mergedGigSnapshot, ...gigPatch };
    }
  });

  if (!alreadyPaid && isExternalHistorical) {
    await syncGigToLinkedEvent(db, { gig: mergedGigSnapshot, groupId: effectiveGroupId });
    await syncConfirmedGigToContactHistory(db, { gig: mergedGigSnapshot, groupId: effectiveGroupId });
  }

  return {
    alreadyPaid,
    transactionId: isExternalHistorical ? null : txId,
    amountEur: cleanAmount,
    paymentKind: isAcompte ? 'acompte' : 'solde',
    accountingMode: isExternalHistorical ? 'external_historical' : 'treasury',
    paidAt: paidDateValue
  };
}
