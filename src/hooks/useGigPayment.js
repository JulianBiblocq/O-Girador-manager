/**
 * Encaissement d'un dossier Diffusion (acompte ou solde) : modale Cordel de choix de date réelle
 * ou mode archive hors Trésorerie, et transaction atomique idempotente vers la Trésorerie.
 */

import { useState } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { markGigInvoicePaidTransaction } from '../utils/treasuryAtomicWrites';
import { isGigPaidStatus, isGigInvoicedOrBeyond } from '../utils/diffusionUtils';
import { toCents, fromCents } from '../utils/treasuryMathUtils';
import { useDiffusionMoney } from './useDiffusionMoney';

export function useGigPayment({ gig, groupId, associationSettings, t, notify, onStatusChange }) {
  const money = useDiffusionMoney(associationSettings);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [paymentModal, setPaymentModal] = useState({ open: false, paymentKind: 'solde', amount: 0 });
  const isPaid = isGigPaidStatus(gig?.status);
  const hasInvoice = Boolean(gig?.invoiceId || gig?.invoiceNumber || isGigInvoicedOrBeyond(gig?.status));
  const acompteAmount = parseFloat(gig?.acompteMontant) || 0;
  const hasUnpaidAcompte = hasInvoice && !isPaid && acompteAmount > 0 && !gig?.acomptePaid;

  const handleMarkAsPaid = (paymentKind = 'solde') => {
    if (!gig?.id) return;
    const isAcompte = paymentKind === 'acompte';
    if (!isAcompte && isPaid) return notify(t('diffusion.payment.alreadyPaid'), 'info');
    if (!hasInvoice) return notify(t('diffusion.payment.needInvoice'), 'error');
    if (!groupId) return notify(t('diffusion.payment.missingGroup'), 'error');

    const paidAcompte = gig.acomptePaid ? (parseFloat(gig.acomptePaidAmount) || acompteAmount) : 0;
    const amount = isAcompte ? acompteAmount : fromCents(Math.max(0, toCents(gig.amount) - toCents(paidAcompte)));
    setPaymentModal({ open: true, paymentKind, amount });
  };

  const closePaymentModal = () => {
    if (markingPaid) return;
    setPaymentModal((prev) => ({ ...prev, open: false }));
  };

  const confirmPayment = async ({ paymentDate = '', accountingMode = 'treasury' } = {}) => {
    if (!gig?.id) return;
    const { paymentKind, amount } = paymentModal;
    const isAcompte = paymentKind === 'acompte';

    setMarkingPaid(true);
    try {
      let invoiceId = gig.invoiceId || null;
      if (!invoiceId) {
        const invSnap = await getDocs(query(collection(db, 'invoices'), where('groupId', '==', groupId), where('gigId', '==', gig.id)));
        if (!invSnap.empty) invoiceId = invSnap.docs[0].id;
      }
      const result = await markGigInvoicePaidTransaction(db, {
        gig,
        groupId,
        invoiceId,
        amountEur: amount,
        paymentKind,
        paymentDate,
        accountingMode
      });
      setPaymentModal((prev) => ({ ...prev, open: false }));
      if (result.alreadyPaid) return notify(t('diffusion.payment.alreadyPaid'), 'info');
      notify(
        result.accountingMode === 'external_historical'
          ? t('diffusion.payment.successExternal', { amount: money.format(result.amountEur) })
          : t('diffusion.payment.success', { amount: money.format(result.amountEur) }),
        'success'
      );
      if (!isAcompte && onStatusChange) onStatusChange(gig.id, '6_paye');
    } catch (err) {
      console.error('useGigPayment - Erreur transaction paiement :', err);
      notify(t('diffusion.payment.error', { message: err.message || String(err) }), 'error');
    } finally {
      setMarkingPaid(false);
    }
  };

  return {
    markingPaid,
    isPaid,
    hasInvoice,
    hasUnpaidAcompte,
    paymentModal,
    closePaymentModal,
    confirmPayment,
    handleMarkAsPaid
  };
}

export default useGigPayment;
