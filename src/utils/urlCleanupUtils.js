/**
 * Nettoyage des paramètres d'URL transitoires (ex. `threadId`, `eventId`) lors des navigations internes.
 * Extrait de `App.jsx` (protocole anti-monolithe).
 */

/**
 * Indique si `eventId` doit être purgé de l'URL lors d'une navigation vers `viewName`.
 * Préserve `eventId` pour `agenda`, `studio-events`, `studio-social` ou si explicitement transmis.
 */
export function shouldCleanEventIdOnNavigate(viewName, extraOptions = null) {
  return (
    viewName !== 'agenda' &&
    viewName !== 'studio-events' &&
    viewName !== 'studio-social' &&
    !extraOptions?.eventId
  );
}

/**
 * Met à jour un paramètre dans la barre d'adresse via `history.pushState`.
 */
export function pushUrlParam(key, value) {
  const searchParams = new URLSearchParams(window.location.search);
  searchParams.set(key, value);
  window.history.pushState(
    { ...window.history.state, [key]: value },
    '',
    `${window.location.pathname}?${searchParams.toString()}`
  );
}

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
