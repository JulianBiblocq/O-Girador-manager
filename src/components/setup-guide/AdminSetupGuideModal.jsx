import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '../LanguageContext';
import {
  SETUP_GUIDE_TABS,
  openOnboardingWizardGlobal
} from '../../config/setup-guide';
import { useSetupGuideProgress } from '../../hooks/useSetupGuideProgress';
import SetupGuideModalHeader from './SetupGuideModalHeader';
import SetupGuideTabPanel from './SetupGuideTabPanel';

/**
 * Modale interactive Cordel du « Guide de Mise en Route » en 5 sous-onglets.
 * Synchronise la liste de contrôle partagée du Bureau et navigue directement
 * vers chaque écran de Configuration autorisé.
 */
export default function AdminSetupGuideModal({
  isOpen = false,
  initialTabId = 'carte',
  onClose,
  groupId,
  uid,
  associationData,
  canAccessDestination,
  onNavigateToTab,
  onNavigateToView,
  onStartTour
}) {
  const { t, locale, i18n } = useTranslation();
  const activeLang = (typeof i18n !== 'undefined' && i18n?.language) || locale || 'fr';
  const isPt = activeLang === 'pt' || String(activeLang).toLowerCase().startsWith('pt');

  const [activeTabId, setActiveTabId] = useState(initialTabId || 'carte');
  const scrollBodyRef = useRef(null);

  const {
    checkedIds,
    completedCount,
    totalCount,
    progressPercent,
    saving,
    simulationNotice,
    toggleCheckId
  } = useSetupGuideProgress({ groupId, uid, associationData });

  useEffect(() => {
    if (isOpen && initialTabId) {
      setActiveTabId(initialTabId);
    }
  }, [isOpen, initialTabId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [activeTabId, isOpen]);

  const activeIndex = useMemo(() => {
    const idx = SETUP_GUIDE_TABS.findIndex((tab) => tab.id === activeTabId);
    return idx >= 0 ? idx : 0;
  }, [activeTabId]);

  const activeTab = SETUP_GUIDE_TABS[activeIndex];
  const visibleActions = useMemo(() => {
    const rawActions = activeTab?.actions || [];
    if (typeof canAccessDestination !== 'function') return rawActions;
    return rawActions.filter((action) => canAccessDestination(action));
  }, [activeTab, canAccessDestination]);

  if (!isOpen) return null;

  const handleTriggerAction = (action) => {
    if (onClose) onClose();
    if (action.type === 'open-wizard') {
      openOnboardingWizardGlobal();
      return;
    }
    if (action.type === 'start-tour') {
      if (onStartTour) onStartTour(action.tourId);
      return;
    }
    if (action.type === 'navigate-view') {
      if (onNavigateToView) onNavigateToView(action.viewName);
      return;
    }
    if (action.type === 'navigate-tab' && onNavigateToTab) {
      onNavigateToTab(action.poleId, action.tabId);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9996] flex items-center justify-center p-2 sm:p-4 bg-encre-noire/75 backdrop-blur-xs select-none"
      role="dialog"
      aria-modal="true"
      aria-label={t('setupGuide.modalTitle')}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-cordel-card-bg text-encre-noire border-2 border-encre-noire rounded-[8px_14px_9px_12px] shadow-[5px_5px_0px_0px_var(--color-encre-noire)] overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <SetupGuideModalHeader
          activeTabId={activeTab.id}
          onSelectTab={setActiveTabId}
          onClose={onClose}
          checkedIds={checkedIds}
          completedCount={completedCount}
          totalCount={totalCount}
          progressPercent={progressPercent}
          isPt={isPt}
        />

        <div ref={scrollBodyRef} className="p-4 sm:p-5 overflow-y-auto flex-1">
          <SetupGuideTabPanel
            tab={activeTab}
            isPt={isPt}
            checkedIds={checkedIds}
            onToggleCheck={toggleCheckId}
            saving={saving}
            simulationNotice={simulationNotice}
            visibleActions={visibleActions}
            canAccessDestination={canAccessDestination}
            onTriggerAction={handleTriggerAction}
          />
        </div>

        <div className="px-4 sm:px-5 py-3 border-t-2 border-dashed border-encre-noire/25 bg-cordel-bg/90 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => setActiveTabId(SETUP_GUIDE_TABS[activeIndex - 1].id)}
            className="px-3 py-1.5 text-[11px] font-black uppercase tracking-wide rounded border-2 border-encre-noire bg-cordel-bg-light text-encre-noire disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            ← {t('setupGuide.prevStepBtn')}
          </button>

          <span className="text-[11px] font-black text-encre-noire/70">
            {activeIndex + 1} / {SETUP_GUIDE_TABS.length}
          </span>

          <button
            type="button"
            disabled={activeIndex === SETUP_GUIDE_TABS.length - 1}
            onClick={() => setActiveTabId(SETUP_GUIDE_TABS[activeIndex + 1].id)}
            className="px-3 py-1.5 text-[11px] font-black uppercase tracking-wide rounded border-2 border-encre-noire theme-bg-ocre text-encre-noire disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {t('setupGuide.nextStepBtn')} →
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
