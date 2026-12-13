import React from 'react';
import { HorizontalRibbonContainer } from '../navigation/HorizontalTabRibbon';

const WARDROBE_SUB_TABS = [
  { id: 'couture', icon: '🧵', labelKey: 'costumerie.etabliDeConfection' },
  { id: 'inventory', icon: '📦', labelKey: 'costumerie.stockPrets' },
  { id: 'supplies', icon: '🧶', labelKey: 'costumerie.tissusMercerie' },
  { id: 'tools', icon: '✂️', labelKey: 'costumerie.outillage' },
  { id: 'sizes', icon: '📏', labelKey: 'costumerie.mensurations' }
];

/**
 * Barre d'onglets interne de WardrobeManager affichée hors mode sous-menu direct.
 */
export default function WardrobeSubTabsBar({ currentActiveTab, onSelectTab, t }) {
  return (
    <div className="border-b border-dashed border-cordel-master-dark/20 pb-2 mb-2 select-none">
      <HorizontalRibbonContainer activeTabId={currentActiveTab}>
        {WARDROBE_SUB_TABS.map((tab) => {
          const isActive = currentActiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-tab-id={tab.id}
              data-tab-active={isActive ? 'true' : 'false'}
              onClick={() => onSelectTab(tab.id)}
              className={`shrink-0 whitespace-nowrap min-h-[40px] lg:min-h-0 px-3.5 py-1.5 lg:px-2.5 lg:py-1 text-sm lg:text-xs font-black uppercase tracking-wider lg:tracking-wide rounded-[4px_6px_3px_5px] border-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 select-none ${
                isActive
                  ? 'theme-bg-ocre text-encre-noire border-encre-noire shadow-none translate-x-[0.5px] translate-y-[0.5px]'
                  : 'bg-cordel-bg text-encre-noire border-encre-noire/30 hover:border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716]'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{t(tab.labelKey)}</span>
            </button>
          );
        })}
      </HorizontalRibbonContainer>
    </div>
  );
}
