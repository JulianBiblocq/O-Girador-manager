import { useState, useEffect, useCallback } from 'react';
import {
  findPoleTourTargetElement,
  measureVisibleTargetRect,
  waitForTargetElement
} from '../utils/poleTourPositionUtils';

/**
 * Hook de suivi DOM réactif pour `PoleTourOverlay` :
 * attend le montage paresseux de la cible (`MutationObserver` ~900 ms) et met à jour sa géométrie.
 */
export function usePoleTourTracker({
  isOpen,
  totalSteps,
  currentTargetKey,
  activeTabId,
  currentStepIndex,
  onNext,
  onPrev,
  onClose
}) {
  const [targetRect, setTargetRect] = useState(null);
  const [targetFound, setTargetFound] = useState(false);
  const [isWaitingTarget, setIsWaitingTarget] = useState(false);

  const updateTargetPosition = useCallback(() => {
    if (!isOpen || totalSteps === 0) return;
    const element = findPoleTourTargetElement(currentTargetKey, activeTabId, currentStepIndex);
    const rect = measureVisibleTargetRect(element);
    setTargetRect(rect);
    setTargetFound(Boolean(rect));
  }, [isOpen, totalSteps, currentTargetKey, activeTabId, currentStepIndex]);

  useEffect(() => {
    if (!isOpen || totalSteps === 0) return undefined;
    let active = true;
    setIsWaitingTarget(true);
    const watcher = waitForTargetElement(currentTargetKey, activeTabId, currentStepIndex, { timeoutMs: 900 });
    watcher.promise.then(({ element, rect }) => {
      if (!active) return;
      setIsWaitingTarget(false);
      if (element && rect) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        setTargetRect(measureVisibleTargetRect(element) || rect);
        setTargetFound(true);
      } else {
        setTargetRect(null);
        setTargetFound(false);
      }
    });
    const refreshTimer = setTimeout(() => { if (active) updateTargetPosition(); }, 340);
    return () => {
      active = false;
      watcher.cancel();
      clearTimeout(refreshTimer);
    };
  }, [isOpen, currentStepIndex, currentTargetKey, activeTabId, totalSteps, updateTargetPosition]);

  useEffect(() => {
    if (!isOpen) return undefined;
    window.addEventListener('scroll', updateTargetPosition, { passive: true, capture: true });
    window.addEventListener('resize', updateTargetPosition, { passive: true });
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); if (onClose) onClose(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); onNext(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); onPrev(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', updateTargetPosition, { capture: true });
      window.removeEventListener('resize', updateTargetPosition);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, updateTargetPosition, onNext, onPrev, onClose]);

  return { targetRect, targetFound, isWaitingTarget };
}
