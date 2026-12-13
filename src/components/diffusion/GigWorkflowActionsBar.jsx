import React from 'react';
import { useTranslation } from '../LanguageContext';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';

/**
 * Barre des 5 actions du workflow Diffusion (Devis, Option, Contrat, Facture, Encaissement / Acompte).
 * Extrait de `GigDetailsModal.jsx` (protocole anti-monolithe) ; libellés bilingues et montants selon la devise.
 */
export default function GigWorkflowActionsBar({
  gig,
  associationSettings,
  saving = false,
  markingPaid = false,
  isPaid = false,
  hasInvoice = false,
  hasUnpaidAcompte = false,
  onOpenQuote,
  onCreateOption,
  onOpenContract,
  onOpenInvoice,
  onMarkAsPaid
}) {
  const { t } = useTranslation();
  const money = useDiffusionMoney(associationSettings);
  const baseBtn = 'px-2 py-2.5 text-[10px] font-extrabold uppercase rounded border shadow-xs flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95';

  return (
    <div className="flex flex-col gap-2 pt-2 border-t border-dashed">
      <span className="text-[10px] font-extrabold uppercase text-cordel-wood tracking-wider">
        {t('diffusion.actions.title')}
      </span>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <button type="button" onClick={onOpenQuote} className={`${baseBtn} bg-orange-100 hover:bg-orange-200 text-orange-900 border-orange-300`} title={t('diffusion.actions.quoteHint')}>
          <span className="text-base">📜</span>
          <span>{t('diffusion.actions.quote')}</span>
        </button>

        <button type="button" onClick={onCreateOption} disabled={saving} className={`${baseBtn} bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300 disabled:opacity-50`} title={t('diffusion.actions.optionHint')}>
          <span className="text-base">📅</span>
          <span>{t('diffusion.actions.option')}</span>
        </button>

        <button type="button" onClick={onOpenContract} className={`${baseBtn} bg-purple-600 hover:bg-purple-700 text-white border-purple-800`} title={t('diffusion.actions.contractHint')}>
          <span className="text-base">📧</span>
          <span>{t('diffusion.actions.contract')}</span>
        </button>

        <button type="button" onClick={onOpenInvoice} className={`${baseBtn} bg-[var(--color-cordel-vert)] hover:opacity-90 text-white border-[var(--color-cordel-vert)]`} title={t('diffusion.actions.invoiceHint')}>
          <span className="text-base">🧾</span>
          <span>{t('diffusion.actions.invoice')}</span>
        </button>

        <button
          type="button"
          onClick={() => onMarkAsPaid('solde')}
          disabled={markingPaid || isPaid || !hasInvoice}
          className={`${baseBtn} ${
            isPaid
              ? 'bg-emerald-100 text-emerald-950 border-emerald-400 opacity-90 cursor-default'
              : !hasInvoice
                ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed opacity-60'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-800'
          }`}
          title={isPaid ? t('diffusion.actions.paidHint') : !hasInvoice ? t('diffusion.actions.needInvoiceHint') : t('diffusion.actions.markPaidHint')}
        >
          <span className="text-base">{isPaid ? '🔒' : '✅'}</span>
          <span>{isPaid ? t('diffusion.actions.paid') : t('diffusion.actions.markPaid')}</span>
        </button>
      </div>

      {hasUnpaidAcompte && (
        <button
          type="button"
          onClick={() => onMarkAsPaid('acompte')}
          disabled={markingPaid}
          className="self-end px-3 py-1 text-[10px] font-extrabold uppercase rounded bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 cursor-pointer"
        >
          {t('diffusion.actions.collectAcompte', { amount: money.format(gig?.acompteMontant) })}
        </button>
      )}
    </div>
  );
}
