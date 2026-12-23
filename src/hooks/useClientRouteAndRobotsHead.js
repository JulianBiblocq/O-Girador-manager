import { useEffect } from 'react';
import { sanitizeLockedVitrinePathname } from '../utils/vitrineLockUtils';

/**
 * Synchronise une balise `<meta name="robots">` unique dans `document.head`.
 */
function upsertRobotsMeta(content) {
  if (typeof document === 'undefined' || !document.head) return;
  const existing = Array.from(document.head.querySelectorAll('meta[name="robots"]'));
  if (existing.length === 0) {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'robots');
    meta.setAttribute('content', content);
    document.head.appendChild(meta);
    return;
  }
  existing[0].setAttribute('content', content);
  existing.slice(1).forEach((el) => el.parentNode?.removeChild(el));
}

/**
 * Détermine la directive robots cliente selon l'hôte, le mode Vitrine et la route active.
 */
export function resolveClientRobotsDirective({ hostname = '', pathname = '/', isVitrineMode = false } = {}) {
  const lowerHost = String(hostname || '').trim().toLowerCase();
  const normPath = String(pathname || '/').split(/[?#]/)[0].trim().toLowerCase() || '/';
  const isPrivateHost = lowerHost.includes('organizador') || lowerHost.includes('manager') || lowerHost === 'localhost' || lowerHost === '127.0.0.1';
  const isPrivateRoute = /^\/(?:app|setup|login|invite|rejoindre)(?:\/|$)/.test(normPath);
  if (isPrivateHost || isPrivateRoute || !isVitrineMode) {
    return 'noindex, nofollow';
  }
  return 'index, follow';
}

/**
 * Hook de nettoyage initial d'URL (`_upd`, routes privées sur domaine Vitrine verrouillé)
 * et d'étanchéité dynamique `<meta name="robots">` entre Organizador (privé) et Mostrador (public).
 */
export function useClientRouteAndRobotsHead({ currentRoute = '/', isVitrineMode = false } = {}) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      let mutated = false;
      if (url.searchParams.has('_upd')) {
        url.searchParams.delete('_upd');
        mutated = true;
      }
      const safePath = sanitizeLockedVitrinePathname(url.hostname, url.pathname);
      if (safePath !== url.pathname) {
        url.pathname = safePath;
        mutated = true;
      }
      if (mutated) {
        window.history.replaceState({}, document.title, url.pathname + (url.search || '') + url.hash);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const directive = resolveClientRobotsDirective({
      hostname: window.location.hostname || '',
      pathname: currentRoute || window.location.pathname || '/',
      isVitrineMode
    });
    upsertRobotsMeta(directive);
  }, [currentRoute, isVitrineMode]);
}
