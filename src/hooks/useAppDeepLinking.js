import { useEffect, useRef } from 'react';
import { isLockedVitrineHost } from '../utils/vitrineLockUtils';
import { resolveInternalDestination, extractDeepLinkTarget } from '../utils/megaphoneNavigationUtils';
import { isDemoMode } from '../demo/demoManager';

/**
 * Hook dédié au Deep Linking interne (cold load, popstate navigateur et clic notification FCM).
 * Isolé sur des dépendances scalaires (userUid, hasProfile) pour ne JAMAIS re-déclencher
 * de navigation ni de PopStateEvent synthétique lorsque profileData ou les tags se rafraîchissent
 * (ex. heartbeat de présence toutes les 2,5 min ou synchronisation pushDiagnostics).
 */
export function useAppDeepLinking({
  isVitrineMode,
  userUid,
  hasProfile,
  canUserAccessTresorerie,
  canAccessTreasuryTab = null,
  initialDeepLinkRef,
  setCurrentPole,
  setCurrentTab,
  setCurrentRoute,
  setForumInitialTab,
  setActiveConversationId,
  setActivePrivateChatUserId
}) {
  const canAccessTresorerieRef = useRef(canUserAccessTresorerie);
  const canAccessTreasuryTabRef = useRef(canAccessTreasuryTab);
  useEffect(() => {
    canAccessTresorerieRef.current = canUserAccessTresorerie;
    canAccessTreasuryTabRef.current = canAccessTreasuryTab;
  }, [canUserAccessTresorerie, canAccessTreasuryTab]);

  const hasProcessedInitialRef = useRef(false);

  // Réinitialiser le verrou lors d'une déconnexion effective
  useEffect(() => {
    if (!userUid) {
      hasProcessedInitialRef.current = false;
    }
  }, [userUid]);

  useEffect(() => {
    if (
      isVitrineMode ||
      (typeof window !== 'undefined' && isLockedVitrineHost(window.location.hostname)) ||
      !userUid ||
      !hasProfile
    ) {
      return undefined;
    }

    const handleDeepLinkNavigation = (overridePath = null, { fromPopState = false, fromInitial = false } = {}) => {
      if (typeof window === 'undefined' || isLockedVitrineHost(window.location.hostname)) return;

      const currentBrowserUrl = window.location.pathname + window.location.search;
      const capturedInitial = fromInitial && initialDeepLinkRef.current ? initialDeepLinkRef.current : '';
      const rawPath = overridePath || capturedInitial || currentBrowserUrl;
      if (!rawPath) return;

      if (fromInitial && initialDeepLinkRef.current) {
        initialDeepLinkRef.current = '';
      }

      const { searchParams, targetFromQuery } = extractDeepLinkTarget(rawPath);
      if (targetFromQuery) {
        searchParams.delete('target');
        searchParams.delete('redirect');
        searchParams.delete('url');
        searchParams.delete('destination');
      }

      const resolved = resolveInternalDestination(rawPath, {
        hasAccessTresorerie: canAccessTresorerieRef.current,
        canAccessTreasuryTab: canAccessTreasuryTabRef.current
      });
      const eventId = resolved?.eventId || null;
      const threadId = resolved?.threadId || null;

      // Sur un popstate dont l'état d'historique gère déjà le tableau de bord, ne pas détourner de pôle
      const preserveDashboardState = fromPopState && window.history.state?.currentPole === 'accueil' && !overridePath;

      if (resolved && !preserveDashboardState) {
        setCurrentPole(resolved.poleId);
        setCurrentTab(resolved.tabId);

        if (resolved.tabId === 'agenda') {
          if (eventId) searchParams.set('eventId', eventId);
          if (resolved.eventTab) searchParams.set('tab', resolved.eventTab);
        } else if (resolved.tabId === 'forum') {
          if (resolved.forumInitialTab) setForumInitialTab(resolved.forumInitialTab);
          if (resolved.conversationId) setActiveConversationId(resolved.conversationId);
          if (resolved.chatUserId) setActivePrivateChatUserId(resolved.chatUserId);
          if (threadId) searchParams.set('threadId', threadId);
        } else if (resolved.scrollToId) {
          setTimeout(() => {
            document.getElementById(resolved.scrollToId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 150);
        }
      }

      // Préserver impérativement ?demo=true lors de toute réécriture /demo -> /app
      if (isDemoMode() || rawPath.startsWith('/demo')) {
        searchParams.set('demo', 'true');
      }

      setCurrentRoute('/app');
      const finalQuery = searchParams.toString();
      const finalUrl = '/app' + (finalQuery ? `?${finalQuery}` : '');
      const nextHistoryState = {
        ...(window.history.state || {}),
        ...(resolved && !preserveDashboardState ? { currentPole: resolved.poleId, currentTab: resolved.tabId } : {}),
        eventId,
        threadId
      };

      if (finalUrl !== currentBrowserUrl || overridePath) {
        window.history.replaceState(nextHistoryState, '', finalUrl);
      }

      // Ne jamais émettre de PopStateEvent synthétique depuis un écouteur popstate (anti-boucle / anti-fermeture)
      if (eventId && !fromPopState && (overridePath || finalUrl !== currentBrowserUrl)) {
        window.dispatchEvent(new PopStateEvent('popstate', { state: nextHistoryState }));
      }
    };

    if (!hasProcessedInitialRef.current) {
      hasProcessedInitialRef.current = true;
      handleDeepLinkNavigation(null, { fromInitial: true });
    }

    const handlePopState = () => {
      handleDeepLinkNavigation(null, { fromPopState: true });
    };
    window.addEventListener('popstate', handlePopState);

    const handleSWMessage = (event) => {
      if (event.data && event.data.type === 'NOTIFICATION_CLICK' && event.data.url) {
        handleDeepLinkNavigation(event.data.url, { fromPopState: false });
      }
    };
    navigator.serviceWorker?.addEventListener('message', handleSWMessage);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      navigator.serviceWorker?.removeEventListener('message', handleSWMessage);
    };
  }, [
    isVitrineMode,
    userUid,
    hasProfile,
    initialDeepLinkRef,
    setCurrentPole,
    setCurrentTab,
    setCurrentRoute,
    setForumInitialTab,
    setActiveConversationId,
    setActivePrivateChatUserId
  ]);
}

export default useAppDeepLinking;
