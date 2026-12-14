import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import {
  findPoleTourTargetElement,
  measureVisibleTargetRect,
  waitForTargetElement
} from '../utils/poleTourPositionUtils';

function readViewportSize() {
  if (typeof window === 'undefined') return { width: 1024, height: 768 };
  return { width: window.innerWidth, height: window.innerHeight };
}

/**
 * Hook de suivi DOM réactif pour `PoleTourOverlay` :
 * attend la cible (`MutationObserver`), mesure la carte (`ResizeObserver` + `useLayoutEffect`),
 * et stabilise le bornage sous `requestAnimationFrame` après `scrollIntoView` (200 ms & 500 ms).
 */
export function usePoleTourTracker({
  isOpen,
  totalSteps,
  currentTargetKey,
  activeTabId,
  currentStepIndex,
  popoverRef = null,
  onNext,
  onPrev,
  onClose
}) {
  const [targetRect, setTargetRect] = useState(null);
  const [targetFound, setTargetFound] = useState(false);
  const [isWaitingTarget, setIsWaitingTarget] = useState(false);
  const [cardSize, setCardSize] = useState({ width: 0, height: 0 });
  const [viewport, setViewport] = useState(readViewportSize);
  const rafIdRef = useRef(null);

  const measureCard = useCallback(() => {
    const node = popoverRef?.current;
    if (!node || typeof node.getBoundingClientRect !== 'function') return;
    const rect = node.getBoundingClientRect();
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);
    if (width <= 0 || height <= 0) return;
    setCardSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, [popoverRef]);

  const updateTargetPosition = useCallback(() => {
    if (!isOpen || totalSteps === 0) return;
    setViewport(readViewportSize());
    const element = findPoleTourTargetElement(currentTargetKey, activeTabId, currentStepIndex);
    const rect = measureVisibleTargetRect(element);
    setTargetRect(rect);
    setTargetFound(Boolean(rect));
    measureCard();
  }, [isOpen, totalSteps, currentTargetKey, activeTabId, currentStepIndex, measureCard]);

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    measureCard();
    const node = popoverRef?.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measureCard);
    observer.observe(node);
    return () => observer.disconnect();
  }, [isOpen, currentStepIndex, activeTabId, targetFound, isWaitingTarget, popoverRef, measureCard]);

  useEffect(() => {
    if (!isOpen || totalSteps === 0) return undefined;
    let active = true;
    let timer200 = null;
    let timer500 = null;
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
      measureCard();
      timer200 = setTimeout(() => { if (active) updateTargetPosition(); }, 200);
      timer500 = setTimeout(() => { if (active) updateTargetPosition(); }, 500);
    });
    return () => {
      active = false;
      watcher.cancel();
      if (timer200) clearTimeout(timer200);
      if (timer500) clearTimeout(timer500);
    };
  }, [isOpen, currentStepIndex, currentTargetKey, activeTabId, totalSteps, updateTargetPosition, measureCard]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const scheduleUpdate = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        updateTargetPosition();
      });
    };
    window.addEventListener('scroll', scheduleUpdate, { passive: true, capture: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); if (onClose) onClose(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); onNext(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); onPrev(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      window.removeEventListener('scroll', scheduleUpdate, { capture: true });
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, updateTargetPosition, onNext, onPrev, onClose]);

  return { targetRect, targetFound, isWaitingTarget, cardSize, viewport };
}
