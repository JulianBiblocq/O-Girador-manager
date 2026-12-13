import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Bandeau toast non bloquant respectant strictement la charte sémantique Cordel
 * (Vert Validation, Rouge Terre Cuite, Ocre Ambré) via variables CSS.
 */
export default function AgendaToastBanner({ toast, onClose, floating = false }) {
  const { t } = useTranslation();
  if (!toast?.text) return null;

  const toneClass = toast.tone === 'error'
    ? 'bg-[var(--color-cordel-rouge)] text-white border-[var(--theme-border)]'
    : toast.tone === 'success'
      ? 'bg-[var(--color-cordel-vert)] text-white border-[var(--theme-border)]'
      : 'bg-[var(--color-cordel-ocre)] text-white border-[var(--theme-border)]';

  const wrapperClass = floating
    ? 'fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] max-w-[92vw]'
    : 'w-full my-1';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${wrapperClass} px-4 py-2.5 rounded-[8px_12px_9px_11px] border-2 shadow-[3px_3px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))] font-bold text-xs flex items-center justify-between gap-3 select-none ${toneClass}`}
    >
      <span className="leading-snug">{toast.text}</span>
      {typeof onClose === 'function' && (
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-black px-1.5 py-0.5 rounded hover:bg-black/15 cursor-pointer shrink-0"
          aria-label={t('common.close')}
        >
          ✕
        </button>
      )}
    </div>
  );
}
