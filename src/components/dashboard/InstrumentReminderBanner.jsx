import React from 'react';
import CordelButton from '../CordelButton';
import { XiloDrum } from '../XiloIcons';
import { useTranslation } from '../LanguageContext';
import { useTerminologie } from '../../hooks/useTerminologie';

/**
 * Bannière d'invitation pédagogique multi-univers sur le Dashboard
 * lorsqu'un nouveau membre n'a pas encore choisi son instrument de prédilection.
 */
export default function InstrumentReminderBanner({ onNavigateToView }) {
  const { t } = useTranslation();
  const { terminology } = useTerminologie();
  const groupTitle = terminology?.name || t('dashboard.instrumentReminder.defaultGroupTitle');

  return (
    <div className="w-full my-1 animate-fade-in select-none">
      <div className="bg-gradient-to-r from-amber-500/15 via-amber-400/20 to-orange-500/15 border-2 border-dashed border-cordel-wood/40 p-3.5 sm:p-4 rounded-lg shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-left">
        <div className="flex items-start gap-3 flex-1">
          <span className="p-2.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-cordel-wood border border-cordel-wood/40 shrink-0 shadow-sm mt-0.5 sm:mt-0">
            <XiloDrum size={26} />
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-heading font-bold text-xs uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
              <span>{groupTitle}</span>
              <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] px-2 py-0.2 rotate-1">
                {t('dashboard.instrumentReminder.trialBadge')}
              </span>
            </span>
            <p className="text-xs font-bold text-encre-noire leading-relaxed">
              🥁 {t('dashboard.instrumentReminder.prompt')}
            </p>
          </div>
        </div>

        <CordelButton
          variant="ocre"
          useExtremeBorder={true}
          onClick={() => onNavigateToView && onNavigateToView('profil')}
          className="w-full sm:w-auto text-xs py-2 px-4 font-black uppercase tracking-wider shrink-0 shadow-md hover:scale-105 transition-transform"
        >
          🎵 {t('dashboard.instrumentReminder.cta')}
        </CordelButton>
      </div>
    </div>
  );
}
