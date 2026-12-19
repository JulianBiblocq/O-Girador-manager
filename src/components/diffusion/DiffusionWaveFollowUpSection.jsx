import React from 'react';
import { useTranslation } from '../LanguageContext';
import {
  DIFFUSION_INPUT_CLASS,
  DIFFUSION_LABEL_CLASS,
  DIFFUSION_PANEL_CLASS
} from './diffusionUiTokens';
import {
  MIN_FOLLOWUP_DELAY_DAYS,
  MAX_FOLLOWUP_DELAY_DAYS
} from '../../utils/diffusionFollowUpUtils';
import { formatScheduledBadgeDate } from '../../utils/diffusionWaveScheduleUtils';

const INACTIVE_BTN = 'border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)]';
const ACTIVE_OCRE_BTN = 'border-[var(--color-cordel-ocre)] bg-amber-50 text-[var(--color-cordel-ocre)]';

/**
 * Section dédiée de la modale de vagues : surcharge du rappel de relance (`contact_1`)
 * et bandeau non bloquant d'alerte de cumul quotidien au-dessus du seuil configuré.
 */
export default function DiffusionWaveFollowUpSection({ planState, disabled = false }) {
  const { t } = useTranslation();
  const isFirstContact = planState.modelKey === 'contact_1';
  const warnings = planState.dailyQuotaWarnings || [];

  return (
    <div className="flex flex-col gap-2.5">
      {isFirstContact && (
        <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-2.5`}>
          <label className="flex items-center gap-2 text-xs font-bold text-[var(--encre-noire)] cursor-pointer">
            <input
              type="checkbox"
              checked={planState.planFollowUp}
              disabled={disabled}
              onChange={(e) => planState.setPlanFollowUp(e.target.checked)}
              className="accent-[var(--color-cordel-vert)] cursor-pointer"
            />
            <span>🔔 {t('diffusion.crm.wavePlanFollowUpToggle')}</span>
          </label>

          {planState.planFollowUp && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.automationDelayDaysLabel')}</label>
                <input
                  type="number"
                  min={MIN_FOLLOWUP_DELAY_DAYS}
                  max={MAX_FOLLOWUP_DELAY_DAYS}
                  value={planState.followUpDelayDays}
                  disabled={disabled}
                  onChange={(e) => planState.setFollowUpDelayDays(Number(e.target.value))}
                  className={DIFFUSION_INPUT_CLASS}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.automationDayModeLabel')}</label>
                <div className="grid grid-cols-2 gap-1">
                  {['business', 'calendar'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      disabled={disabled}
                      onClick={() => planState.setFollowUpDayMode(mode)}
                      className={`px-1.5 py-1.5 rounded border text-[10px] font-extrabold cursor-pointer ${planState.followUpDayMode === mode ? ACTIVE_OCRE_BTN : INACTIVE_BTN}`}
                    >
                      {t(`diffusion.crm.dayMode.${mode}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveFollowUpTemplateLabel')}</label>
                <select
                  value={planState.followUpTemplateId}
                  disabled={disabled || planState.loadingTemplates}
                  onChange={(e) => planState.setFollowUpTemplateId(e.target.value)}
                  className={DIFFUSION_INPUT_CLASS}
                >
                  <option value="">{t('diffusion.crm.automationTemplateNone')}</option>
                  {(planState.templates || []).map((tpl) => (
                    <option key={tpl.id} value={String(tpl.id)}>#{tpl.id} — {tpl.name}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="p-2.5 rounded-lg border border-[var(--color-cordel-ocre)] bg-amber-50 flex flex-col gap-1">
          <div className="text-[11px] font-black text-[var(--color-cordel-ocre)]">
            ⚠️ {t('diffusion.crm.dailyQuotaWarningTitle', { threshold: planState.dailyQuotaWarnThreshold })}
          </div>
          <ul className="text-[11px] text-stone-800 list-disc pl-4 space-y-0.5">
            {warnings.map((w) => (
              <li key={w.dateIso}>
                {t('diffusion.crm.dailyQuotaWarningItem', {
                  date: formatScheduledBadgeDate(w.dateIso) || w.dateIso,
                  total: w.totalCount,
                  existing: w.existingCount,
                  planned: w.plannedCount
                })}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
