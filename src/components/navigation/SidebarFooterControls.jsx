import React from 'react';
import { XiloConsole, XiloSignOut } from '../XiloIcons';
import { openGuidedToursLauncher } from '../../hooks/useMultiStepTour';
import { forceUpdateAndClearCache } from '../../utils/pwaUtils';
import ViewSimulatorSelector from './ViewSimulatorSelector';
import LanguageToggle from '../common/LanguageToggle';

const NEUTRAL_BTN_CLASS =
  'py-1.5 px-2 text-[11px] leading-tight font-black uppercase tracking-wide border-2 border-encre-noire/35 hover:border-encre-noire bg-cordel-bg-light hover:bg-white text-encre-noire rounded-[6px_9px_5px_8px] shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1';

/**
 * Pied de barre latérale structuré en 4 rangées Cordel compactes (Desktop & Tiroir Mobile) :
 * 1. Guides & Feedback (toujours visibles pour tous les membres, même en simulation)
 * 2. Simulateur de vue (Mestre / Super-Admin réel uniquement)
 * 3. Administration technique (Système & Interv.)
 * 4. Déconnexion & Version PWA
 */
export default function SidebarFooterControls({
  canUseViewSimulator = false,
  isSystemOrSuperAdminOrMestre = false,
  isSuperAdmin = false,
  currentTab,
  hasPendingMembers = false,
  pendingCount = 0,
  breakGlassActive = false,
  onToggleBreakGlass,
  onNavigateToPole,
  onNavigateToTab,
  onOpenFeedback,
  onSignOut,
  onCloseDrawer,
  showLanguageToggle = false,
  t
}) {
  const showBothAdminButtons = Boolean(isSystemOrSuperAdminOrMestre && isSuperAdmin);
  const colSpanClass = showBothAdminButtons ? 'col-span-1' : 'col-span-2';
  const systemAdminTone = currentTab === 'system-admin'
    ? 'theme-bg-ocre text-encre-noire'
    : hasPendingMembers
    ? 'bg-amber-100 text-encre-noire border-amber-600 animate-pulse'
    : 'bg-cordel-bg-light text-encre-noire hover:bg-white';
  const systemAdminTitle = hasPendingMembers
    ? t('shellUi.pendingMembersTooltip', { count: pendingCount })
    : t('poles.tabSystemAdmin');

  const handleActionAndClose = (callback) => () => {
    if (callback) callback();
    if (onCloseDrawer) onCloseDrawer();
  };

  const handleOpenSystemAdmin = handleActionAndClose(() => {
    if (onNavigateToPole) onNavigateToPole(null);
    if (onNavigateToTab) onNavigateToTab('system-admin');
  });

  return (
    <div className="flex flex-col items-center gap-1.5 w-full mt-2 pt-2.5 border-t border-dashed border-cordel-master-dark/20 shrink-0 select-none">
      {/* Rangée 1 : Aide & Retours (visible par tous les membres) */}
      <div className="grid grid-cols-2 gap-1.5 w-full">
        <button
          type="button"
          data-tour="sidebar-guided-tours-btn"
          onClick={handleActionAndClose(openGuidedToursLauncher)}
          className={NEUTRAL_BTN_CLASS}
          title={t('guidedTours.launcherTooltip')}
          aria-label={t('guidedTours.launcherAria')}
        >
          <span className="shrink-0">🧭</span>
          <span className="whitespace-nowrap">{t('guidedTours.shortLabel')}</span>
        </button>

        <button
          type="button"
          onClick={handleActionAndClose(onOpenFeedback)}
          className={NEUTRAL_BTN_CLASS}
          title={t('lot9Ui.feedbackTooltip')}
          aria-label={t('lot9Ui.feedbackTooltip')}
        >
          <span className="shrink-0">💬</span>
          <span className="whitespace-nowrap">{t('lot9Ui.feedbackBtnLabel')}</span>
        </button>
      </div>

      {/* Rangée 2 : Simulateur de Vue (Mestre / Super-Admin réel uniquement) */}
      {canUseViewSimulator && <ViewSimulatorSelector />}

      {/* Rangée 3 : Administration Technique (Système & Interv.) */}
      {(isSystemOrSuperAdminOrMestre || isSuperAdmin) && (
        <div className="grid grid-cols-2 gap-1.5 w-full">
          {isSystemOrSuperAdminOrMestre && (
            <button
              type="button"
              onClick={handleOpenSystemAdmin}
              className={`relative ${colSpanClass} py-1.5 px-2 font-black uppercase tracking-wide text-center text-[11px] leading-tight border-2 border-encre-noire rounded-[6px_9px_5px_8px] shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:scale-[1.01] transition-all cursor-pointer flex items-center justify-center gap-1 ${systemAdminTone}`}
              title={systemAdminTitle}
            >
              <XiloConsole size={11} className="shrink-0" />
              <span className="whitespace-nowrap">{t('poles.tabSystemAdmin')}</span>
              {hasPendingMembers && (
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
                </span>
              )}
            </button>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              onClick={onToggleBreakGlass}
              className={`${colSpanClass} py-1.5 px-2 rounded-[6px_9px_5px_8px] text-[11px] leading-tight font-black uppercase tracking-wide border-2 transition-all cursor-pointer flex items-center justify-center gap-1 shadow-[1.5px_1.5px_0px_0px_#181716] ${
                breakGlassActive
                  ? 'bg-amber-400 text-encre-noire border-encre-noire animate-pulse'
                  : 'bg-cordel-bg-light text-encre-noire border-encre-noire/35 hover:border-encre-noire hover:bg-white'
              }`}
              title={`${t('menu.btnIntervention')} — ${t('breakGlass.switchTooltip')}`}
            >
              <span className="shrink-0">{breakGlassActive ? '🔓' : '🚨'}</span>
              <span className="whitespace-nowrap">{t('menu.btnInterventionShort')}</span>
            </button>
          )}
        </div>
      )}

      {showLanguageToggle && (
        <div className="w-full pt-0.5">
          <LanguageToggle className="w-full" />
        </div>
      )}

      {/* Rangée 4 : Déconnexion & Version PWA */}
      {onSignOut && (
        <button
          type="button"
          onClick={handleActionAndClose(onSignOut)}
          className="w-full py-1.5 px-2 text-center text-[11px] leading-tight font-black uppercase tracking-wider bg-[var(--color-cordel-rouge,#8b2a1a)] text-white border-2 border-encre-noire rounded-[6px_9px_5px_8px] shadow-[1.5px_1.5px_0px_0px_#181716] hover:brightness-110 active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none transition-all cursor-pointer flex items-center justify-center gap-1.5"
        >
          <XiloSignOut size={11} className="shrink-0" />
          <span className="truncate">{t('common.signOut')}</span>
        </button>
      )}

      <div className="w-full flex items-center justify-between text-[7.5px] font-black opacity-40 tracking-widest uppercase select-none pt-0.5 px-0.5">
        <span>{import.meta.env.VITE_APP_VERSION || 'v1.8.1'}</span>
        <button
          type="button"
          onClick={() => forceUpdateAndClearCache()}
          className="hover:opacity-100 hover:text-cordel-wood cursor-pointer underline flex items-center gap-0.5"
          title={t('lot9Ui.refreshClearCacheTitle')}
        >
          🔄 {t('menu.refreshApp')}
        </button>
      </div>
    </div>
  );
}
