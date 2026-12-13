import React, { useState } from 'react';
import { doc, updateDoc, addDoc, collection } from 'firebase/firestore';
import { db } from '../../firebase';
import { useTranslation } from '../LanguageContext';
import { createInAppNotification } from '../../utils/inAppNotificationService';
import useConfirm from '../../hooks/useConfirm';
import { markOrderRequestPaidTransaction } from '../../utils/treasuryAtomicWrites';
import { formatCurrencyAmount, getCurrencySymbol } from '../../utils/treasuryMathUtils';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import TreasuryFeedbackBanner from '../treasury/TreasuryFeedbackBanner';

/**
 * Envoie conjointement la notification push FCM et la notification in-app au membre concerné.
 */
async function dispatchOrderMemberNotification({ userId, groupId, title, body, type, createdAt }) {
  if (!userId) return;
  try {
    await addDoc(collection(db, 'notifications_queue'), {
      groupId,
      recipientId: userId,
      userId,
      title,
      body,
      url: '/app/profil',
      type,
      createdAt
    });
  } catch (pushErr) {
    console.warn('OrderPaymentControls - Erreur push FCM :', pushErr);
  }
  try {
    await createInAppNotification({
      userId,
      groupId,
      type: 'expense_status',
      titre: title,
      message: body,
      targetUrl: '/app/profil'
    });
  } catch (notifErr) {
    console.warn('OrderPaymentControls - Erreur notification in-app :', notifErr);
  }
}

/**
 * Contrôles financiers pour une commande de matériel nominative dans OrdersManager.
 */
