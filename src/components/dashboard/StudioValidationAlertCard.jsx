import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloMegaphone } from '../XiloIcons';
import { useTranslation } from '../LanguageContext';

/**
 * Carte d'alerte d'accueil (`WidgetValidations`) affichée exclusivement aux porteurs
 * du badge configuré qui n'ont pas encore validé une publication Studio Social en attente.
 */
export default function StudioValidationAlertCard({ thread, dateLocale = 'fr-FR', onOpenThread }) {
  const { t } = useTranslation();
  const vd = thread?.validationData || {};
  const title = vd.eventTitre || thread?.titre || t('studioSocial.freePublicationDefaultTitle');
  const author = vd.redacteurNom || t('commsUi.roleMember');
  const autoFormatted = vd.autoValidateAt
    ? new Date(vd.autoValidateAt).toLocaleString(dateLocale, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';

  return (
    <CordelCard
      variant="ocre"
      useExtremeBorder={true}
      className="py-3 px-4 relative overflow-hidden bg-cordel-bg text-left border-l-4 border-l-[var(--color-cordel-ocre)] shadow-md"
    >
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-black text-[var(--color-cordel-ocre)] uppercase tracking-wider select-none mb-1">
            <XiloMegaphone size={12} className="text-[var(--color-cordel-ocre)]" />
            <span>{t('studioSocial.widgetValidationBadgeLabel')}</span>
          </div>

          <h4 className="font-extrabold text-sm text-encre-noire truncate">
            {title}
          </h4>

          <p className="text-xs font-semibold leading-relaxed mt-1 text-encre-noire/90">
            {t('studioSocial.widgetValidationDetail', { author })}
            {autoFormatted && ` • ⏳ ${t('studioSocial.widgetValidationAutoShort', { date: autoFormatted })}`}
          </p>
        </div>

        <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)] bg-amber-50 rotate-[2deg] px-1 py-0.5 shrink-0 animate-pulse">
          {t('commsUi.threadBadgePending')}
        </span>
      </div>

      <div className="mt-3 pt-2.5 border-t border-dashed border-cordel-wood/30 flex justify-end select-none">
        <CordelButton
          type="button"
          variant="vert"
          useExtremeBorder={true}
          onClick={() => onOpenThread && onOpenThread(thread.id)}
          className="text-xs py-2 px-4 font-black uppercase tracking-wider flex items-center gap-2 shadow-sm hover:scale-[1.02] transition-transform"
        >
          <span>📣 {t('studioSocial.widgetValidationOpenBtn')}</span>
          <span className="text-sm font-bold">→</span>
        </CordelButton>
      </div>
    </CordelCard>
  );
}
