import React from 'react';
import { useTranslation } from '../LanguageContext';
import { useSetupGuideProgress } from '../../hooks/useSetupGuideProgress';
import {
  openAdminSetupGuide,
  openOnboardingWizardGlobal
} from '../../config/setup-guide';

/**
 * Carte d'accueil dédiée aux responsables ayant accès à la Configuration.
 * Affiche la jauge partagée du Bureau (`X / 12`), les boutons d'accès direct
 * au Guide complet et à l'Assistant rapide, ainsi qu'un masquage personnel réversible.
 */
export default function AdminSetupHomeCard({
  hasAccessConfig = false,
  groupId,
  uid,
  associationData
}) {
  const { t } = useTranslation();
  const {
    completedCount,
    totalCount,
    progressPercent,
    isHomeCardHidden,
    hideHomeCard
  } = useSetupGuideProgress({ groupId, uid, associationData });

  // Étanchéité stricte : jamais visible pour un adhérent sans droit Configuration
  if (!hasAccessConfig || isHomeCardHidden) return null;

  const isComplete = completedCount >= totalCount;

  return (
    <section
      aria-label={t('setupGuide.homeCardTitle')}
      className="bg-cordel-card-bg text-encre-noire border-2 border-encre-noire rounded-[8px_13px_9px_12px] shadow-[3px_3px_0px_0px_var(--color-encre-noire)] p-3.5 sm:p-4 select-none"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
              <span>🚀</span>
              <span className="truncate">{t('setupGuide.homeCardTitle')}</span>
            </h2>
            <button
              type="button"
              onClick={hideHomeCard}
              title={t('setupGuide.hideCardTooltip')}
              aria-label={t('setupGuide.hideCardBtn')}
              className="md:hidden px-2 py-0.5 text-[10px] font-bold text-encre-noire/70 hover:text-encre-noire border border-encre-noire/30 rounded cursor-pointer shrink-0"
            >
              ✕ {t('setupGuide.hideCardBtn')}
            </button>
          </div>

          <p className="text-[11px] sm:text-xs text-encre-noire/80 font-medium leading-snug">
            {t('setupGuide.homeCardSubtitle')}
          </p>

          <div className="pt-1 space-y-1">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-black uppercase tracking-wide">
              <span className={isComplete ? 'text-[var(--color-cordel-vert)]' : 'text-cordel-wood'}>
                {t('setupGuide.progressLabel', {
                  done: completedCount,
                  total: totalCount
                })}
              </span>
              <span className="text-encre-noire/80">{progressPercent}%</span>
            </div>
            <div className="w-full h-2.5 bg-cordel-bg-light border border-encre-noire/60 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  isComplete ? 'bg-[var(--color-cordel-vert)]' : 'bg-[var(--color-cordel-ocre)]'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openAdminSetupGuide('carte')}
            className="px-3.5 py-2 text-[11px] font-black uppercase tracking-wider rounded-[5px_8px_6px_7px] border-2 border-encre-noire theme-bg-ocre text-encre-noire hover:brightness-105 shadow-[2px_2px_0px_0px_var(--color-encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer transition-all"
          >
            📖 {t('setupGuide.openGuideBtn')}
          </button>

          <button
            type="button"
            onClick={openOnboardingWizardGlobal}
            className="px-3 py-2 text-[11px] font-black uppercase tracking-wider rounded-[5px_8px_6px_7px] border-2 border-encre-noire bg-cordel-bg-light text-encre-noire hover:bg-cordel-bg shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer transition-all"
          >
            ⚡ {t('setupGuide.quickWizardBtn')}
          </button>

          <button
            type="button"
            onClick={hideHomeCard}
            title={t('setupGuide.hideCardTooltip')}
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-2 text-[10px] font-bold text-encre-noire/70 hover:text-encre-noire border border-dashed border-encre-noire/35 hover:border-encre-noire rounded cursor-pointer transition-colors"
          >
            ✕ {t('setupGuide.hideCardBtn')}
          </button>
        </div>
      </div>
    </section>
  );
}
