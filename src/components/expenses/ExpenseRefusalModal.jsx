import React, { useState } from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { formatCurrencyAmount } from '../../utils/treasuryMathUtils';
import useModalEscape from '../../hooks/useModalEscape';

/**
 * Modale permettant au trésorier de justifier le refus d'une note de frais.
 * La saisie d'un motif clair est requise avant validation du refus.
 */
export default function ExpenseRefusalModal({
  isOpen,
  claim,
  onClose,
  onConfirmRefusal,
  submitting,
  currency = 'EUR'
}) {
  const { t, locale } = useTranslation();
  const [motifRefus, setMotifRefus] = useState('');
  const [error, setError] = useState('');

  useModalEscape(isOpen, onClose, submitting);

  if (!isOpen || !claim) return null;

  const formattedAmount = formatCurrencyAmount(claim.montant, { currency, locale });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!motifRefus.trim()) {
      setError(t('treasury.expenseRefusalRequiredErr'));
      return;
    }

    try {
      await onConfirmRefusal(claim, motifRefus.trim());
      setMotifRefus('');
      setError('');
      onClose();
    } catch (err) {
      setError(err.message || t('treasury.expenseRefusalSaveErr'));
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 select-none animate-fadeIn">
      <div className="relative w-full max-w-md max-h-90-safe flex flex-col rounded-lg bg-[var(--theme-bg)] border-2 border-[var(--theme-border)] shadow-2xl overflow-hidden text-left">
        <div className="shrink-0 p-4 border-b border-dashed border-cordel-master-dark/20 flex justify-between items-center bg-cordel-bg-light">
          <h3 className="text-xs font-black uppercase tracking-wider text-[var(--finance-negative-text)] flex items-center gap-1.5">
            🛑 {t('treasury.expenseRefusalTitle')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="text-sm font-black text-cordel-master-dark hover:text-cordel-wood p-1 cursor-pointer transition-colors shrink-0"
            title={t('treasury.expenseCloseTitle')}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 flex flex-col gap-3.5 text-xs">
            <div className="bg-[var(--finance-negative-bg)] border border-dashed border-[var(--finance-negative-border)] p-2.5 rounded text-xs flex flex-col gap-1">
              <span className="font-bold text-encre-noire dark:text-cordel-bg-light">
                {t('treasury.expenseRefusalFrom')} <span className="text-cordel-wood">{claim.userName || t('common.member')}</span>
              </span>
              <span className="text-[11px] text-cordel-master-dark">
                {t('treasury.expenseRefusalAmountReason', { amount: formattedAmount })} <em>{claim.motif}</em>
              </span>
            </div>

            {error && (
              <div className="bg-[var(--finance-negative-bg)] border-l-4 border-[var(--finance-negative-border)] text-[var(--finance-negative-text)] p-2 rounded text-xs font-bold">
                ⚠️ {error}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                  {t('treasury.expenseRefusalLabel')}
                </label>
                <textarea
                  rows={3}
                  value={motifRefus}
                  onChange={(e) => setMotifRefus(e.target.value)}
                  placeholder={t('treasury.expenseRefusalPlaceholder')}
                  disabled={submitting}
                  required
                  className="theme-input text-xs font-semibold py-1.5 w-full bg-cordel-bg-light resize-none leading-relaxed"
                />
              </div>

              <p className="text-[9px] text-cordel-master-dark/70 italic">
                ℹ️ {t('treasury.expenseRefusalPushHint')}
              </p>
            </div>
          </div>

          <div className="shrink-0 p-4 border-t border-dashed border-cordel-master-dark/20 bg-[var(--theme-bg)] flex gap-2.5 pb-[max(env(safe-area-inset-bottom),1rem)]">
            <CordelButton
              type="button"
              variant="default"
              onClick={onClose}
              disabled={submitting}
              className="flex-1 py-2 text-[10px] font-black uppercase tracking-wider shrink-0"
            >
              {t('common.cancel')}
            </CordelButton>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2 text-[10px] font-black uppercase tracking-wider bg-[var(--finance-negative-badge-bg)] text-[var(--finance-negative-text)] rounded border border-[var(--finance-negative-border)] shadow-[2px_2px_0px_0px_var(--theme-border)] hover:brightness-95 active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none transition-all cursor-pointer select-none shrink-0"
            >
              {submitting ? t('treasury.expenseRefusalSending') : t('treasury.expenseRefusalConfirmBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
