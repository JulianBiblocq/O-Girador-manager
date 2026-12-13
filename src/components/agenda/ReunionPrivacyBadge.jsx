import React from 'react';
import { useTranslation } from '../LanguageContext';
import { resolveReunionPrivacyConfig, getTargetGroupDisplayName } from '../../utils/reunionPrivacyUtils';

/**
 * Badge visuel indiquant le statut de confidentialité d'une réunion
 * (Huis clos, Demi-huis clos, Transparente ou Publique).
 */
export default function ReunionPrivacyBadge({ event, tagsDisponibles = [], showPublic = false, className = '' }) {
  const { t } = useTranslation();
  if (!event || event.type !== 'reunion') return null;

  const { targetGroup, reunionPrivacyMode, hideAgendaFromNonTarget } = resolveReunionPrivacyConfig(event);
  const groupLabel = getTargetGroupDisplayName(targetGroup, tagsDisponibles, false);

  if (reunionPrivacyMode === 'huis_clos') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[8.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-cordel-wood text-white border border-encre-noire shadow-2xs select-none ${className}`}
        title={t('lot2.reunionModal.privacyHuisClosTitle', { group: groupLabel })}
      >
        🔒 {t('lot2.reunionModal.privacyHuisClosBadge', { group: groupLabel })}
      </span>
    );
  }

  if (reunionPrivacyMode === 'transparent' && hideAgendaFromNonTarget) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[8.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-500 select-none ${className}`}
        title={t('lot2.reunionModal.privacySemiTitle', { group: groupLabel })}
      >
        🛡️ {t('lot2.reunionModal.privacySemiBadge', { group: groupLabel })}
      </span>
    );
  }

  if (reunionPrivacyMode === 'transparent' || targetGroup !== 'all') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[8.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-400 select-none ${className}`}
        title={t('lot2.reunionModal.privacyTransparentTitle', { group: groupLabel })}
      >
        🏛️ {groupLabel}
      </span>
    );
  }

  if (showPublic) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[8.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]/40 select-none ${className}`}
      >
        🌍 {t('lot2.reunionModal.privacyPublicBadge')}
      </span>
    );
  }

  return null;
}
