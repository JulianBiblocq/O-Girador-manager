import React, { useEffect } from 'react';
import { HorizontalRibbonContainer } from '../navigation/HorizontalTabRibbon';

const TAB_BASE_CLASS = 'shrink-0 whitespace-nowrap min-h-[40px] px-3.5 py-1.5 text-sm font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 select-none';
const TAB_ACTIVE_CLASS = 'bg-amber-300 text-encre-noire border-encre-noire shadow-[2px_2px_0px_0px_var(--color-encre-noire)] translate-x-[0.5px] translate-y-[0.5px]';
const TAB_IDLE_CLASS = 'bg-cordel-card-bg text-encre-noire/75 border-encre-noire/40 hover:border-encre-noire hover:text-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)]';

/**
 * Barre supérieure du Pôle Diffusion : ruban d'onglets (Pipeline / Contacts CRM),
 * bouton de création de dossier ou badge de consultation en lecture seule.
 */
export default function GigsPipelineTabsBar({ activeTab, onChangeTab, isReadOnly, onCreate, t }) {
  useEffect(() => {
    if (isReadOnly || typeof window === 'undefined') return undefined;
    try {
      const pending = sessionStorage.getItem('og_diffusion_next_tab');
      if (pending === 'contacts') {
        sessionStorage.removeItem('og_diffusion_next_tab');
        onChangeTab('contacts');
      }
    } catch { /* Ignorer */ }
    const handleOpenSubtab = (event) => {
      if (event?.detail?.tab === 'contacts') onChangeTab('contacts');
    };
    window.addEventListener('og:open-diffusion-subtab', handleOpenSubtab);
    return () => window.removeEventListener('og:open-diffusion-subtab', handleOpenSubtab);
  }, [isReadOnly, onChangeTab]);

  const tabs = [
    { id: 'pipeline', icon: '🎯', label: t('diffusion.tabPipeline'), visible: true },
    { id: 'contacts', icon: '📇', label: t('diffusion.tabCrm'), visible: !isReadOnly }
  ].filter((tab) => tab.visible);

  return (
    <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-cordel-master-dark/30 pb-2 w-full">
      <div data-tour="gigs-crm-tabs" className="flex items-center min-w-0 flex-1 max-w-full overflow-hidden lg:overflow-visible">
        <HorizontalRibbonContainer activeTabId={activeTab} className="flex-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-tab-id={tab.id}
              data-tab-active={activeTab === tab.id ? 'true' : 'false'}
              onClick={() => onChangeTab(tab.id)}
              className={`${TAB_BASE_CLASS} ${activeTab === tab.id ? TAB_ACTIVE_CLASS : TAB_IDLE_CLASS}`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </HorizontalRibbonContainer>
      </div>

      {!isReadOnly && activeTab === 'pipeline' && (
        <button
          type="button"
          data-tour="gigs-add-button"
          onClick={onCreate}
          className="text-xs font-black uppercase bg-cordel-vert text-white border border-encre-noire px-3.5 py-1.5 min-h-[38px] rounded shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] hover:brightness-105 cursor-pointer flex items-center gap-1.5 shrink-0"
        >
          <span>{t('diffusion.btnNewDossier')}</span>
        </button>
      )}
      {isReadOnly && (
        <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded border border-amber-700/40 bg-amber-100 text-amber-900 shrink-0">
          {t('diffusion.readOnlyBadge')}
        </span>
      )}
    </div>
  );
}
