import React, { useState } from 'react';
import { db } from '../../firebase';
import { formatLocationShort } from '../../utils/locationUtils';
import { useEventFinance } from '../../hooks/useEventFinance';
import { useTranslation } from '../LanguageContext';
import { toIsoDateString, formatCurrencyAmount } from '../../utils/treasuryLedgerEngine';
import { saveEventRowFinances } from '../../utils/treasuryPaymentsAtomic';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import TreasuryFeedbackBanner from './TreasuryFeedbackBanner';

/**
 * Composant de ligne pour la synthèse financière d'un événement dans la trésorerie.
 */
export default function TreasuryEventsRow({
  evt,
  groupId,
  lieuxImportants = [],
  isUpdatingExternally = false,
  onUpdateEventFinances = null,
  associationSettings = null
}) {
  const { t, locale } = useTranslation();
  const finance = useEventFinance(evt, groupId);
  const { hasLinkedInvoice, totalRecettes, isLegacyRevenue, documentStatusLabel, covoiturageAmount, manualDepensesAmount, totalDepenses, soldeNet } = finance;

  const [isEditing, setIsEditing] = useState(false);
  const [editRecette, setEditRecette] = useState(parseFloat(evt.montantRecette) || 0);
  const [editDepense, setEditDepense] = useState(manualDepensesAmount || 0);
  const [isSaving, setIsSaving] = useState(false);
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(5000);

  const fmtMoney = (val, opts = {}) => formatCurrencyAmount(val, { currency: associationSettings, locale, ...opts });

  const handleSave = async () => {
    setIsSaving(true);
    clearFeedback();
    try {
      await saveEventRowFinances(db, { evt, editRecette, editDepense, manualDepensesAmount, onUpdateEventFinances });
      setIsEditing(false);
    } catch (err) {
      console.error('Erreur de sauvegarde:', err);
      showFeedback('error', t('treasury.eventsSaveError'));
    } finally {
      setIsSaving(false);
    }
  };

  const eventDateStr = toIsoDateString(evt.date || evt.dateDebut || evt.createdAt);
  const busy = isSaving || isUpdatingExternally;
  const sourceLabel = hasLinkedInvoice
    ? `📜 ${t('treasury.eventsLinkedInvoiceLabel')}`
    : isLegacyRevenue
      ? `📦 ${t('treasury.eventsLegacyArchiveLabel')}`
      : t('treasury.eventsManualInputLabel');

  const openEditMode = () => {
    setEditRecette(parseFloat(evt.montantRecette) || 0);
    setEditDepense(manualDepensesAmount || 0);
    setIsEditing(true);
  };

  const depenseTooltip = `${t('treasury.eventsCarpoolShort')}: ${fmtMoney(covoiturageAmount)} | ${t('treasury.eventsExtraShort')}: ${fmtMoney(manualDepensesAmount)}`;
  const displayedExtra = isEditing ? (parseFloat(editDepense) || 0) : manualDepensesAmount;

  return (
    <div className="border-b border-dashed border-stone-200 dark:border-stone-800 py-2 px-2 hover:bg-stone-100/50 dark:hover:bg-stone-800/40 rounded transition-colors">
      <div className="grid grid-cols-12 gap-2 items-center text-xs">
        <div className="col-span-2 font-semibold text-left text-stone-700 dark:text-stone-300">{eventDateStr}</div>

        <div className="col-span-3 text-left">
          <div className="font-bold text-stone-900 dark:text-stone-100 truncate" title={evt.titre}>{evt.titre}</div>
          <span className="text-[9px] font-bold uppercase text-[var(--finance-positive-text)]">{evt.type}</span>
        </div>

        <div className="col-span-2 text-left truncate text-stone-600 dark:text-stone-400" title={evt.lieu}>
          {evt.lieu ? `📍 ${formatLocationShort(evt, lieuxImportants)}` : '-'}
        </div>

        <div className="col-span-2 text-right flex flex-col justify-center items-end">
          {isEditing && !hasLinkedInvoice ? (
            <input
              type="number"
              min="0"
              step="0.01"
              value={editRecette}
              onChange={(e) => setEditRecette(e.target.value)}
              disabled={isSaving}
              className="w-16 text-right text-xs p-1 border border-[var(--finance-positive-border)] rounded outline-none"
            />
          ) : (
            <div className="font-bold text-[var(--finance-positive-text)]">{fmtMoney(totalRecettes)}</div>
          )}
          <span className="text-[9px] text-stone-500 block truncate" title={documentStatusLabel}>{sourceLabel}</span>
        </div>

        <div className="col-span-2 text-right flex flex-col justify-center items-end">
          {isEditing ? (
            <div className="flex items-center gap-1">
              <span className="text-[9px] text-stone-500">+{fmtMoney(covoiturageAmount, { decimals: 0 })}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={editDepense}
                onChange={(e) => setEditDepense(e.target.value)}
                disabled={isSaving}
                title={t('treasury.eventsExtraExpensesTitle')}
                className="w-16 text-right text-xs p-1 border border-[var(--finance-negative-border)] rounded outline-none"
              />
            </div>
          ) : (
            <div className="font-bold text-[var(--finance-negative-text)]">{fmtMoney(totalDepenses)}</div>
          )}
          <span className="text-[9px] text-stone-500 block truncate" title={depenseTooltip}>
            🚗 {fmtMoney(covoiturageAmount, { decimals: 0 })} | 📝 {fmtMoney(displayedExtra, { decimals: 0 })}
          </span>
        </div>

        <div className="col-span-1 flex flex-col items-center justify-center gap-1 font-extrabold">
          {!isEditing ? (
            <>
              <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] border ${soldeNet >= 0 ? 'bg-[var(--finance-positive-badge-bg)] border-[var(--finance-positive-border)] text-[var(--finance-positive-text)]' : 'bg-[var(--finance-negative-badge-bg)] border-[var(--finance-negative-border)] text-[var(--finance-negative-text)]'}`}>
                {fmtMoney(soldeNet, { signed: true, decimals: 0 })}
              </span>
              <button type="button" onClick={openEditMode} className="text-[9px] text-stone-500 hover:text-stone-800 underline cursor-pointer">
                {t('treasury.btnEdit')}
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={handleSave} disabled={busy} className="text-[9px] bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border border-[var(--finance-positive-border)] px-2 py-0.5 rounded hover:brightness-95 disabled:opacity-50">
                {busy ? '...' : 'OK'}
              </button>
              <button type="button" onClick={() => setIsEditing(false)} disabled={isSaving} className="text-[9px] text-stone-500 hover:text-stone-800 underline cursor-pointer">
                {t('common.cancel')}
              </button>
            </>
          )}
        </div>
      </div>

      <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} className="mt-1.5" />
    </div>
  );
}
