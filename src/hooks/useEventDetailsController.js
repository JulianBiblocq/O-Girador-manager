import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { executeEventOrPollDeletion } from '../utils/eventDeletionUtils';
import { useTranslation } from '../components/LanguageContext';

/**
 * Hook personnalisé pour contrôler l'état, la synchronisation Firestore
 * et la modale Cordel de suppression (silencieuse ou notifiée) d'un événement ou sondage.
 * Utilise une ref stable pour onClose afin de ne jamais réabonner onSnapshot lors d'un re-render parent.
 */
export function useEventDetailsController(event, onClose, propT, currentUserId = null) {
  const { t: contextT } = useTranslation();
  const tr = typeof propT === 'function' ? propT : contextT;
  const [liveEventData, setLiveEventData] = useState(null);
  const [isEditingEvent, setIsEditingEvent] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [savingEvent, setSavingEvent] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingEvent, setDeletingEvent] = useState(false);
  const toastTimerRef = useRef(null);
  const scrollTimerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  // Synchronisation en temps réel du document d'événement spécifique (garde auth/démo incluse)
  const eventId = event?.id || null;
  const canQueryLive = Boolean(currentUserId || auth?.currentUser?.uid) || isDemoMode();
  useEffect(() => {
    if (!eventId || !canQueryLive) return undefined;

    const eventRef = doc(db, 'events', eventId);
    const unsubscribe = onSnapshot(
      eventRef,
      (docSnap) => {
        if (docSnap.exists()) {
          setLiveEventData({ id: docSnap.id, ...docSnap.data() });
        } else {
          if (typeof window !== 'undefined') {
            const urlEventId = new URLSearchParams(window.location.search).get('eventId');
            if (urlEventId && urlEventId !== eventId) return;
          }
          if (onCloseRef.current) onCloseRef.current();
        }
      },
      (err) => {
        console.error('useEventDetailsController - Erreur snapshot live document :', err);
      }
    );
    return () => unsubscribe();
  }, [eventId, canQueryLive]);

  const activeEvent = useMemo(() => {
    if (liveEventData && liveEventData.id === event?.id) {
      return { ...event, ...liveEventData };
    }
    return event;
  }, [event, liveEventData]);

  // Bandeau de feedback non bloquant : timer suivi et nettoyé au démontage
  const showToast = useCallback((message, durationMs = 3000) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(message);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), durationMs);
  }, []);

  // Défilement différé vers le plan de scène, timer suivi et nettoyé au démontage
  const scrollToStageLayout = useCallback(() => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      document.getElementById('event-stage-layout')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
  }, []);

  // Ouvre la modale Cordel à 3 choix (remplace l'ancienne confirmation générique)
  const handleDeleteEvent = useCallback(() => {
    if (!activeEvent?.id) return;
    setIsDeleteModalOpen(true);
  }, [activeEvent?.id]);

  // Exécute la suppression effective selon le choix ({ sendPush: false | true })
  const handleConfirmDeleteEvent = useCallback(
    async ({ sendPush = false } = {}) => {
      if (!activeEvent?.id || deletingEvent) return;
      setDeletingEvent(true);
      try {
        await executeEventOrPollDeletion({
          db,
          event: activeEvent,
          actorUid: currentUserId,
          sendPush: Boolean(sendPush)
        });
        setIsDeleteModalOpen(false);
        if (onCloseRef.current) onCloseRef.current();
      } catch (err) {
        console.error('useEventDetailsController - Erreur lors de la suppression :', err);
        showToast(tr('eventAgendaExtraUi.deleteEventError'));
      } finally {
        setDeletingEvent(false);
      }
    },
    [activeEvent, currentUserId, deletingEvent, showToast, tr]
  );

  const toggleEditing = useCallback(() => setIsEditingEvent((prev) => !prev), []);

  return {
    activeEvent,
    isEditingEvent,
    setIsEditingEvent,
    toggleEditing,
    toastMessage,
    setToastMessage,
    showToast,
    scrollToStageLayout,
    savingEvent,
    setSavingEvent,
    handleDeleteEvent,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    deletingEvent,
    handleConfirmDeleteEvent
  };
}
