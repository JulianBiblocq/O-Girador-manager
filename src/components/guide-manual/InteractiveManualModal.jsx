import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '../LanguageContext';
import useModalEscape from '../../hooks/useModalEscape';
import { openGuidedToursLauncher } from '../../hooks/useMultiStepTour';
import {
  GUIDE_BOOKS,
  mapOrganizadorContextToGuide,
  searchGuideCards,
  toGuideLocale
} from '../../data/guide';
import InteractiveManualHeader, { InteractiveManualSidebar } from './InteractiveManualChrome';
import ManualPanoramaView from './ManualPanoramaView';
import ManualCardView from './ManualCardView';

/**
 * Modale du Manuel Interactif In-App (`Organizador` 16 fiches + `Mostrador` 12 fiches).
 * Mode Clair uniquement, recherche instantanée FR | PT-BR et relance des visites guidées.
 */
export default function InteractiveManualModal({
  isOpen = false,
  onClose,
  currentPole = '',
  currentTab = ''
}) {
  const { t, locale } = useTranslation();
  const lang = toGuideLocale(locale);
  const [activeApp, setActiveApp] = useState('organizador');
  const [activePoleId, setActivePoleId] = useState('panorama');
  const [searchQuery, setSearchQuery] = useState('');

  useModalEscape(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const mapped = mapOrganizadorContextToGuide(currentPole, currentTab);
    setActiveApp(mapped.app);
    setActivePoleId(mapped.poleId);
    setSearchQuery('');
  }, [isOpen, currentPole, currentTab]);

  const activeBook = GUIDE_BOOKS[activeApp] || GUIDE_BOOKS.organizador;
  const hasSearch = Boolean(searchQuery.trim());
  const searchResults = useMemo(
    () => (hasSearch ? searchGuideCards(activeBook.cards, searchQuery) : []),
    [activeBook.cards, searchQuery, hasSearch]
  );
  const activePole = useMemo(
    () => activeBook.poles.find((p) => p.id === activePoleId) || activeBook.poles[0],
    [activeBook.poles, activePoleId]
  );

  if (!isOpen) return null;

  const handleSwitchApp = (appId) => {
    setActiveApp(appId);
    setActivePoleId('panorama');
    setSearchQuery('');
  };

  const handleSelectPole = (poleId) => {
    setSearchQuery('');
    setActivePoleId(poleId);
  };

  const handleRestartTours = () => {
    if (onClose) onClose();
    openGuidedToursLauncher();
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('guideManual.modalTitle')}
      className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] bg-[#f4ecd8] text-encre-noire border-2 border-encre-noire rounded-[8px_12px_7px_10px] shadow-[5px_5px_0px_0px_#181716] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <InteractiveManualHeader
          activeApp={activeApp}
          onSwitchApp={handleSwitchApp}
          searchQuery={searchQuery}
          onChangeSearch={setSearchQuery}
          onRestartTours={handleRestartTours}
          onClose={onClose}
          t={t}
        />

        <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
          <InteractiveManualSidebar
            poles={activeBook.poles}
            activePoleId={activePole.id}
            hasSearch={hasSearch}
            onSelectPole={handleSelectPole}
            locale={lang}
          />

          <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 flex flex-col gap-4">
            {hasSearch ? (
              <>
                <p className="text-xs font-black uppercase tracking-wider text-cordel-wood text-left">
                  {t('guideManual.searchResultsLabel', { count: searchResults.length })}
                </p>
                {searchResults.length === 0 ? (
                  <div className="p-6 text-center text-xs font-bold text-encre-noire/70 bg-white rounded border-2 border-dashed border-encre-noire/25">
                    {t('guideManual.searchEmpty')}
                  </div>
                ) : (
                  searchResults.map((card) => (
                    <ManualCardView key={card.id} card={card} locale={lang} t={t} />
                  ))
                )}
              </>
            ) : activePole.id === 'panorama' ? (
              <ManualPanoramaView
                panorama={activeBook.panorama}
                poles={activeBook.poles}
                onSelectPole={setActivePoleId}
                locale={lang}
                t={t}
              />
            ) : (
              <>
                <div className="text-left border-b border-dashed border-encre-noire/25 pb-2">
                  <h4 className="text-sm sm:text-base font-black text-encre-noire">
                    {activePole.num} · {activePole.title?.[lang] || activePole.title?.fr}
                  </h4>
                  <p className="text-xs text-encre-noire/75 mt-0.5">
                    {activePole.subtitle?.[lang] || activePole.subtitle?.fr}
                  </p>
                </div>
                {activePole.cards.map((card) => (
                  <ManualCardView key={card.id} card={card} locale={lang} t={t} />
                ))}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
