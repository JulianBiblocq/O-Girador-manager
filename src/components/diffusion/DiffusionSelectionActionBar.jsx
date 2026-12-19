import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS } from './diffusionUiTokens';

/**
 * Barre contextuelle compacte affichée dès que `selectedCount > 0` dans le carnet CRM Diffusion :
 * compteur, désélection, préparation par tranches et menu d'actions groupées.
 */
export default function DiffusionSelectionActionBar({
  selectedCount = 0,
  onClearSelection,
  onOpenWaves,
  onApplyBulkAction
}) {
  const { t } = useTranslation();
  const [bulkAction, setBulkAction] = useState('');
  const [applying, setApplying] = useState(false);

  if (selectedCount <= 0) return null;

  const handleApply = async () => {
    if (!bulkAction || !onApplyBulkAction || applying) return;
    setApplying(true);
    try {
      const ok = await onApplyBulkAction(bulkAction);
      if (ok) setBulkAction('');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-amber-300 bg-amber-50/70 -mx-3.5 -mb-3.5 px-3.5 py-2.5 rounded-b-lg">
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-2 py-0.5 text-[11px] font-black uppercase rounded-full bg-[var(--color-cordel-ocre)] text-white">
          {t('diffusion.crm.selectionCountBadge', { count: selectedCount })}
        </span>
        <button
          type="button"
          onClick={onClearSelection}
          className="px-2 py-1 text-[10px] font-extrabold uppercase rounded border border-stone-300 bg-cordel-card-bg text-stone-700 hover:border-stone-500 cursor-pointer"
        >
          ✕ {t('diffusion.crm.btnClearSelection')}
        </button>
        <button
          type="button"
          onClick={onOpenWaves}
          className="px-2.5 py-1 text-[11px] font-extrabold uppercase rounded border border-[var(--color-cordel-vert)] bg-[var(--color-cordel-vert)] text-white hover:brightness-95 cursor-pointer"
        >
          📦 {t('diffusion.crm.btnPrepareSelectedBatches')}
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <select
          value={bulkAction}
          onChange={(e) => setBulkAction(e.target.value)}
          disabled={applying}
          aria-label={t('diffusion.crm.bulkActionLabel')}
          className={`${DIFFUSION_INPUT_CLASS} !w-auto !py-1 text-[11px] font-bold`}
        >
          <option value="">{t('diffusion.crm.bulkActionPlaceholder')}</option>
          <option value="contact_1">{t('diffusion.crm.bulkMarkContact1')}</option>
          <option value="relance_2">{t('diffusion.crm.bulkMarkRelance2')}</option>
          <option value="interesse_n1">{t('diffusion.crm.bulkMarkInterestedN1')}</option>
          <option value="clear_schedule">{t('diffusion.crm.bulkClearSchedule')}</option>
        </select>
        <button
          type="button"
          onClick={handleApply}
          disabled={!bulkAction || applying}
          className="px-2.5 py-1 text-[10px] font-extrabold uppercase rounded border border-[var(--color-cordel-ocre)] bg-cordel-card-bg text-[var(--color-cordel-ocre)] hover:bg-amber-100 cursor-pointer disabled:opacity-45"
        >
          {t('diffusion.crm.bulkApplyBtn')}
        </button>
      </div>
    </div>
  );
}
