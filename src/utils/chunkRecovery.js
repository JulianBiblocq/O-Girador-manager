/**
 * Utilitaire centralisé et anti-boucle de récupération sur erreur de chunk / module JS obsolète.
 * Désinscrit d'abord les Service Workers actifs avant de vider CacheStorage,
 * puis recharge la page une seule fois maximum par version et par session.
 */

const CHUNK_ERROR_PATTERNS = [
  'Failed to fetch dynamically imported module',
  'Importing a module script failed',
  'Expected a JavaScript-or-Wasm module script',
  'error loading dynamically imported module',
  'MIME type',
  'text/html'
];

let recoveryInFlight = false;
let listenersInstalled = false;

/**
 * Vérifie si l'erreur correspond à un échec de chargement de module ou de MIME-type HTML.
 */
export function isChunkLoadError(reason) {
  const msg = String(reason?.message || reason || '');
  return CHUNK_ERROR_PATTERNS.some((pattern) => msg.includes(pattern));
}

/**
 * Construit la clé `sessionStorage` bornée à la version applicative courante.
 */
export function getRecoveryStorageKey(appVersion) {
  const normalizedVersion = String(appVersion || 'unknown').trim() || 'unknown';
  return `og_chunk_recovery_done_${normalizedVersion}`;
}

/**
 * Résout la version courante de l'application (compatible Node sans `import.meta.env`).
 */
function resolveCurrentAppVersion(explicitVersion) {
  if (explicitVersion) {
    return String(explicitVersion);
  }
  try {
    return import.meta.env?.VITE_APP_VERSION || 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Désinscrit d'abord les Service Workers actifs puis purge tous les espaces CacheStorage.
 * Cet ordre évite de casser `NavigationRoute` sous un Worker encore `clientsClaim`.
 */
export async function unregisterServiceWorkersAndClearCaches({
  nav = typeof navigator !== 'undefined' ? navigator : null,
  winCaches = typeof window !== 'undefined' && 'caches' in window ? window.caches : null
} = {}) {
  if (nav?.serviceWorker?.getRegistrations) {
    try {
      const registrations = await nav.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map((registration) => registration.unregister().catch(() => false))
      );
    } catch {
      // Ignorer pour permettre la purge et la récupération
    }
  }

  if (winCaches?.keys) {
    try {
      const keys = await winCaches.keys();
      await Promise.all(keys.map((key) => winCaches.delete(key).catch(() => false)));
    } catch {
      // Ignorer pour ne pas bloquer le rechargement final
    }
  }
}

/**
 * Tente une récupération unique (max 1 par version et par session) sur erreur de chunk.
 * Retourne `true` si la tentative a été déclenchée, `false` sinon.
 */
export async function tryRecoverFromChunkError(reason, options = {}) {
  if (!options.force && !isChunkLoadError(reason)) {
    return false;
  }

  const storage =
    options.storage !== undefined
      ? options.storage
      : typeof sessionStorage !== 'undefined'
        ? sessionStorage
        : null;
  const nav =
    options.nav !== undefined
      ? options.nav
      : typeof navigator !== 'undefined'
        ? navigator
        : null;
  const winCaches =
    options.winCaches !== undefined
      ? options.winCaches
      : typeof window !== 'undefined' && 'caches' in window
        ? window.caches
        : null;
  const reload =
    options.reload ||
    (() => {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    });
  const storageKey = getRecoveryStorageKey(resolveCurrentAppVersion(options.appVersion));

  if (recoveryInFlight) {
    return false;
  }

  try {
    if (storage && storage.getItem(storageKey) === '1') {
      return false;
    }
    recoveryInFlight = true;
    if (storage) {
      storage.setItem(storageKey, '1');
    }
  } catch {
    recoveryInFlight = true;
  }

  await unregisterServiceWorkersAndClearCaches({ nav, winCaches });
  reload();
  return true;
}

/**
 * Installe de façon idempotente les écouteurs globaux de récupération de chunk.
 */
export function installChunkErrorRecovery(options = {}) {
  if (typeof window === 'undefined' || listenersInstalled) {
    return;
  }
  listenersInstalled = true;

  window.addEventListener('vite:preloadError', (event) => {
    event?.preventDefault?.();
    tryRecoverFromChunkError(event?.payload || event, { ...options, force: true });
  });
  window.addEventListener('error', (event) => {
    tryRecoverFromChunkError(event?.error || event?.message, options);
  });
  window.addEventListener('unhandledrejection', (event) => {
    tryRecoverFromChunkError(event?.reason, options);
  });
}

/**
 * Réinitialise les verrous mémoire (réservé aux tests unitaires automatisés).
 */
export function _resetChunkRecoveryStateForTests() {
  recoveryInFlight = false;
  listenersInstalled = false;
}
