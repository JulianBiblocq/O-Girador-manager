/**
 * Utilitaires de détection DOM (avec attente MutationObserver ~900 ms) et de calcul
 * géométrique du parcours guidé (`PoleTourOverlay`), respectant les variables Cordel.
 */

export const TOUR_SPOTLIGHT_PADDING = 6;

/**
 * Recherche dans le DOM l'élément porteur de l'attribut `data-tour` de l'étape courante,
 * avec repli sur la convention `${tabId}-step-${stepIndex + 1}`.
 */
export function findPoleTourTargetElement(targetKey, tabId, stepIndex) {
  if (typeof document === 'undefined') return null;
  let element = null;
  if (targetKey) {
    element = document.querySelector(`[data-tour="${targetKey}"]`);
  }
  if (!element && tabId) {
    element = document.querySelector(`[data-tour="${tabId}-step-${stepIndex + 1}"]`);
  }
  return element;
}

/**
 * Mesure les coordonnées visibles d'un élément DOM ; retourne `null` s'il est masqué ou replié.
 */
export function measureVisibleTargetRect(element) {
  if (!element || typeof element.getBoundingClientRect !== 'function') return null;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    bottom: rect.bottom,
    right: rect.right
  };
}

/**
 * Attend l'apparition d'une cible DOM après changement de pôle/onglet (composants lazy)
 * via `MutationObserver` jusqu'à `timeoutMs` (~900 ms), puis bascule gracieusement vers `null`.
 */
export function waitForTargetElement(targetKey, tabId, stepIndex, { timeoutMs = 900 } = {}) {
  if (typeof document === 'undefined') {
    return { promise: Promise.resolve({ element: null, rect: null }), cancel: () => {} };
  }

  const initialEl = findPoleTourTargetElement(targetKey, tabId, stepIndex);
  const initialRect = measureVisibleTargetRect(initialEl);
  if (initialEl && initialRect) {
    return {
      promise: Promise.resolve({ element: initialEl, rect: initialRect }),
      cancel: () => {}
    };
  }

  let settled = false;
  let observer = null;
  let timer = null;
  let resolveFn = null;

  const cleanup = () => {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const promise = new Promise((resolve) => {
    resolveFn = resolve;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const tryResolve = () => {
      const el = findPoleTourTargetElement(targetKey, tabId, stepIndex);
      const rect = measureVisibleTargetRect(el);
      if (el && rect) finish({ element: el, rect });
    };

    if (typeof MutationObserver !== 'undefined' && document.body) {
      observer = new MutationObserver(tryResolve);
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    }

    timer = setTimeout(() => {
      const el = findPoleTourTargetElement(targetKey, tabId, stepIndex);
      const rect = measureVisibleTargetRect(el);
      finish({ element: el && rect ? el : null, rect });
    }, timeoutMs);
  });

  const cancel = () => {
    if (settled) return;
    settled = true;
    cleanup();
    if (resolveFn) resolveFn({ element: null, rect: null });
  };

  return { promise, cancel };
}

/**
 * Calcule le style du halo découpé (spotlight) et le placement adaptatif de l'infobulle Cordel.
 */
export function computePoleTourLayout({ targetFound, targetRect, padding = TOUR_SPOTLIGHT_PADDING }) {
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;

  if (!targetFound || !targetRect) {
    return {
      spotlightStyle: null,
      placementClass: 'popover-centered',
      popoverStyle: {
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: `${Math.min(420, viewportW - 32)}px`,
        zIndex: 9999
      }
    };
  }

  const spotlightStyle = {
    position: 'fixed',
    top: `${targetRect.top - padding}px`,
    left: `${targetRect.left - padding}px`,
    width: `${targetRect.width + padding * 2}px`,
    height: `${targetRect.height + padding * 2}px`,
    borderRadius: '8px',
    boxShadow: '0 0 0 9999px color-mix(in srgb, var(--color-encre-noire, #181716) 74%, transparent)',
    border: '2px dashed var(--color-cordel-ocre)',
    pointerEvents: 'none',
    zIndex: 9998,
    transition: 'top 0.22s ease-out, left 0.22s ease-out, width 0.22s ease-out, height 0.22s ease-out'
  };

  const popoverWidth = Math.min(390, viewportW - 24);
  const spaceBelow = viewportH - (targetRect.bottom + padding);
  const spaceAbove = targetRect.top - padding;
  let idealLeft = targetRect.left + targetRect.width / 2 - popoverWidth / 2;
  idealLeft = Math.max(12, Math.min(idealLeft, viewportW - popoverWidth - 12));

  if (spaceBelow >= 220 || spaceBelow > spaceAbove) {
    return {
      spotlightStyle,
      placementClass: 'popover-below',
      popoverStyle: {
        position: 'fixed',
        top: `${Math.min(targetRect.bottom + padding + 12, viewportH - 240)}px`,
        left: `${idealLeft}px`,
        width: `${popoverWidth}px`,
        zIndex: 9999
      }
    };
  }

  return {
    spotlightStyle,
    placementClass: 'popover-above',
    popoverStyle: {
      position: 'fixed',
      bottom: `${Math.max(12, viewportH - (targetRect.top - padding) + 12)}px`,
      left: `${idealLeft}px`,
      width: `${popoverWidth}px`,
      zIndex: 9999
    }
  };
}
