import { useEffect, useRef } from 'react';

/**
 * Met à jour l'URL navigateur pour sélectionner un événement (et optionnellement son onglet initial).
 */
export function pushEventSelectionToUrl(eventId, initialTab = null) {
  if (typeof window === 'undefined' || !eventId) return;
  const newUrl = new URL(window.location.href);
  newUrl.searchParams.set('eventId', eventId);
  if (initialTab) {
    newUrl.searchParams.set('tab', initialTab);
  } else {
    newUrl.searchParams.delete('tab');
  }
  window.history.pushState(
    { ...(window.history.state || {}), eventId, tab: initialTab || null },
    '',
    newUrl.toString()
  );
}

/**
 * Extrait l'identifiant d'événement éventuellement présent dans l'URL (?eventId=... ou /events/:id).
 */
function readEventIdFromUrl() {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const queryId = searchParams.get('eventId');
  if (queryId) return queryId;
  if (window.location.pathname) {
    const match = window.location.pathname.match(/\/events\/([^/?#]+)/);
    if (match) return match[1];
  }
  return null;
}

/**
 * Synchronise l'événement sélectionné dans WidgetAgenda avec l'URL et l'historique navigateur.
 * Utilise des refs stables pour éviter tout déclenchement sur re-render parent (ex. présence 30s)
 * et empêche les remplacements redondants de selectedEvent sur les ticks onSnapshot.
 */
export function useAgendaUrlSync({
  privacyFilteredEvents,
  loading,
  selectedEventId,
  setSelectedEvent,
  onFocusModeChange
}) {
  const setSelectedEventRef = useRef(setSelectedEvent);
  const onFocusModeChangeRef = useRef(onFocusModeChange);
  const selectedEventIdRef = useRef(selectedEventId);

  useEffect(() => {
    setSelectedEventRef.current = setSelectedEvent;
    onFocusModeChangeRef.current = onFocusModeChange;
    selectedEventIdRef.current = selectedEventId;
  }, [setSelectedEvent, onFocusModeChange, selectedEventId]);

  const hadUrlEventIdRef = useRef(Boolean(readEventIdFromUrl()));

  useEffect(() => {
    const syncFromUrl = (isPopState = false) => {
      const targetEventId = readEventIdFromUrl();

      if (targetEventId) {
        hadUrlEventIdRef.current = true;
        if (privacyFilteredEvents.length > 0) {
          const matchedEvent = privacyFilteredEvents.find((e) => e.id === targetEventId);
          if (matchedEvent) {
            if (selectedEventIdRef.current !== matchedEvent.id) {
              setSelectedEventRef.current(matchedEvent);
            }
            if (onFocusModeChangeRef.current) {
              onFocusModeChangeRef.current(true);
            }
          } else {
            if (selectedEventIdRef.current !== null) {
              setSelectedEventRef.current(null);
            }
            if (onFocusModeChangeRef.current) {
              onFocusModeChangeRef.current(false);
            }
          }
        } else if (!loading) {
          if (selectedEventIdRef.current !== null) {
            setSelectedEventRef.current(null);
          }
          if (onFocusModeChangeRef.current) {
            onFocusModeChangeRef.current(false);
          }
        }
      } else if (isPopState || hadUrlEventIdRef.current) {
        hadUrlEventIdRef.current = false;
        if (selectedEventIdRef.current !== null) {
          setSelectedEventRef.current(null);
        }
        if (onFocusModeChangeRef.current) {
          onFocusModeChangeRef.current(false);
        }
      }
    };

    const handlePopState = () => syncFromUrl(true);
    window.addEventListener('popstate', handlePopState);
    syncFromUrl(false);

    return () => window.removeEventListener('popstate', handlePopState);
  }, [privacyFilteredEvents, loading]);
}

export default useAgendaUrlSync;
