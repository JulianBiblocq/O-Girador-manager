import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Hook léger de notification toast non bloquante pour le Pôle Agenda.
 * Gère un timer unique via `useRef` et garantit son nettoyage au démontage du composant.
 *
 * @param {number} [defaultDurationMs=3800] Durée d'affichage par défaut en millisecondes
 * @returns {{ toast: { text: string, tone: string } | null, showToast: Function, clearToast: Function }}
 */
export function useAgendaToast(defaultDurationMs = 3800) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const clearToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((text, tone = 'info', durationMs = defaultDurationMs) => {
    if (!text) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ text: String(text), tone });
    timerRef.current = setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, durationMs);
  }, [defaultDurationMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  return { toast, showToast, clearToast };
}
