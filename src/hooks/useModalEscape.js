import { useEffect, useRef } from 'react';

/**
 * Hook d'accessibilité pour écouter la touche Échap (Escape)
 * et déclencher la fermeture d'une modale ou d'un tiroir d'interface.
 * Stocke onClose dans une ref afin d'éviter tout réabonnement lors d'un re-render parent.
 *
 * @param {Function|boolean} arg1 Callback onClose ou booléen isOpen
 * @param {boolean|Function} [arg2] Condition d'activation ou callback onClose
 * @param {boolean} [arg3] Drapeau isSaving bloquant la fermeture
 */
export function useModalEscape(arg1, arg2, arg3) {
  // Supporte les signatures (onClose, isActive) et (isOpen, onClose, isSaving)
  const onClose = typeof arg1 === 'function' ? arg1 : (typeof arg2 === 'function' ? arg2 : null);
  const isActive = typeof arg1 === 'boolean' ? (arg1 && !arg3) : Boolean(arg2 ?? true);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isActive) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && typeof onCloseRef.current === 'function') {
        event.stopPropagation();
        console.trace("⚠️ FERMETURE MODALE DÉCLENCHÉE PAR : useModalEscape (touche Échap)");
        onCloseRef.current(event);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isActive]);
}

export default useModalEscape;
