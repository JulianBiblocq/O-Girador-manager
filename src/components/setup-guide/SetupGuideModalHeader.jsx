import React from 'react';
import { useTranslation } from '../LanguageContext';
import { resolveLocalizedGuideText } from '../../config/poleGuides';
import { SETUP_GUIDE_TABS } from '../../config/setup-guide';

/**
 * En-tête de la modale du Guide de mise en route :
 * titre, jauge globale partagée, bouton de fermeture et ruban des 5 sous-onglets.
 */
export default function SetupGuideModalHeader({
  activeTabId,
  onSelectTab,
  onClose,
  checkedIds = [],
  completedCount = 0,
  totalCount = 12,
  progressPercent = 0,
  isPt = false
}) {
  const { t } = useTranslation();
  const isAllDone = completedCount >= totalCount;

  return (
    <div className="px-4 sm:px-5 pt-3.5 pb-2.5 border-b-2 border-dashed border-encre-noire/25 bg-cordel-bg/90 space-y-2.5 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg shrink-0">📖</span>
          <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-cordel-wood truncate">
            {t('setupGuide.modalTitle')}
          </h2>
          <span
            className={`text-[10px] font-black px-2 py-0.5 rounded border border-encre-noire/40 shrink-0 ${
              isAllDone
                ? 'bg-[var(--color-cordel-vert)] text-white'
                : 'bg-cordel-bg-light text-encre-noire'
            }`}
          >
            {completedCount} / {totalCount} ({progressPercent}%)
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          title={t('setupGuide.closeBtn')}
          aria-label={t('setupGuide.closeBtn')}
          className="w-7 h-7 rounded border border-encre-noire/40 hover:border-encre-noire bg-cordel-bg-light text-encre-noire text-xs font-black flex items-center justify-center cursor-pointer shrink-0"
        >
          ✕
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {SETUP_GUIDE_TABS.map((tab) => {
          const isSelected = tab.id === activeTabId;
          const tabDone =
            tab.checklist.length > 0 &&
            tab.checklist.every((item) => checkedIds.includes(item.id));
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-2.5 py-1.5 rounded-[5px_8px_5px_7px] border-2 text-[11px] font-black whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                isSelected
                  ? 'theme-bg-ocre text-encre-noire border-encre-noire shadow-[2px_2px_0px_0px_var(--color-encre-noire)]'
                  : 'bg-cordel-bg-light text-encre-noire/80 border-encre-noire/35 hover:border-encre-noire'
              }`}
            >
              <span>{tab.icon}</span>
              <span>
                {tab.stepNumber}. {resolveLocalizedGuideText(tab.shortTitle, isPt)}
              </span>
              {tabDone && (
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[var(--color-cordel-vert)] text-white text-[9px]">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
