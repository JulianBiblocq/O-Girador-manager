import { useEffect } from 'react';

/**
 * Verrouille le défilement global de la page lorsqu'une vue plein écran (ex. `ThreadView`)
 * est montée afin d'éliminer tout double scroll sur mobile et desktop.
 */
export function useLockBodyScroll(active = true) {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return undefined;
    const origBody = document.body.style.overflow;
    const origHtml = document.documentElement.style.overflow;
    const origOver = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = origBody;
      document.documentElement.style.overflow = origHtml;
      document.body.style.overscrollBehavior = origOver;
    };
  }, [active]);
}
