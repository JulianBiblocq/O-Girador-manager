/**
 * Transactions atomiques de remboursement (notes de frais et trajets kilométriques)
 * et ré-export unifié des encaissements atomiques (commandes groupées et factures Diffusion).
 */

import { doc, runTransaction, Timestamp, serverTimestamp } from 'firebase/firestore';
import { toCents, fromCents } from './treasuryMathUtils.js';
import {
  sanitizeAtomicDocSegment,
  markOrderRequestPaidTransaction,
  markGigInvoicePaidTransaction
} from './treasuryPaymentsAtomic.js';

export { markOrderRequestPaidTransaction, markGigInvoicePaidTransaction };

/**
 * Rembourse une note de frais de façon atomique :
 * refuse tout double remboursement et crée `/transactions/exp_claim_${claimId}`.
 *
 * @param {Object} db Instance Firestore
 * @param {Object} params Données de la note de frais
 * @returns {Promise<{ alreadyReimbursed: boolean, transactionId: string, amountEur: number, nowIso: string }>}
 */
export async function reimburseExpenseClaimTransaction(db, { claim, now = new Date() }) {
  const claimId = claim?.claimId || claim?.id;
  if (!claimId) {
    throw new Error('Identifiant de note de frais manquant.');
  }
  const txId = `exp_claim_${sanitizeAtomicDocSegment(claimId)}`;
  const nowIso = now.toISOString();
  const amountEur = fromCents(toCents(claim.montant));

  let alreadyReimbursed = false;
  await runTransaction(db, async (transaction) => {
    const claimRef = doc(db, 'expense_claims', claimId);
    const txRef = doc(db, 'transactions', txId);
    const [claimSnap, txSnap] = await Promise.all([
      transaction.get(claimRef),
      transaction.get(txRef)
    ]);

    if (!claimSnap.exists()) {
      throw new Error('Note de frais introuvable.');
    }
    const current = claimSnap.data() || {};
    if (current.status === 'reimbursed' || current.reimbursedTransactionId || txSnap.exists()) {
      alreadyReimbursed = true;
      return;
    }

    transaction.update(claimRef, {
      status: 'reimbursed',
      reimbursedAt: nowIso,
      reimbursedTransactionId: txId
    });

    transaction.set(txRef, {
      groupId: current.groupId || claim.groupId,
      date: Timestamp.fromDate(now),
      type: 'depense',
      categorie: 'Remboursement frais membre',
      libelle: `${current.motif || claim.motif || 'Frais'} - ${current.userName || claim.userName || 'Membre'}`,
      montant: fromCents(toCents(current.montant ?? claim.montant)),
      justificatifUrl: current.receiptUrl || claim.receiptUrl || null,
      justificatifNom: current.receiptNom || claim.receiptNom || 'Justificatif_note_de_frais',
      claimId,
      source: 'expense_claim',
      createdAt: serverTimestamp()
    });
  });

  return { alreadyReimbursed, transactionId: txId, amountEur, nowIso };
}

/**
 * Persiste le remboursement kilométrique d'un conducteur pour un événement via `runTransaction` :
 * met à jour `events/{eventId}.kmReimbursements.{driverId}` et crée `/transactions/km_refund_${eventId}_${driverId}`.
 *
 * @param {Object} db Instance Firestore
 * @param {Object} params Détails du trajet remboursé
 * @returns {Promise<{ alreadyPaid: boolean, transactionId: string, amountEur: number }>}
 */
export async function reimburseKilometricTripTransaction(db, {
  groupId,
  eventId,
  driverId,
  driverName,
  eventTitle,
  distanceKm,
  amountEur,
  now = new Date()
}) {
  if (!groupId || !eventId || !driverId) {
    throw new Error('Paramètres incomplets pour le remboursement kilométrique.');
  }
  const txId = `km_refund_${sanitizeAtomicDocSegment(eventId)}_${sanitizeAtomicDocSegment(driverId)}`;
  const cleanAmount = fromCents(toCents(amountEur));
  const nowIso = now.toISOString();

  let alreadyPaid = false;
  await runTransaction(db, async (transaction) => {
    const eventRef = doc(db, 'events', eventId);
    const txRef = doc(db, 'transactions', txId);
    const [eventSnap, txSnap] = await Promise.all([
      transaction.get(eventRef),
      transaction.get(txRef)
    ]);

    if (!eventSnap.exists()) {
      throw new Error('Événement introuvable.');
    }
    const eventData = eventSnap.data() || {};
    const existingMap = eventData.kmReimbursements && typeof eventData.kmReimbursements === 'object'
      ? eventData.kmReimbursements
      : {};

    if (existingMap[driverId]?.paid === true || txSnap.exists()) {
      alreadyPaid = true;
      return;
    }

    transaction.update(eventRef, {
      [`kmReimbursements.${driverId}`]: {
        paid: true,
        paidAt: nowIso,
        amount: cleanAmount,
        distanceKm: Number(distanceKm) || 0,
        driverName: driverName || 'Membre',
        transactionId: txId
      }
    });

    transaction.set(txRef, {
      groupId,
      date: Timestamp.fromDate(now),
      type: 'depense',
      categorie: 'Frais Kilométriques',
      libelle: `Remboursement Km ${driverName || 'Membre'} - ${eventTitle || eventData.titre || 'Événement'} (${distanceKm || 0} km)`,
      montant: cleanAmount,
      eventId,
      driverId,
      beneficiaire: driverName || 'Membre',
      source: 'kilometric_reimbursement',
      createdAt: serverTimestamp()
    });
  });

  return { alreadyPaid, transactionId: txId, amountEur: cleanAmount };
}
