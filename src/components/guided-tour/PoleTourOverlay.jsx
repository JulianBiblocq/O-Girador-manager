import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '../LanguageContext';
import { resolveLocalizedGuideText, resolveLocalizedGuideSteps } from '../../config/poleGuides';
import { computePoleTourLayout } from '../../utils/poleTourPositionUtils';
import { usePoleTourTracker } from '../../hooks/usePoleTourTracker';
import TourPopoverCard from './TourPopoverCard';

/**
 * Visite guidée interactive pas-à-pas bilingue (FR / PT-BR) supportant un guide d'onglet
 * ou un parcours complet multi-onglets avec attente de rendu lazy (`MutationObserver`).
 */
export default function PoleTourOverlay({
  guide,
  tabId,
  fullTour = null,
  controlledStepIndex = null,
  onStepChange = null,
  isOpen,
  onClose,
  onComplete
}) {
  const { t, locale, i18n } = useTranslation();
  const [internalStepIndex, setInternalStepIndex] = useState(0);
  const popoverRef = useRef(null);

  const activeLang = (typeof i18n !== 'undefined' && i18n?.language) || locale || 'fr';
  const isPt = activeLang === 'pt' || String(activeLang).toLowerCase().startsWith('pt');
  const isFullTour = Boolean(fullTour && Array.isArray(fullTour.steps));
  const currentStepIndex = isFullTour && controlledStepIndex !== null ? controlledStepIndex : internalStepIndex;

  const setStepIndex = useCallback((nextIdx) => {
    if (isFullTour && onStepChange) onStepChange(nextIdx);
    else setInternalStepIndex(nextIdx);
  }, [isFullTour, onStepChange]);

  const steps = useMemo(() => {
    if (isFullTour) return fullTour.steps.map((s) => (isPt ? s.pt : s.fr));
    return resolveLocalizedGuideSteps(guide?.steps || guide?.etapes, isPt);
  }, [isFullTour, fullTour, guide, isPt]);

  const totalSteps = steps.length;
  const activeStepMeta = isFullTour ? fullTour.steps[currentStepIndex] : null;
  const activeTabId = activeStepMeta?.tab || tabId;
  const currentTargetKey = isFullTour ? (activeStepMeta?.target || null) : (guide?.targets?.[currentStepIndex] || null);
  const currentStepText = steps[currentStepIndex] || '';

  useEffect(() => {
    if (isOpen && !isFullTour) setInternalStepIndex(0);
  }, [isOpen, tabId, isFullTour]);

  const handleFinish = useCallback(() => {
    if (!isFullTour && tabId) {
      try {
        localStorage.setItem(`pole_tour_completed_${tabId}`, 'true');
      } catch (e) {
        console.warn("Impossible d'enregistrer la complétion du tour :", e);
      }
    }
    if (onComplete) onComplete();
    if (onClose) onClose();
  }, [isFullTour, tabId, onComplete, onClose]);

  const handleNext = useCallback(() => {
    if (currentStepIndex < totalSteps - 1) setStepIndex(currentStepIndex + 1);
    else handleFinish();
  }, [currentStepIndex, totalSteps, setStepIndex, handleFinish]);

  const handlePrev = useCallback(() => {
    if (currentStepIndex > 0) setStepIndex(currentStepIndex - 1);
  }, [currentStepIndex, setStepIndex]);

  const { targetRect, targetFound, isWaitingTarget, cardSize, viewport } = usePoleTourTracker({
    isOpen,
    totalSteps,
    currentTargetKey,
    activeTabId,
    currentStepIndex,
    popoverRef,
    onNext: handleNext,
    onPrev: handlePrev,
    onClose
  });

  if (!isOpen || (!guide && !isFullTour) || totalSteps === 0) return null;

  const sourceMeta = isFullTour ? fullTour : guide;
  const guideTitle = resolveLocalizedGuideText(sourceMeta.title || sourceMeta.titre, isPt) || t('poleGuides.tourDefaultTitle');
  const guideDescription = resolveLocalizedGuideText(sourceMeta.description, isPt);
  const { spotlightStyle, popoverStyle, placementClass } = computePoleTourLayout({
    targetFound,
    targetRect,
    cardSize,
    viewport
  });

  return createPortal(
    <div className="fixed inset-0 select-none z-[9999] pointer-events-auto">
      {spotlightStyle ? (
        <div style={spotlightStyle} />
      ) : (
        <div className="fixed inset-0 bg-encre-noire/75 z-[9998] transition-opacity duration-200" onClick={onClose} />
      )}
      <TourPopoverCard
        popoverRef={popoverRef}
        popoverStyle={popoverStyle}
        placementClass={placementClass}
        guideTitle={guideTitle}
        guideDescription={guideDescription}
        stepTabId={isFullTour ? activeTabId : ''}
        stepPoleId={isFullTour ? (activeStepMeta?.pole || '') : ''}
        currentStepText={currentStepText}
        currentStepIndex={currentStepIndex}
        totalSteps={totalSteps}
        targetFound={targetFound}
        isWaitingTarget={isWaitingTarget}
        onClose={onClose}
        onPrev={handlePrev}
        onNext={handleNext}
        onFinish={handleFinish}
        onSelectStep={setStepIndex}
        t={t}
      />
    </div>,
    document.body
  );
}
