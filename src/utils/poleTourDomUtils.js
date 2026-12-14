/**
 * Utilitaires de détection DOM et d'attente lazy (`MutationObserver`)
 * pour les cibles `data-tour` du parcours guidé (`PoleTourOverlay`).
 */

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
