import React from 'react';
import { useTranslation } from '../LanguageContext';
import { formatValidationTagDisplay } from '../../utils/studioValidationPolicyUtils';

/**
 * Barre synthétique affichée au-dessus du bouton « Soumettre pour validation »
 * résumant le circuit pair-à-pair actif (badges, mode, délai auto, salon Porte-Voix).
 */
export default function StudioValidationSummaryBar({
  validationConfig,
  tagsDisponibles = [],
  forumChannels = [],
  canManageConfig = false,
  onOpenSettings
}) {
  const { t } = useTranslation();
  const cfg = validationConfig || {};
  const reviewerTags = Array.isArray(cfg.reviewerTags) ? cfg.reviewerTags : [];
  const badgesText = reviewerTags.length > 0
    ? reviewerTags.map((tag) => formatValidationTagDisplay(tag, tagsDisponibles)).join(', ')
    : t('studioSocial.validationNoBadgeConfigured');

  const modeLabel = cfg.approvalMode === 'first_peer'
    ? t('studioSocial.validationModeFirstPeerShort')
    : t('studioSocial.validationModeUnanimityShort');

  const hours = Number(cfg.autoValidateHours ?? 48);
  const autoLabel = hours === 0
    ? t('studioSocial.validationAutoManualShort')
    : hours === 168
    ? t('studioSocial.validationAuto7dShort')
    : t('studioSocial.validationAutoHoursShort', { hours });

  const matchedChannel = forumChannels.find((c) => c.id === cfg.channelId);
  const channelLabel = matchedChannel?.name || t('studioSocial.validationAutoChannelName');

  return (
    <div className="w-full p-2.5 rounded border border-dashed border-cordel-master-dark/35 bg-cordel-bg-light text-left flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
          🤝 {t('studioSocial.validationSummaryTitle')}
        </span>
        {canManageConfig && typeof onOpenSettings === 'function' && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-[10px] font-extrabold px-2 py-0.5 rounded border border-encre-noire bg-white hover:bg-cordel-bg text-cordel-wood cursor-pointer shadow-2xs shrink-0"
          >
            ⚙️ {t('studioSocial.validationConfigureBtn')}
          </button>
        )}
      </div>

      <p className="text-[10.5px] leading-snug text-encre-noire/90 font-semibold">
        <span>🏷️ {badgesText}</span>
        <span> • </span>
        <span>{modeLabel}</span>
        <span> • </span>
        <span>⏳ {autoLabel}</span>
        <span> • </span>
        <span>📁 {channelLabel}</span>
      </p>
    </div>
  );
}
