import React, { useRef, useEffect } from 'react';
import useModalEscape from '../../hooks/useModalEscape';

/**
 * Conteneur de modale standardisé Cordel conforme à la règle d'or 3 étages :
 * - Conteneur global : max-h-[90dvh] flex flex-col w-full overflow-hidden
 * - En-tête : shrink-0
 * - Corps défilant : flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 select-text
 * - Pied de page : shrink-0 border-t p-4 bg-[var(--theme-bg)] flex justify-end gap-2 pb-[max(env(safe-area-inset-bottom),1rem)]
 */
export default function CordelModalWrapper({
  isOpen = true,
  onClose,
  header,
  children,
  footer,
  maxWidth = 'max-w-lg',
  className = '',
  bodyClassName = ''
}) {
  const backdropMouseDownRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useModalEscape(onClose, isOpen);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs select-none animate-fade-in"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target?.isConnected && backdropMouseDownRef.current && e.target === e.currentTarget && onCloseRef.current) {
          onCloseRef.current(e);
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        className={`relative ${maxWidth} max-h-[90dvh] flex flex-col w-full overflow-hidden rounded-[8px_12px_10px_9px] border-2 border-encre-noire bg-cordel-bg text-encre-noire shadow-[4px_4px_0px_0px_#181716] mt-2 sm:mt-0 select-text ${className}`}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Étage 1 : En-tête fixe */}
        {header && (
          <div className="shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/25 bg-cordel-bg-light flex items-start justify-between gap-3">
            {header}
          </div>
        )}

        {/* Étage 2 : Corps défilable */}
        <div className={`flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 select-text ${bodyClassName}`}>
          {children}
        </div>

        {/* Étage 3 : Pied de page fixe */}
        {footer && (
          <div className="shrink-0 border-t-2 border-dashed border-cordel-master-dark/20 p-4 bg-[var(--theme-bg)] flex justify-end items-center gap-2 pb-[max(env(safe-area-inset-bottom),1rem)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
