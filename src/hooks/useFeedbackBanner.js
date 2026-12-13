/**
 * Hooks légers d'hygiène runtime pour retours visuels non bloquants (remplacement de `alert()`)
 * et drapeaux temporaires auto-effacés avec nettoyage garanti `clearTimeout` au démontage.
 */

import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Gère un message de retour utilisateur non bloquant (`success` | `error` | `info`)
 * avec effacement automatique nettoyé au démontage du composant.
 *
 * @param {number} [defaultDurationMs=4500] Durée d'affichage par défaut en ms
 * @returns {{ feedback: { type: string, message: string } | null, showFeedback: Function, clearFeedback: Function }}
 */
export function useFeedbackBanner(defaultDurationMs = 4500) {
  const [feedback, setFeedback] = useState(null);
  const timerRef = useRef(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearFeedback = useCallback(() => {
    clearTimer();
    setFeedback(null);
  }, [clearTimer]);

  const showFeedback = useCallback((message, type = 'info', durationMs = defaultDurationMs) => {
    clearTimer();
    if (!message) {
      setFeedback(null);
      return;
    }
    setFeedback({ type, message: String(message) });
    if (durationMs > 0) {
      timerRef.current = setTimeout(() => {
        setFeedback(null);
        timerRef.current = null;
      }, durationMs);
    }
  }, [clearTimer, defaultDurationMs]);

  useEffect(() => clearTimer, [clearTimer]);

  return { feedback, showFeedback, clearFeedback };
}

/**
 * Gère un drapeau temporaire (ex. « Copié ! ») avec annulation propre du timer au démontage.
 *
 * @param {number} [durationMs=2000] Durée avant réinitialisation à `null`
 * @returns {[any, Function, Function]} `[value, trigger, reset]`
 */
export function useAutoClearFlag(durationMs = 2000) {
  const [value, setValue] = useState(null);
  const timerRef = useRef(null);

  const reset = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setValue(null);
  }, []);

  const trigger = useCallback((nextVal = true) => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    setValue(nextVal);
    timerRef.current = setTimeout(() => {
      setValue(null);
      timerRef.current = null;
    }, durationMs);
  }, [durationMs]);

  useEffect(() => () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  return [value, trigger, reset];
}
