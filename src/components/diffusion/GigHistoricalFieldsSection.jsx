import React from 'react';
import { isGigConfirmedStatus, isGigPaidStatus } from '../../utils/diffusionUtils';
import { getTodayIsoDate, isPastIsoDate } from '../../utils/gigPaymentDateUtils';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Section contextuelle de saisie rétroactive dans `GigFormModal` :
 * s'affiche automatiquement pour une date passée ou un statut déjà conclu (`4_contrat`, `5_facture`, `6_paye`).
 */
export default function GigHistoricalFieldsSection({
  formData,
  isEditing = false,
  hasExistingTreasuryTx = false,
  onFieldChange,
  onToggleSkipTreasury,
  onPaidAtChange
}) {
  const { t } = useTranslation();
  const todayIso = getTodayIsoDate();
  const isPastDate = isPastIsoDate(formData.date, todayIso);
  const isConcluded = isGigConfirmedStatus(formData.status);
  const isPaid = isGigPaidStatus(formData.status);
  const canAutoPromote = !isEditing && !formData.contactId && Boolean(String(formData.organizer || '').trim());

  if (!isPastDate && !isConcluded) return null;

  return (
    <div className="p-3 rounded-lg border border-dashed border-[var(--color-cordel-ocre)]/60 bg-amber-50/60 flex flex-col gap-2.5 text-left">
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-[var(--color-cordel-ocre)]">
          🗂️ {t('diffusion.form.historicalTitle')}
        </span>
        <span className="text-[10px] text-stone-600">{t('diffusion.form.historicalHint')}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.form.externalContractNumber')}</label>
          <input
            type="text"
            value={formData.contractNumber || ''}
            onChange={(e) => onFieldChange('contractNumber', e.target.value)}
            placeholder={t('diffusion.form.externalContractPlaceholder')}
            className={`${DIFFUSION_INPUT_CLASS} font-mono`}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.form.externalInvoiceNumber')}</label>
          <input
            type="text"
            value={formData.invoiceNumber || ''}
            onChange={(e) => onFieldChange('invoiceNumber', e.target.value)}
            placeholder={t('diffusion.form.externalInvoicePlaceholder')}
            className={`${DIFFUSION_INPUT_CLASS} font-mono`}
          />
        </div>
      </div>

      {isPaid && (
        <div className="flex flex-col gap-2 pt-2 border-t border-dashed border-amber-300/70">
          <div className="flex flex-col gap-1 sm:w-56">
            <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.form.paidAtLabel')}</label>
            <input
              type="date"
              value={formData.paidAt || ''}
              onChange={(e) => onPaidAtChange(e.target.value)}
              className={DIFFUSION_INPUT_CLASS}
            />
          </div>

          {hasExistingTreasuryTx ? (
            <p className="text-[10px] font-bold text-[var(--color-cordel-vert)]">
              ✅ {t('diffusion.form.existingTreasuryTxHint')}
            </p>
          ) : (
            <label className="flex items-start gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(formData.skipTreasuryTransaction)}
                onChange={(e) => onToggleSkipTreasury(e.target.checked)}
                className="mt-0.5 shrink-0"
              />
              <span className="flex flex-col gap-0.5 leading-snug">
                <span className="font-extrabold text-amber-950">{t('diffusion.form.skipTreasuryLabel')}</span>
                <span className="text-[10px] text-stone-600">{t('diffusion.form.skipTreasuryHint')}</span>
              </span>
            </label>
          )}
        </div>
      )}

      {canAutoPromote && (
        <label className="flex items-center gap-2 pt-2 border-t border-dashed border-amber-300/70 text-xs font-bold text-[var(--encre-noire)] cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(formData.autoPromoteContact)}
            onChange={(e) => onFieldChange('autoPromoteContact', e.target.checked)}
            className="shrink-0"
          />
          <span>📇 {t('diffusion.form.autoPromoteContactLabel')}</span>
        </label>
      )}
    </div>
  );
}
