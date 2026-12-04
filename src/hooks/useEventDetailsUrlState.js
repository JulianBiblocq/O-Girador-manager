import { useState, useEffect, useCallback } from 'react';

const ALLOWED_EVENT_TABS = ['rsvp', 'logistics', 'volunteers', 'program', 'admin', 'discussion'];

const readUrlEventTab = () => (
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null
);

const readUrlHubOpen = () => {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  return searchParams.get('openHub') === 'true' || searchParams.get('openCommissions') === 'true';
};

/**
 * Synchronise l'onglet actif d'EventDetails et l'ouverture de la Tour de Contrôle des Commissions
 * avec les paramètres d'URL (?tab=..., ?openHub=true) tout en exposant des callbacks stables.
 */
export function useEventDetailsUrlState() {
  const [activeTab, setActiveTab] = useState(() => {
    const initialTab = readUrlEventTab();
    return initialTab && ALLOWED_EVENT_TABS.includes(initialTab) ? initialTab : 'rsvp';
  });

  const [showCommissionsHub, setShowCommissionsHub] = useState(readUrlHubOpen);

  useEffect(() => {
    const handleUrlChange = () => {
      const nextTab = readUrlEventTab();
      if (nextTab && ALLOWED_EVENT_TABS.includes(nextTab)) {
        setActiveTab(nextTab);
      }
      if (readUrlHubOpen()) {
        setShowCommissionsHub(true);
      }
    };

    window.addEventListener('popstate', handleUrlChange);
    return () => window.removeEventListener('popstate', handleUrlChange);
  }, []);

  const handleSelectTab = useCallback((newTab) => {
    setActiveTab(newTab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location);
      url.searchParams.set('tab', newTab);
      window.history.replaceState({ ...window.history.state, tab: newTab }, '', url.toString());
    }
  }, []);

  const clearCommissionsHubUrlParams = useCallback(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location);
    if (url.searchParams.has('openHub') || url.searchParams.has('openCommissions')) {
      url.searchParams.delete('openHub');
      url.searchParams.delete('openCommissions');
      window.history.replaceState(
        { ...window.history.state, openHub: null, openCommissions: null },
        '',
        url.toString()
      );
    }
  }, []);

  return {
    activeTab,
    setActiveTab,
    handleSelectTab,
    showCommissionsHub,
    setShowCommissionsHub,
    clearCommissionsHubUrlParams
  };
}

export default useEventDetailsUrlState;
