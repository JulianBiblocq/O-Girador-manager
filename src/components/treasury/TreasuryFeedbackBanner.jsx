import React from 'react';

/**
 * Bannière ou toast sémantique non bloquant remplaçant les appels natifs `alert()`.
 * Repose exclusivement sur les jetons CSS financiers et Cordel (`--finance-*`, `--color-cordel-ocre`, `--theme-border`).
 */
export default function TreasuryFeedbackBanner({ feedback, onClose, floating = false, className = '' }) {
  if (!feedback || !feedback.message) return null;

  const isSuccess = feedback.type === 'success';
  const isError = feedback.type === 'error';

  const variantClasses = isSuccess
    ? 'bg-[var(--finance-positive-bg)] text-[var(--finance-positive-text)] border-[var(--finance-positive-border)]'
    : isError
      ? 'bg-[var(--finance-negative-bg)] text-[var(--finance-negative-text)] border-[var(--finance-negative-border)]'
      : 'bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]';

  const icon = isSuccess ? '✅' : isError ? '⚠️' : 'ℹ️';
  const positionClasses = floating
    ? 'fixed bottom-4 right-4 z-50 max-w-md shadow-lg bg-[var(--cordel-bg)]'
    : 'w-full';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`${positionClasses} p-2.5 rounded-[4px_6px_3px_5px] border-2 text-xs font-bold flex items-start justify-between gap-2 whitespace-pre-line animate-fadeIn ${variantClasses} ${className}`}
    >
      <div className="flex items-start gap-2 min-w-0">
        <span className="shrink-0">{icon}</span>
        <span className="break-words">{feedback.message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-black opacity-70 hover:opacity-100 cursor-pointer shrink-0 px-1"
          aria-label="Fermer"
        >
          ✕
        </button>
      )}
    </div>
  );
}
