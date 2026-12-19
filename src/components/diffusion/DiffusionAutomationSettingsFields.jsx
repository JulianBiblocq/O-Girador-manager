import React from 'react';
import { useTranslation } from '../LanguageContext';
import DiffusionModalHelpNotes from './DiffusionModalHelpNotes';
import {
  DIFFUSION_INPUT_CLASS,
  DIFFUSION_LABEL_CLASS,
  DIFFUSION_PANEL_CLASS
} from './diffusionUiTokens';
import {
  MIN_FOLLOWUP_DELAY_DAYS,
  MAX_FOLLOWUP_DELAY_DAYS,
  MIN_DAILY_QUOTA_WARN,
  MAX_DAILY_QUOTA_WARN
} from '../../utils/diffusionFollowUpUtils';

const INACTIVE_BTN = 'border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)]';
const ACTIVE_OCRE_BTN = 'border-[var(--color-cordel-ocre)] bg-amber-50 text-[var(--color-cordel-ocre)]';

/**
 * Champs contrôlés de la modale de réglages automatiques Diffusion
 * (relances configurables, synchro quotidienne Brevo et seuil de cumul quotidien).
 */
export default function DiffusionAutomationSettingsFields({
  form,
  onPatch,
  templates = [],
  loadingTemplates = false,
  disabled = false
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-3`}>
        <label className="flex items-center gap-2 text-xs font-bold text-[var(--encre-noire)] cursor-pointer">
          <input
            type="checkbox"
            checked={form.diffusionFollowUpEnabled}
            disabled={disabled}
            onChange={(e) => onPatch({ diffusionFollowUpEnabled: e.target.checked })}
            className="accent-[var(--color-cordel-vert)] cursor-pointer"
          />
          <span>{t('diffusion.crm.automationFollowUpEnabledLabel')}</span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.automationDelayDaysLabel')}</label>
            <input
              type="number"
              min={MIN_FOLLOWUP_DELAY_DAYS}
              max={MAX_FOLLOWUP_DELAY_DAYS}
              value={form.diffusionFollowUpDelayDays}
              disabled={disabled || !form.diffusionFollowUpEnabled}
              onChange={(e) => onPatch({ diffusionFollowUpDelayDays: Number(e.target.value) })}
              className={DIFFUSION_INPUT_CLASS}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.automationDayModeLabel')}</label>
            <div className="grid grid-cols-2 gap-1.5">
              {['business', 'calendar'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={disabled || !form.diffusionFollowUpEnabled}
                  onClick={() => onPatch({ diffusionFollowUpDayMode: mode })}
                  className={`px-2 py-1.5 rounded border text-[11px] font-extrabold cursor-pointer ${form.diffusionFollowUpDayMode === mode ? ACTIVE_OCRE_BTN : INACTIVE_BTN}`}
                >
                  {t(`diffusion.crm.dayMode.${mode}`)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.automationTemplateLabel')}</label>
          <select
            value={form.diffusionFollowUpTemplateId}
            disabled={disabled || loadingTemplates}
            onChange={(e) => onPatch({ diffusionFollowUpTemplateId: e.target.value })}
            className={DIFFUSION_INPUT_CLASS}
          >
            <option value="">
              {loadingTemplates ? t('diffusion.crm.campaignLoadingTemplates') : t('diffusion.crm.automationTemplateNone')}
            </option>
            {templates.map((tpl) => (
              <option key={tpl.id} value={String(tpl.id)}>#{tpl.id} — {tpl.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-3`}>
        <label className="flex items-center gap-2 text-xs font-bold text-[var(--encre-noire)] cursor-pointer">
          <input
            type="checkbox"
            checked={form.diffusionAutoSyncBrevoEnabled}
            disabled={disabled}
            onChange={(e) => onPatch({ diffusionAutoSyncBrevoEnabled: e.target.checked })}
            className="accent-[var(--color-cordel-vert)] cursor-pointer"
          />
          <span>{t('diffusion.crm.automationAutoSyncLabel')}</span>
        </label>

        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.automationDailyQuotaLabel')}</label>
          <input
            type="number"
            min={MIN_DAILY_QUOTA_WARN}
            max={MAX_DAILY_QUOTA_WARN}
            value={form.diffusionDailyQuotaWarnThreshold}
            disabled={disabled}
            onChange={(e) => onPatch({ diffusionDailyQuotaWarnThreshold: Number(e.target.value) })}
            className={`${DIFFUSION_INPUT_CLASS} !w-36 font-bold`}
          />
          <p className="text-[10px] text-stone-600">{t('diffusion.crm.automationDailyQuotaHint')}</p>
        </div>
      </div>
      <DiffusionModalHelpNotes />
    </>
  );
}
