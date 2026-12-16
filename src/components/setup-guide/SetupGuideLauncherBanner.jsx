import React from 'react';
import { useTranslation } from '../LanguageContext';
import { useSetupGuideProgress } from '../../hooks/useSetupGuideProgress';

/**
 * Encart mis en valeur en tête de la modale « Guides » pour ouvrir le Guide complet
 * de mise en route (5 sous-onglets & liste de contrôle) et réafficher la carte d'accueil.
 */
export default function SetupGuideLauncherBanner({
  hasAccessConfig = false,
  groupId = null,
  uid = null,
  associationData = null,
  onOpenSetupGuide,
  onCloseLauncher
}) {
  const { t } = useTranslation();
  const {
    completedCount,
    totalCount,
    isHomeCardHidden,
    restoreHomeCard
  } = useSetupGuideProgress({ groupId, uid, associationData });

  if (!hasAccessConfig) return null;

  return (
    <div className="p-3.5 bg-cordel-bg border-2 border-encre-noire rounded-[6px_10px_7px_9px] shadow-[2.5px_2.5px_0px_0px_var(--color-encre-noire)] space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-xs font-black uppercase tracking-wide text-cordel-wood">
              📖 {t('setupGuide.launcherBannerTitle')}
            </h4>
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-[var(--color-cordel-vert)] text-white">
              {completedCount} / {totalCount}
            </span>
          </div>
          <p className="text-[11px] text-encre-noire/80 mt-1 leading-snug">
            {t('setupGuide.launcherBannerDesc')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onCloseLauncher) onCloseLauncher();
            if (onOpenSetupGuide) onOpenSetupGuide('carte');
          }}
          className="px-3.5 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 border-encre-noire theme-bg-ocre text-encre-noire hover:brightness-105 shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] cursor-pointer shrink-0 self-end sm:self-center"
        >
          {t('setupGuide.openGuideShortBtn')} →
        </button>
      </div>

      {isHomeCardHidden && (
        <div className="pt-1 border-t border-dashed border-encre-noire/25 flex justify-end">
          <button
            type="button"
            onClick={restoreHomeCard}
            className="text-[11px] font-black text-cordel-wood hover:underline cursor-pointer"
          >
            📌 {t('setupGuide.restoreHomeCardBtn')}
          </button>
        </div>
      )}
    </div>
  );
}
