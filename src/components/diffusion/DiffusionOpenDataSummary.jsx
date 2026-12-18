import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';

/**
 * Bilan visuel avant écriture de l'import Open Data : compteurs nouveaux/doublons/e-mails,
 * alertes de troncature ou Mode Démo et sélecteur de stratégie de dédoublonnage.
 */
export default function DiffusionOpenDataSummary({
  parsed,
  fetchMeta,
  duplicateMode,
  onDuplicateModeChange,
  mergeableCount
}) {
  const { t } = useTranslation();
  const withEmailCount = Math.max(0, parsed.totalRows - parsed.withoutEmailCount);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <div className="p-2 rounded border border-emerald-300 bg-emerald-50">
          <div className="text-base font-black text-[var(--color-cordel-vert)]">{parsed.validNew.length}</div>
          <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.importStatNew')}</div>
        </div>
        <div className="p-2 rounded border border-amber-300 bg-amber-50">
          <div className="text-base font-black text-[var(--color-cordel-ocre)]">{parsed.duplicates.length}</div>
          <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.importStatDuplicates')}</div>
        </div>
        <div className="p-2 rounded border border-stone-300 bg-cordel-card-bg">
          <div className="text-base font-black text-[var(--encre-noire)]">{withEmailCount}</div>
          <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.openDataStatWithEmail')}</div>
        </div>
        <div className="p-2 rounded border border-stone-300 bg-cordel-card-bg">
          <div className="text-base font-black text-stone-600">{parsed.withoutEmailCount}</div>
          <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.openDataStatWithoutEmail')}</div>
        </div>
      </div>

      {fetchMeta?.truncated && (
        <p className="text-[11px] font-semibold text-[var(--color-cordel-ocre)] bg-amber-50 border border-amber-200 rounded p-2">
          ⚠️ {t('diffusion.crm.openDataTruncatedNotice', { total: fetchMeta.totalAvailable })}
        </p>
      )}
      {fetchMeta?.demo && (
        <p className="text-[11px] font-semibold text-[var(--color-cordel-vert)] bg-emerald-50 border border-emerald-200 rounded p-2">
          ℹ️ {t('diffusion.crm.openDataDemoNotice')}
        </p>
      )}

      {parsed.duplicates.length > 0 && (
        <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-1.5 text-xs`}>
          <span className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.importDuplicatePolicyLabel')}</span>
          <label className="flex items-center gap-2 cursor-pointer font-semibold">
            <input
              type="radio"
              name="openDataDup"
              value="skip"
              checked={duplicateMode === 'skip'}
              onChange={() => onDuplicateModeChange('skip')}
            />
            <span>{t('diffusion.crm.importDuplicateSkip')}</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-semibold">
            <input
              type="radio"
              name="openDataDup"
              value="merge"
              checked={duplicateMode === 'merge'}
              onChange={() => onDuplicateModeChange('merge')}
            />
            <span>{t('diffusion.crm.importDuplicateMerge', { count: mergeableCount })}</span>
          </label>
        </div>
      )}
    </div>
  );
}
