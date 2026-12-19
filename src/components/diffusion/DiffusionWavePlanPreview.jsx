import React from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';
import DiffusionModalHelpNotes from './DiffusionModalHelpNotes';

/**
 * Aperçu des tranches numérotées (immédiates et différées par `mois_cible`) avec export CSV
 * par lot et écran de confirmation récapitulatif obligatoire avant `create_scheduled`.
 */
export default function DiffusionWavePlanPreview({
  wavePlan,
  confirmScheduleOpen = false,
  modelLabel = '',
  templateName = '',
  executing = false,
  onExportLotCsv,
  onCancelConfirm,
  onConfirmSchedule
}) {
  const { t } = useTranslation();
  const lots = wavePlan?.lots || [];

  if (lots.length === 0) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="p-3 rounded border border-dashed border-stone-300 text-center text-xs font-bold text-stone-600">
          {t('diffusion.crm.waveModalEmpty')}
        </div>
        <DiffusionModalHelpNotes />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-2`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase text-stone-700">
            🗓️ {t('diffusion.crm.wavePreviewTitle', { lots: lots.length, total: wavePlan.totalContacts })}
          </span>
          {wavePlan.deferredCount > 0 && (
            <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded-full bg-amber-50 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]">
              {t('diffusion.crm.wavePreviewDeferredCount', { count: wavePlan.deferredCount })}
            </span>
          )}
        </div>

        <div className="max-h-48 overflow-y-auto divide-y divide-stone-200 border border-stone-200 rounded">
          {lots.map((lot) => (
            <div key={`${lot.lotKey}-${lot.globalIndex}`} className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 text-xs bg-cordel-card-bg">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-black text-[var(--encre-noire)]">#{lot.globalIndex}</span>
                <span className="font-bold text-stone-700">🕒 {lot.label}</span>
                <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded bg-emerald-50 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]">
                  {t('diffusion.crm.waveLotContactsCount', { count: lot.contacts.length })}
                </span>
                {lot.isDeferred && lot.targetMonth && (
                  <span className="px-1.5 py-0.5 text-[10px] font-extrabold uppercase rounded bg-amber-50 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]">
                    📅 {t('diffusion.crm.waveLotDeferredBadge', { month: t(`diffusion.crm.months.${lot.targetMonth}`) })}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={executing}
                onClick={() => onExportLotCsv && onExportLotCsv(lot)}
                className="text-[10px] font-extrabold uppercase text-[var(--color-cordel-vert)] hover:underline cursor-pointer disabled:opacity-50"
              >
                📥 CSV
              </button>
            </div>
          ))}
        </div>
        <p className="text-[10px] text-stone-600">{t('diffusion.crm.waveScheduleRuleHint')}</p>
      </div>

      {confirmScheduleOpen && (
        <div className="p-3 rounded-lg border-2 border-[var(--color-cordel-ocre)] bg-amber-50 flex flex-col gap-2">
          <div className="text-xs font-black text-[var(--color-cordel-ocre)]">
            ⚠️ {t('diffusion.crm.waveConfirmScheduleTitle')}
          </div>
          <p className="text-xs font-semibold text-[var(--encre-noire)]">
            {t('diffusion.crm.waveConfirmScheduleBody', {
              total: wavePlan.totalContacts,
              lots: lots.length,
              model: templateName ? `${modelLabel} (${templateName})` : modelLabel
            })}
          </p>
          <ul className="text-[11px] text-stone-700 list-disc pl-4 space-y-0.5 max-h-28 overflow-y-auto">
            {lots.map((lot) => (
              <li key={`confirm-${lot.lotKey}-${lot.globalIndex}`}>
                <strong>{lot.label}</strong> — {t('diffusion.crm.waveLotContactsCount', { count: lot.contacts.length })}
                {lot.isDeferred && lot.targetMonth ? ` (${t('diffusion.crm.waveLotDeferredBadge', { month: t(`diffusion.crm.months.${lot.targetMonth}`) })})` : ''}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <CordelButton type="button" variant="default" disabled={executing} onClick={onCancelConfirm} className="text-xs">
              {t('diffusion.common.cancel')}
            </CordelButton>
            <CordelButton type="button" variant="vert" disabled={executing} onClick={onConfirmSchedule} className="text-xs font-extrabold">
              {executing ? t('diffusion.crm.waveModalPreparing') : t('diffusion.crm.waveConfirmScheduleBtn')}
            </CordelButton>
          </div>
        </div>
      )}
      <DiffusionModalHelpNotes />
    </div>
  );
}
