/**
 * Nettoyage des paramètres d'URL transitoires (ex. `threadId`, `eventId`) lors des navigations internes.
 * Extrait de `App.jsx` (protocole anti-monolithe).
 */

export function cleanUrlParams(keys = ['threadId', 'eventId']) {
  const searchParams = new URLSearchParams(window.location.search);
  let changed = false;
  keys.forEach((key) => {
    if (searchParams.has(key)) {
      searchParams.delete(key);
      changed = true;
    }
  });
  if (changed) {
    const basePath = window.location.pathname.startsWith('/app') ? window.location.pathname : '/app';
    const cleanUrl = basePath + (searchParams.toString() ? `?${searchParams.toString()}` : '');
    const stateUpdate = {};
    keys.forEach((key) => {
      stateUpdate[key] = null;
    });
    window.history.replaceState({ ...window.history.state, ...stateUpdate }, '', cleanUrl);
  }
}
