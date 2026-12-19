import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import { resolveDefaultPaymentDate, isPastIsoDate } from '../../utils/gigPaymentDateUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Modale Cordel de confirmation d'encaissement (acompte ou solde) avec choix de la date
 * réelle de règlement et mode archive « hors Trésorerie » (solde bancaire initial).
 */
export default function GigPaymentConfirmModal({
  isOpen,
  onClose,
  gig,
  paymentKind = 'solde',
  amount = 0,
  associationSettings = {},
  submitting = false,
  onConfirm
}) {
  const { t } = useTranslation();
  const money = useDiffusionMoney(associationSettings);
  const isAcompte = paymentKind === 'acompte';
  const [paymentDate, setPaymentDate] = useState('');
  const [externalHistorical, setExternalHistorical] = useState(false);

  useEffect(() => {
    if (!isOpen || !gig) return;
    setPaymentDate(resolveDefaultPaymentDate(gig.date));
    setExternalHistorical(!isAcompte && gig.accountingMode === 'external_historical');
  }, [isOpen, gig?.id, gig?.date, gig?.accountingMode, isAcompte]);

  if (!isOpen || !gig) return null;

  const isPastGig = isPastIsoDate(gig.date);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!onConfirm) return;
    onConfirm({
      paymentDate: paymentDate || resolveDefaultPaymentDate(gig.date),
      accountingMode: !isAcompte && externalHistorical ? 'external_historical' : 'treasury'
    });
  };

  return (
    <DiffusionModalShell
      icon={isAcompte ? '💰' : '✅'}
      title={t(isAcompte ? 'diffusion.payment.modalAcompteTitle' : 'diffusion.payment.modalSoldeTitle')}
      subtitle={`${gig.eventName || ''} — ${money.format(amount)}`}
      maxWidth="max-w-md"
      onClose={onClose}
      closeDisabled={submitting}
      onSubmit={handleSubmit}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={submitting} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="submit" variant="vert" disabled={submitting} className="text-xs font-extrabold uppercase">
            {submitting
              ? t('diffusion.payment.submitting')
              : t(isAcompte ? 'diffusion.payment.confirmAcompteBtn' : 'diffusion.payment.confirmSoldeBtn')}
          </CordelButton>
        </>
      )}
    >
      <div className="p-3 rounded border border-[var(--color-cordel-vert)]/40 bg-emerald-50/70 text-xs flex flex-col gap-1">
        <span className="font-extrabold text-[var(--color-cordel-vert)]">
          {t('diffusion.payment.summaryAmount', { amount: money.format(amount) })}
        </span>
        <span className="text-[11px] text-stone-700">
          {t(isAcompte ? 'diffusion.payment.summaryAcompteDesc' : 'diffusion.payment.summarySoldeDesc', {
            event: gig.eventName || ''
          })}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.payment.dateLabel')}</label>
        <input
          type="date"
          required
          value={paymentDate}
          onChange={(e) => setPaymentDate(e.target.value)}
          disabled={submitting}
          className={DIFFUSION_INPUT_CLASS}
        />
        <span className="text-[10px] text-stone-500">
          {isPastGig ? t('diffusion.payment.datePastHint') : t('diffusion.payment.dateHint')}
        </span>
      </div>

      {!isAcompte && (
        <label className="flex items-start gap-2.5 p-3 rounded border border-[var(--color-cordel-ocre)]/50 bg-amber-50/70 cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={externalHistorical}
            onChange={(e) => setExternalHistorical(e.target.checked)}
            disabled={submitting}
            className="mt-0.5 shrink-0"
          />
          <span className="flex flex-col gap-0.5 leading-snug">
            <span className="font-extrabold text-amber-950">{t('diffusion.payment.externalHistoricalLabel')}</span>
            <span className="text-[10px] text-stone-700">{t('diffusion.payment.externalHistoricalHint')}</span>
          </span>
        </label>
      )}
    </DiffusionModalShell>
  );
}
