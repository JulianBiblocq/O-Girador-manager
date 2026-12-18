import React from 'react';
import useModalEscape from '../../hooks/useModalEscape';
import { useTranslation } from '../LanguageContext';

/**
 * Coquille commune des modales du Pôle Diffusion : surcouche, en-tête, corps défilant et pied de page.
 * Si `onSubmit` est fourni, le corps et le pied sont enveloppés dans un `<form>`.
 * Couleurs exclusivement issues des variables de thème (aucun `bg-white` ni hexadécimal figé).
 */
export default function DiffusionModalShell({
  icon = '',
  title,
  subtitle = '',
  onClose,
  closeDisabled = false,
  maxWidth = 'max-w-2xl',
  onSubmit = null,
  footerStart = null,
  footerEnd = null,
  overlaySlot = null,
  children
}) {
  const { t } = useTranslation();
  useModalEscape(true, onClose, closeDisabled);
  const Body = onSubmit ? 'form' : 'div';
  const bodyProps = onSubmit ? { onSubmit } : {};

  return (
    <div
      tabIndex={-1}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 select-none outline-none animate-fade-in"
    >
      <div className={`relative w-full ${maxWidth} max-h-90-safe flex flex-col rounded-lg bg-[var(--theme-bg)] shadow-2xl border-2 border-cordel-master-dark/40 overflow-hidden text-left`}>
        {overlaySlot}
        <div className="shrink-0 p-4 border-b border-dashed border-cordel-master-dark/20 flex items-center justify-between gap-2 bg-[var(--theme-bg)]">
          <div className="flex items-center gap-2 min-w-0">
            {icon && <span className="text-xl shrink-0">{icon}</span>}
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold uppercase text-cordel-wood">{title}</h3>
              {subtitle && <p className="text-[10px] text-stone-500 font-bold truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            className="text-stone-400 hover:text-stone-800 font-bold text-lg cursor-pointer shrink-0 disabled:opacity-50"
            title={t('diffusion.common.closeEsc')}
          >
            ✕
          </button>
        </div>

        <Body {...bodyProps} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
            {children}
          </div>
          {(footerStart || footerEnd) && (
            <div className="shrink-0 p-4 border-t border-dashed border-cordel-master-dark/20 flex flex-wrap items-center justify-between gap-2 bg-[var(--theme-bg)] pb-[max(env(safe-area-inset-bottom),1rem)]">
              <div className="flex items-center gap-2 shrink-0">{footerStart}</div>
              <div className="flex items-center gap-2 shrink-0">{footerEnd}</div>
            </div>
          )}
        </Body>
      </div>
    </div>
  );
}
