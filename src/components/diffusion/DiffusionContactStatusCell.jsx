import React from 'react';
import { useTranslation } from '../LanguageContext';
import {
  normalizeProspectStatus,
  normalizeScheduledSendStatus,
  normalizeScheduledSendModel,
  normalizeBrevoBlockReason
} from '../../utils/diffusionProspectUtils';
import { formatScheduledBadgeDate, formatScheduledBadgeTime } from '../../utils/diffusionWaveScheduleUtils';
import { PROSPECT_STATUS_UI } from './diffusionUiTokens';

/**
 * Cellule Voyant du tableau CRM Diffusion : pastille cliquable à cycle 4 états
 * + badge distinct « Programmé / Brouillon » avec infobulle et annulation unitaire.
 */
export default function DiffusionContactStatusCell({
  contact,
  readOnly = false,
  onCycleStatus,
  onClearSchedule
}) {
  const { t } = useTranslation();
  const prospectStatus = normalizeProspectStatus(contact.statut_prospection);
  const statusUi = PROSPECT_STATUS_UI[prospectStatus];
  const schedStatus = normalizeScheduledSendStatus(contact.envoi_programme_statut);
  const isPendingSchedule = schedStatus === 'programme_brevo' || schedStatus === 'brouillon_brevo';
  const schedDate = formatScheduledBadgeDate(contact.envoi_programme_date);
  const schedTime = formatScheduledBadgeTime(contact.envoi_programme_date);
  const schedModel = normalizeScheduledSendModel(contact.envoi_programme_modele);
  const blockReason = contact.ne_pas_relancer === true
    ? (normalizeBrevoBlockReason(contact.brevo_raison_blocage) || 'manual')
    : '';
  const schedModelLabel = schedModel
    ? t(`diffusion.crm.scheduledModel.${schedModel}`)
    : t('diffusion.crm.scheduledModel.custom');
  const schedTooltip = t('diffusion.crm.scheduledBadgeTooltip', {
    model: schedModelLabel,
    time: schedTime || '--:--',
    lot: contact.envoi_programme_lot || '-'
  });

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={readOnly || !onCycleStatus}
        onClick={() => onCycleStatus && onCycleStatus(contact)}
        title={t('diffusion.crm.prospectStatusCycleHint')}
        className={`inline-flex items-center gap-1.5 px-2 py-1 text-[9px] font-extrabold uppercase rounded-full border cursor-pointer disabled:cursor-default ${statusUi.badge}`}
      >
        <span className={`w-2 h-2 rounded-full ${statusUi.dot}`} aria-hidden="true" />
        <span>{t(`diffusion.crm.prospectStatus.${prospectStatus}`)}</span>
      </button>

      {isPendingSchedule && (
        <div className="inline-flex items-center gap-1">
          <span
            title={schedTooltip}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded border ${
              schedStatus === 'programme_brevo'
                ? 'bg-amber-50 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]'
                : 'bg-stone-100 text-stone-700 border-stone-400'
            }`}
          >
            <span aria-hidden="true">🕒</span>
            <span>
              {schedStatus === 'programme_brevo'
                ? t('diffusion.crm.scheduledBadge', { date: schedDate || '--' })
                : t('diffusion.crm.scheduledDraftBadge', { date: schedDate || '--' })}
            </span>
          </span>
          {!readOnly && onClearSchedule && (
            <button
              type="button"
              onClick={() => onClearSchedule(contact.id)}
              title={t('diffusion.crm.clearScheduleHint')}
              className="px-1 py-0.5 text-[9px] font-extrabold rounded border border-stone-300 text-stone-600 hover:text-[var(--color-cordel-rouge)] hover:border-[var(--color-cordel-rouge)] cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      )}
      {blockReason && (
        <span
          title={t(`diffusion.crm.blockReasonHint.${blockReason}`)}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded border bg-red-50 text-[var(--color-cordel-rouge)] border-[var(--color-cordel-rouge)] cursor-help"
        >
          <span aria-hidden="true">🚫</span>
          <span>{t(`diffusion.crm.blockReason.${blockReason}`)}</span>
        </span>
      )}
    </div>
  );
}
