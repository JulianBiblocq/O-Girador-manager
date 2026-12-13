import React, { useState, useMemo, useEffect } from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { getSeasonFromDate } from '../../utils/seasonUtils';
import { getCurrencySymbol } from '../../utils/treasuryMathUtils';
import useModalEscape from '../../hooks/useModalEscape';

/**
 * Modale de déclaration d'une note de frais par l'adhérent.
 * Permet de saisir la date, le montant, le motif, de téléverser un justificatif
 * (photo ou PDF) et de renseigner ou confirmer ses coordonnées bancaires pour le virement.
 */
export default function ExpenseClaimModal({
  isOpen,
  onClose,
  onSubmit,
  submitting,
  profileData,
  saisonDebutMois = 9,
  currency = 'EUR'
}) {
  const { t } = useTranslation();
  const currencySymbol = getCurrencySymbol(currency);
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [dateDepense, setDateDepense] = useState(todayStr);
  const [montant, setMontant] = useState('');
  const [motif, setMotif] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [userIban, setUserIban] = useState(profileData?.iban || profileData?.ribIban || '');
  const [formError, setFormError] = useState('');

  // Pré-remplissage réactif de l'IBAN du membre à l'ouverture de la modale
  useEffect(() => {
    const profileIban = profileData?.iban || profileData?.ribIban || '';
    if (isOpen && profileIban) {
      setUserIban((prev) => prev || profileIban);
    }
  }, [isOpen, profileData?.iban, profileData?.ribIban]);

  useModalEscape(isOpen, onClose, submitting);

  const computedSeason = useMemo(
    () => getSeasonFromDate(dateDepense, Number(saisonDebutMois) || 9),
    [dateDepense, saisonDebutMois]
  );

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setReceiptFile(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError(t('treasury.expenseErrFileTooBig'));
      setReceiptFile(null);
      return;
    }
    setFormError('');
    setReceiptFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!dateDepense) {
      setFormError(t('treasury.expenseErrMissingDate'));
      return;
    }
    const parsedAmount = parseFloat(montant);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError(t('treasury.expenseErrInvalidAmount'));
      return;
    }
    if (!motif.trim()) {
      setFormError(t('treasury.expenseErrMissingReason'));
      return;
    }
    if (!receiptFile) {
      setFormError(t('treasury.expenseErrMissingReceipt'));
      return;
    }

    try {
      await onSubmit({
        dateDepense,
        montant: parsedAmount,
        motif: motif.trim(),
        receiptFile,
        userIban: userIban.trim(),
        startMonth: Number(saisonDebutMois) || 9
      });
      setMontant('');
      setMotif('');
      setReceiptFile(null);
      onClose();
    } catch (err) {
      console.error('ExpenseClaimModal - Erreur soumission note de frais :', err);
      const isStorageDenied = err.code === 'storage/unauthorized' || (err.message && err.message.includes('storage/unauthorized'));
      const message = isStorageDenied
        ? t('treasury.expenseErrStorageDenied')
        : err.code === 'storage/canceled'
          ? t('treasury.expenseErrUploadCanceled')
          : (err.message || t('treasury.expenseErrGeneric'));
      setFormError(message);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 select-none animate-fadeIn">
      <div className="relative w-full max-w-lg max-h-[90dvh] flex flex-col rounded-lg bg-[var(--theme-bg)] border-2 border-[var(--theme-border)] shadow-2xl overflow-hidden text-left">
        <div className="shrink-0 p-4 border-b border-dashed border-cordel-master-dark/20 flex justify-between items-center bg-cordel-bg-light">
          <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            🧾 {t('treasury.expenseModalTitle')}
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
            <div className="bg-[var(--cordel-card-bg)] border border-dashed border-cordel-master-dark/25 p-2.5 rounded-[4px_6px_3px_5px] flex items-center justify-between text-xs">
              <span className="font-bold text-cordel-master-dark">
                {t('treasury.expenseSeasonAssocLabel')}
              </span>
              <span className="theme-stamp-badge font-black uppercase text-[10px] px-2 py-0.5 bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]/30">
                📅 {computedSeason}
              </span>
            </div>

            {formError && (
              <div className="bg-[var(--finance-negative-bg)] border-l-4 border-[var(--finance-negative-border)] text-[var(--finance-negative-text)] p-3 rounded text-xs font-bold animate-fadeIn break-words max-w-full overflow-hidden">
                ⚠️ {formError}
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                {t('treasury.expenseDateLabel')}
              </label>
              <input
                type="date"
                value={dateDepense}
                onChange={(e) => setDateDepense(e.target.value)}
                disabled={submitting}
                required
                className="theme-input text-xs font-bold py-1.5 w-full bg-cordel-bg-light"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                {t('treasury.expenseAmountLabel', { symbol: currencySymbol })}
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={montant}
                  onChange={(e) => setMontant(e.target.value)}
                  placeholder={t('treasury.expenseAmountPlaceholder')}
                  disabled={submitting}
                  required
                  className="theme-input text-xs font-bold py-1.5 pr-8 w-full bg-cordel-bg-light"
                />
                <span className="absolute right-3 top-2 text-xs font-extrabold text-cordel-master-dark opacity-60">
                  {currencySymbol}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                {t('treasury.expenseReasonLabel')}
              </label>
              <textarea
                rows={2}
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                placeholder={t('treasury.expenseReasonPlaceholder')}
                disabled={submitting}
                required
                className="theme-input text-xs font-semibold py-1.5 w-full bg-cordel-bg-light resize-none leading-relaxed"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                {t('treasury.expenseReceiptLabel')}
              </label>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                disabled={submitting}
                required
                className="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded file:border file:border-cordel-master-dark/30 file:text-[10px] file:font-black file:uppercase file:bg-cordel-wood file:text-cordel-bg-light hover:file:opacity-90 cursor-pointer"
              />
              {receiptFile && (
                <span className="text-[10px] text-[var(--finance-positive-text)] font-bold mt-0.5">
                  📎 {receiptFile.name} ({(receiptFile.size / 1024).toFixed(0)} Ko)
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1 pt-1 border-t border-dashed border-cordel-master-dark/20">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark flex items-center justify-between">
                <span>{t('treasury.expenseMemberIbanLabel')}</span>
                <span className="text-[8px] font-semibold text-cordel-master-dark/60 lowercase italic">
                  {t('treasury.expenseMemberIbanOptional')}
                </span>
              </label>
              <input
                type="text"
                value={userIban}
                onChange={(e) => setUserIban(e.target.value.toUpperCase())}
                placeholder={t('treasury.memberIbanPlaceholder')}
                disabled={submitting}
                className="theme-input text-xs font-mono font-bold py-1.5 w-full bg-cordel-bg-light tracking-wider"
              />
              <span className="text-[9px] text-cordel-master-dark/70 italic">
                💡 {t('treasury.expenseMemberIbanHint')}
              </span>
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
            <CordelButton
              type="submit"
              variant="vert"
              useExtremeBorder={true}
              disabled={submitting}
              className="flex-1 py-2 text-[10px] font-black uppercase tracking-wider shrink-0"
            >
              {submitting ? t('treasury.expenseSubmitUploading') : t('treasury.expenseSubmitBtn')}
            </CordelButton>
          </div>
        </form>
      </div>
    </div>
  );
}