export default function OrderPaymentControls({ request, groupId, currency = 'EUR' }) {
  const { t, locale } = useTranslation();
  const confirm = useConfirm();
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(3500);
  const currencySymbol = getCurrencySymbol(currency);
  const fmtMoney = (val) => formatCurrencyAmount(val, { currency, locale });

  const initialAmount = request.montantFacture !== undefined
    ? String(request.montantFacture)
    : (request.prix ? String(request.prix * (request.quantite || 1)) : '');

  const [montantInput, setMontantInput] = useState(initialAmount);
  const [processing, setProcessing] = useState(false);

  const currentStatus = request.statutPaiement || 'non_facture';
  const isPaid = currentStatus === 'paye';

  const parseMontant = (val) => parseFloat(String(val).replace(',', '.'));

  const handleNotifyMember = async () => {
    const cleanMontant = parseMontant(montantInput);
    if (isNaN(cleanMontant) || cleanMontant <= 0) {
      showFeedback('error', t('logistics.pleaseEnterValidAmount'));
      return;
    }

    setProcessing(true);
    clearFeedback();
    try {
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, 'campaignRequests', request.id), {
        montantFacture: cleanMontant,
        statutPaiement: 'en_attente',
        notifiedAt: nowIso
      });

      await dispatchOrderMemberNotification({
        userId: request.userId,
        groupId: request.groupId || groupId,
        title: `📦 ${t('treasury.ordersPaymentPendingTitle')}`,
        body: t('treasury.ordersPaymentPendingBody', {
          qty: request.quantite,
          item: request.article,
          amount: fmtMoney(cleanMontant)
        }),
        type: 'order_payment_pending',
        createdAt: nowIso
      });

      showFeedback('success', t('treasury.ordersMemberNotified'));
    } catch (err) {
      console.error('OrderPaymentControls - Erreur notification :', err);
      showFeedback('error', t('treasury.ordersNotifyError', { error: err.message || err }));
    } finally {
      setProcessing(false);
    }
  };

  const handleMarkAsPaid = async () => {
    if (isPaid || processing) return;

    const cleanMontant = parseMontant(montantInput || request.montantFacture);
    if (isNaN(cleanMontant) || cleanMontant <= 0) {
      showFeedback('error', t('logistics.pleaseEnterValidAmountBeforePayment'));
      return;
    }

    const confirmPayment = await confirm({
      title: t('treasury.ordersConfirmPaymentTitle'),
      message: t('treasury.ordersConfirmPaymentMsg', {
        amount: fmtMoney(cleanMontant),
        member: request.userName || t('common.member')
      }),
      confirmLabel: t('treasury.ordersConfirmPaymentBtn'),
      cancelLabel: t('common.cancel'),
      variant: 'success'
    });
    if (!confirmPayment) return;

    setProcessing(true);
    clearFeedback();
    try {
      const effectiveGroupId = request.groupId || groupId;
      const result = await markOrderRequestPaidTransaction(db, {
        request,
        groupId: effectiveGroupId,
        amountEur: cleanMontant
      });
      if (result.alreadyPaid) {
        showFeedback('info', t('treasury.ordersAlreadyPaidNotice'));
        return;
      }

      await dispatchOrderMemberNotification({
        userId: request.userId,
        groupId: effectiveGroupId,
        title: `✅ ${t('treasury.ordersPaymentConfirmedTitle')}`,
        body: t('treasury.ordersPaymentConfirmedBody', {
          amount: fmtMoney(cleanMontant),
          item: request.article
        }),
        type: 'order_paid',
        createdAt: result.nowIso
      });

      showFeedback('success', t('treasury.ordersPaymentSuccessNotice'));
    } catch (err) {
      console.error('OrderPaymentControls - Erreur enregistrement paiement :', err);
      showFeedback('error', t('treasury.ordersPaymentError', { error: err.message || err }));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5 p-2 rounded bg-white/70 dark:bg-black/30 border border-cordel-master-dark/15 text-xs text-left w-full mt-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[9px] uppercase font-black tracking-wider text-cordel-wood flex items-center gap-1">
          {t('logistics.billingTransferTitle')}
        </span>

        {isPaid ? (
          <span className="theme-stamp-badge font-black uppercase text-[8px] px-2 py-0.5 bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]/40 rounded">
            {t('logistics.badgeSettled')}
          </span>
        ) : currentStatus === 'en_attente' ? (
          <span className="theme-stamp-badge font-black uppercase text-[8px] px-2 py-0.5 bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]/40 rounded animate-pulse">
            {t('logistics.badgeTransferExpected')}
          </span>
        ) : (
          <span className="theme-stamp-badge font-black uppercase text-[8px] px-2 py-0.5 bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-400/30 rounded">
            {t('logistics.badgeNotBilled')}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-0.5">
        <div className="flex items-center gap-1">
          <label className="text-[8.5px] uppercase font-extrabold text-cordel-master-dark/70">
            {t('logistics.amountColon')}
          </label>
          <div className="relative w-24">
            <input
              type="text"
              value={montantInput}
              onChange={(e) => setMontantInput(e.target.value)}
              disabled={isPaid || processing}
              placeholder="0.00"
              className="theme-input text-xs font-bold py-0.5 px-1.5 pr-6 w-full bg-cordel-bg-light rounded text-right"
            />
            <span className="absolute right-1.5 top-0.5 text-[10px] font-bold opacity-60">{currencySymbol}</span>
          </div>
        </div>

        {!isPaid && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNotifyMember}
              disabled={processing || !montantInput}
              className="px-2 py-1 text-[8.5px] font-black uppercase tracking-wider bg-[var(--color-cordel-ocre)] hover:brightness-110 text-white rounded border border-[var(--theme-border)] shadow-[1px_1px_0px_0px_var(--theme-border)] cursor-pointer disabled:opacity-50 select-none"
              title={t('logistics.setAmountAndNotifyTitle')}
            >
              {t('logistics.notifyBtnPrefix', { count: currentStatus === 'en_attente' ? t('logistics.notifyBtnRemind') : t('logistics.notifyBtnAsk') })}
            </button>

            <button
              type="button"
              onClick={handleMarkAsPaid}
              disabled={processing || isPaid || !montantInput}
              className="px-2 py-1 text-[8.5px] font-black uppercase tracking-wider bg-[var(--color-cordel-vert)] hover:opacity-90 text-white rounded border border-[var(--theme-border)] shadow-[1px_1px_0px_0px_var(--theme-border)] cursor-pointer disabled:opacity-50 select-none"
              title={t('logistics.validateReceiptAndInsertEntryTitle')}
            >
              {t('logistics.btnMarkAsPaid')}
            </button>
          </div>
        )}

        {isPaid && request.datePaiement && (
          <span className="text-[9px] font-bold text-[var(--color-cordel-vert)] italic">
            {t('logistics.paidOnDatePrefix')} {new Date(request.datePaiement).toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR')}
          </span>
        )}
      </div>

      <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />
    </div>
  );
}
