/**
 * Encaissement d'un dossier Diffusion (acompte ou solde) : confirmation, résolution multi-tenant de la facture liée
 * et transaction atomique idempotente vers la Trésorerie (extrait de `GigDetailsModal.jsx`).
 */

import { useState } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { markGigInvoicePaidTransaction } from '../utils/treasuryAtomicWrites';
import { isGigPaidStatus, isGigInvoicedOrBeyond } from '../utils/diffusionUtils';
import { toCents, fromCents } from '../utils/treasuryMathUtils';
import { useDiffusionMoney } from './useDiffusionMoney';

export function useGigPayment({ gig, groupId, associationSettings, confirm, t, notify, onStatusChange }) {
  const money = useDiffusionMoney(associationSettings);
  const [markingPaid, setMarkingPaid] = useState(false);
  const isPaid = isGigPaidStatus(gig?.status);
  const hasInvoice = Boolean(gig?.invoiceId || gig?.invoiceNumber || isGigInvoicedOrBeyond(gig?.status));
  const acompteAmount = parseFloat(gig?.acompteMontant) || 0;
  const hasUnpaidAcompte = hasInvoice && !isPaid && acompteAmount > 0 && !gig?.acomptePaid;

  const handleMarkAsPaid = async (paymentKind = 'solde') => {
    if (!gig?.id) return;
    const isAcompte = paymentKind === 'acompte';
    if (!isAcompte && isPaid) return notify(t('diffusion.payment.alreadyPaid'), 'info');
    if (!hasInvoice) return notify(t('diffusion.payment.needInvoice'), 'error');
    if (!groupId) return notify(t('diffusion.payment.missingGroup'), 'error');

    const paidAcompte = gig.acomptePaid ? (parseFloat(gig.acomptePaidAmount) || acompteAmount) : 0;
    const amount = isAcompte ? acompteAmount : fromCents(Math.max(0, toCents(gig.amount) - toCents(paidAcompte)));
    const isOk = await confirm({
      title: t(isAcompte ? 'diffusion.payment.confirmAcompteTitle' : 'diffusion.payment.confirmTitle'),
      message: t(isAcompte ? 'diffusion.payment.confirmAcompteText' : 'diffusion.payment.confirmText', { amount: money.format(amount), event: gig.eventName }),
      confirmText: t(isAcompte ? 'diffusion.payment.confirmAcompteOk' : 'diffusion.payment.confirmOk'),
      cancelText: t('diffusion.common.cancel'),
      variant: 'success'
    });
    if (!isOk) return;

    setMarkingPaid(true);
    try {
      let invoiceId = gig.invoiceId || null;
      if (!invoiceId) {
        const invSnap = await getDocs(query(collection(db, 'invoices'), where('groupId', '==', groupId), where('gigId', '==', gig.id)));
        if (!invSnap.empty) invoiceId = invSnap.docs[0].id;
      }
      const result = await markGigInvoicePaidTransaction(db, { gig, groupId, invoiceId, amountEur: amount, paymentKind });
      if (result.alreadyPaid) return notify(t('diffusion.payment.alreadyPaid'), 'info');
      notify(t('diffusion.payment.success', { amount: money.format(result.amountEur) }), 'success');
      if (!isAcompte && onStatusChange) onStatusChange(gig.id, '6_paye');
    } catch (err) {
      console.error('useGigPayment - Erreur transaction paiement :', err);
      notify(t('diffusion.payment.error', { message: err.message || String(err) }), 'error');
    } finally {
      setMarkingPaid(false);
    }
  };

  return { markingPaid, isPaid, hasInvoice, hasUnpaidAcompte, handleMarkAsPaid };
}

export default useGigPayment;
