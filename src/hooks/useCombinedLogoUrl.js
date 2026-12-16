import { useState, useEffect } from 'react';

/**
 * Synchronise l'URL du sceau combiné généré par `App.jsx` (favicon ou événement `combined-logo-ready`).
 */
export function useCombinedLogoUrl() {
  const [combinedLogoUrl, setCombinedLogoUrl] = useState(null);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const favicon = document.querySelector('link#favicon') || document.querySelector('link[rel="icon"]');
    if (favicon?.href?.startsWith('data:image')) {
      setCombinedLogoUrl(favicon.href);
    }
    const handleLogoReady = (event) => setCombinedLogoUrl(event.detail);
    window.addEventListener('combined-logo-ready', handleLogoReady);
    return () => window.removeEventListener('combined-logo-ready', handleLogoReady);
  }, []);

  return combinedLogoUrl;
}
