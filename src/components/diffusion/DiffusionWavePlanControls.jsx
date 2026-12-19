import React from 'react';
import { useTranslation } from '../LanguageContext';
import DiffusionWaveScopePanel from './DiffusionWaveScopePanel';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';
import { BATCH_SIZE_PRESETS, MIN_BATCH_SIZE, MAX_BATCH_SIZE } from '../../utils/diffusionWaveScheduleUtils';

const INACTIVE_BTN = 'border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)]';
const ACTIVE_VERT_BTN = 'border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)]';
const ACTIVE_OCRE_BTN = 'border-[var(--color-cordel-ocre)] bg-amber-50 text-[var(--color-cordel-ocre)]';

/**
 * Contrôles de paramétrage d'une vague planifiée : périmètre, taille de tranche (`20` défaut),
 * rythme ouvrable (`Mar–Jeu` / `Lun–Ven`), date/heure, modèle et template Brevo actif.
 */
export default function DiffusionWavePlanControls({
  planState,
  selectedCount = 0,
  filteredCount = 0,
  disabled = false
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3">
      <DiffusionWaveScopePanel
        scope={planState.scope}
        onScopeChange={planState.setScope}
        selectedCount={selectedCount}
        filteredCount={filteredCount}
        disabled={disabled}
      />

      <div className={`${DIFFUSION_PANEL_CLASS} grid grid-cols-1 sm:grid-cols-2 gap-3`}>
        <div className="flex flex-col gap-1.5">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveBatchSizeLabel')}</label>
          <div className="flex flex-wrap items-center gap-1.5">
            {BATCH_SIZE_PRESETS.map((size) => (
              <button
                key={size}
                type="button"
                disabled={disabled}
                onClick={() => planState.setBatchSize(size)}
                className={`px-2 py-1 rounded border text-[11px] font-extrabold cursor-pointer ${Number(planState.batchSize) === size ? ACTIVE_VERT_BTN : INACTIVE_BTN}`}
              >
                {size}
              </button>
            ))}
            <input
              type="number"
              min={MIN_BATCH_SIZE}
              max={MAX_BATCH_SIZE}
              value={planState.batchSize}
              disabled={disabled}
              onChange={(e) => planState.setBatchSize(Number(e.target.value))}
              aria-label={t('diffusion.crm.waveBatchSizeLabel')}
              className={`${DIFFUSION_INPUT_CLASS} !w-20 !py-1 font-bold`}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveCadenceLabel')}</label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => planState.setCadenceMode('tue_thu')}
              className={`px-2 py-1.5 rounded border text-[11px] font-extrabold cursor-pointer ${planState.cadenceMode === 'tue_thu' ? ACTIVE_OCRE_BTN : INACTIVE_BTN}`}
            >
              {t('diffusion.crm.waveCadenceTueThu')}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => planState.setCadenceMode('mon_fri')}
              className={`px-2 py-1.5 rounded border text-[11px] font-extrabold cursor-pointer ${planState.cadenceMode === 'mon_fri' ? ACTIVE_OCRE_BTN : INACTIVE_BTN}`}
            >
              {t('diffusion.crm.waveCadenceMonFri')}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveStartDateLabel')}</label>
          <input
            type="date"
            value={planState.startDate}
            disabled={disabled}
            onChange={(e) => planState.setStartDate(e.target.value)}
            className={DIFFUSION_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveSendTimeLabel')}</label>
          <input
            type="time"
            value={planState.sendTime}
            disabled={disabled}
            onChange={(e) => planState.setSendTime(e.target.value)}
            className={DIFFUSION_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveModalTemplateLabel')}</label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => planState.setModelKey('contact_1')}
              className={`px-2 py-1.5 rounded border text-[11px] font-extrabold cursor-pointer ${planState.modelKey === 'contact_1' ? ACTIVE_OCRE_BTN : INACTIVE_BTN}`}
            >
              {t('diffusion.crm.scheduledModel.contact_1')}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => planState.setModelKey('relance_2')}
              className={`px-2 py-1.5 rounded border text-[11px] font-extrabold cursor-pointer ${planState.modelKey === 'relance_2' ? ACTIVE_OCRE_BTN : INACTIVE_BTN}`}
            >
              {t('diffusion.crm.scheduledModel.relance_2')}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveBrevoTemplateLabel')}</label>
          <select
            value={planState.templateId}
            disabled={disabled || planState.loadingTemplates}
            onChange={(e) => planState.setTemplateId(e.target.value)}
            className={DIFFUSION_INPUT_CLASS}
          >
            <option value="">
              {planState.loadingTemplates ? t('diffusion.crm.campaignLoadingTemplates') : t('diffusion.crm.waveBrevoTemplateAuto')}
            </option>
            {planState.templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>#{tpl.id} — {tpl.name}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
