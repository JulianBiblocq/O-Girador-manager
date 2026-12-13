import React, { useEffect } from 'react';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import { CORDEL_TOAST_EVENT } from '../../utils/cordelToastBus';

/**
 * Hôte global unique affichant les toasts Cordel non bloquants émis via `showCordelToast`.
 * Monté à la racine de l'application sous `LanguageProvider`.
 */
export default function GlobalCordelToastHost() {
  const { toast, showToast, clearToast } = useAgendaToast(4200);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleToastEvent = (event) => {
      const detail = event?.detail;
      if (!detail?.text) return;
      showToast(detail.text, detail.tone || 'info', detail.durationMs || 4200);
    };
    window.addEventListener(CORDEL_TOAST_EVENT, handleToastEvent);
    return () => window.removeEventListener(CORDEL_TOAST_EVENT, handleToastEvent);
  }, [showToast]);

  return <AgendaToastBanner toast={toast} onClose={clearToast} floating={true} />;
}
