import React, { useEffect, useRef } from 'react';
import { useViewSimulator } from '../../context/ViewSimulatorContext';
import { useTranslation } from '../LanguageContext';

/**
 * Bannière d'alerte persistante (Mode Test / Impersonation).
 * Publie sa hauteur dans `--og-sim-banner-h` afin qu'aucun tiroir ou overlay ne la recouvre.
 */
export default function SimulationBanner() {
  const { t } = useTranslation();
  const { isSimulating, simulationTarget, effectiveProfile, stopSimulation } = useViewSimulator();
  const bannerRef = useRef(null);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const syncHeight = () => {
      const h = isSimulating && bannerRef.current ? bannerRef.current.offsetHeight : 0;
      document.documentElement.style.setProperty('--og-sim-banner-h', `${h}px`);
    };
    syncHeight();
    window.addEventListener('resize', syncHeight);
    return () => {
      window.removeEventListener('resize', syncHeight);
      document.documentElement.style.setProperty('--og-sim-banner-h', '0px');
    };
  }, [isSimulating, simulationTarget]);

  if (!isSimulating || !simulationTarget) {
    return null;
  }

  // Formatage des détails des badges simulés
  const tagsSummary = effectiveProfile?.tags && effectiveProfile.tags.length > 0
    ? effectiveProfile.tags.map(tag => (typeof tag === 'string' ? tag : (tag.nomM || tag.name || tag.id))).join(', ')
    : t('lot9Ui.simBannerNoBadge');

  return (
    <div ref={bannerRef} className="shrink-0 z-[105] w-full bg-amber-100 border-b-2 border-amber-900 text-amber-950 px-3.5 py-2 shadow-md flex items-center justify-between gap-3 select-none animate-fadeIn">
      {/* Informations sur la vue simulée */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span className="text-base shrink-0 animate-pulse" title={t('lot9Ui.simBannerActiveTitle')}>
          👁️
        </span>
        <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-1.5 font-black text-xs uppercase tracking-wide truncate">
            <span>{t('lot9Ui.simBannerActivePrefix')}</span>
            <span className="underline decoration-amber-800 decoration-2">
              {simulationTarget.label || t('lot9Ui.simBannerSimulatedView')}
            </span>
          </div>
          <div className="text-[10px] font-bold text-amber-900/80 flex items-center gap-1.5 flex-wrap">
            <span className="px-1.5 py-0.2 rounded bg-amber-200/80 border border-amber-700/40">
              {t('lot9Ui.simBannerRoleLabel')} {effectiveProfile?.role || 'membre'}
            </span>
            <span className="px-1.5 py-0.2 rounded bg-amber-200/80 border border-amber-700/40 truncate max-w-xs">
              🏷️ {tagsSummary}
            </span>
            <span className="hidden md:inline italic opacity-85 text-[9px]">
              {t('lot9Ui.simBannerMemoryOnly')}
            </span>
          </div>
        </div>
      </div>

      {/* Bouton pour quitter la simulation */}
      <button
        type="button"
        onClick={stopSimulation}
        className="px-3 py-1 bg-cordel-wood text-cordel-bg-light border-2 border-encre-noire rounded-[4px_7px_5px_6px] shadow-[2px_2px_0px_0px_#181716] hover:brightness-110 active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer text-xs font-black uppercase tracking-wider shrink-0 transition-transform flex items-center gap-1.5"
        title={t('lot9Ui.simBannerExitTooltip')}
      >
        <span>✕</span>
        <span className="hidden sm:inline">{t('lot9Ui.simBannerExitFull')}</span>
        <span className="sm:hidden">{t('lot9Ui.simBannerExitShort')}</span>
      </button>
    </div>
  );
}
