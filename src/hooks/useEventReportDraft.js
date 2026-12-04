import { useState, useEffect, useRef, useCallback } from 'react';
import { useSafeLocalDraft, readSafeLocalDraft } from './useSafeLocalDraft.js';

/** Vérifie qu'un brouillon local de compte-rendu contient des points ou notes exploitables. */
export function isReportDraftNonEmpty(points) {
  if (!Array.isArray(points) || points.length === 0) return false;
  return points.some((p) => Boolean(
    (typeof p?.titre === 'string' && p.titre.trim()) ||
    (typeof p?.notesCR === 'string' && p.notesCR.trim())
  ));
}

/** Résout les points initiaux ODJ/CR en restaurant un brouillon local plus récent que Firestore. */
function resolveInitialReportPoints(storageKey, event) {
  const remotePoints = Array.isArray(event?.pointsOrdreDuJour) ? event.pointsOrdreDuJour : [];
  const remoteUpdatedAt = event?.compteRenduUpdatedAt || event?.updatedAt || null;
  const localDraft = readSafeLocalDraft(storageKey, {
    remoteUpdatedAt,
    isNonEmpty: isReportDraftNonEmpty
  });

  if (localDraft && Array.isArray(localDraft.value)) {
    if (JSON.stringify(localDraft.value) !== JSON.stringify(remotePoints)) {
      return { points: localDraft.value, restored: true, savedAt: localDraft.savedAt };
    }
  }
  return { points: remotePoints, restored: false, savedAt: null };
}

/**
 * Hook anti-effacement pour le compte-rendu de réunion :
 * hydratation unique par event.id, bouclier isDirty + focus textarea,
 * suivi de version anti-race réseau et filet localStorage synchrone.
 */
export function useEventReportDraft(event) {
  const eventId = event?.id || null;
  const storageKey = eventId ? `organizador_draft_cr_${eventId}` : null;

  const { saveDraft, clearDraft, isRestored, setIsRestored, markRestored } = useSafeLocalDraft(storageKey);

  const initialBundleRef = useRef(null);
  if (!initialBundleRef.current) {
    initialBundleRef.current = resolveInitialReportPoints(storageKey, event);
  }

  const [localPoints, setLocalPointsState] = useState(() => initialBundleRef.current.points);
  const [isDirty, setIsDirty] = useState(() => Boolean(initialBundleRef.current.restored));

  const latestPointsRef = useRef(localPoints);
  latestPointsRef.current = localPoints;
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const initializedEventIdRef = useRef(eventId);
  const editVersionRef = useRef(initialBundleRef.current.restored ? 1 : 0);
  const draftContainerRef = useRef(null);
  const latestEventRef = useRef(event);
  latestEventRef.current = event;

  // Vérifie si un <textarea> du compte-rendu détient actuellement le focus clavier
  const isReportTextareaFocused = useCallback(() => {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    if (!active || active.tagName !== 'TEXTAREA') return false;
    if (draftContainerRef.current && draftContainerRef.current.contains(active)) return true;
    return active.dataset?.reportNotesField === 'true';
  }, []);

  // Notifier l'état de restauration si un brouillon local a été chargé au montage
  useEffect(() => {
    if (initialBundleRef.current?.restored) {
      markRestored(initialBundleRef.current.savedAt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydratation unique lors d'un changement d'identifiant d'événement
  useEffect(() => {
    if (!eventId || initializedEventIdRef.current === eventId) return;
    initializedEventIdRef.current = eventId;

    const resolved = resolveInitialReportPoints(storageKey, latestEventRef.current);
    latestPointsRef.current = resolved.points;
    setLocalPointsState(resolved.points);
    isDirtyRef.current = resolved.restored;
    setIsDirty(resolved.restored);
    editVersionRef.current = resolved.restored ? 1 : 0;

    if (resolved.restored) {
      markRestored(resolved.savedAt);
    } else {
      setIsRestored(false);
    }
  }, [eventId, storageKey, markRestored, setIsRestored]);

  // Synchronisation Firestore protégée : strictement bloquée si isDirty OU focus dans un textarea
  useEffect(() => {
    if (!eventId || initializedEventIdRef.current !== eventId) return;
    if (isDirtyRef.current || isReportTextareaFocused()) return;

    const incoming = Array.isArray(event?.pointsOrdreDuJour) ? event.pointsOrdreDuJour : [];
    if (JSON.stringify(incoming) === JSON.stringify(latestPointsRef.current)) return;

    latestPointsRef.current = incoming;
    setLocalPointsState(incoming);
  }, [eventId, event?.pointsOrdreDuJour, isReportTextareaFocused]);

  // Saisie clavier : passage immédiat isDirty + sauvegarde synchrone dans localStorage
  const handleNotesChange = useCallback((pointId, value) => {
    editVersionRef.current += 1;
    isDirtyRef.current = true;
    setIsDirty(true);

    const nextPoints = latestPointsRef.current.map((p) => (
      p.id === pointId ? { ...p, notesCR: value } : p
    ));
    latestPointsRef.current = nextPoints;
    saveDraft(nextPoints);

    setLocalPointsState((prev) => prev.map((p) => (
      p.id === pointId ? { ...p, notesCR: value } : p
    )));
  }, [saveDraft]);

  // Concaténation fonctionnelle de la dictée vocale (n'écrase jamais la saisie existante)
  const appendSpeechToPoint = useCallback((pointId, transcript) => {
    const cleanText = String(transcript || '').trim();
    if (!cleanText) return null;

    editVersionRef.current += 1;
    const version = editVersionRef.current;
    isDirtyRef.current = true;
    setIsDirty(true);

    const concatPoint = (list) => list.map((p) => {
      if (p.id !== pointId) return p;
      const currentNotes = p.notesCR || '';
      const separator = currentNotes ? ' ' : '';
      return { ...p, notesCR: currentNotes + separator + cleanText };
    });

    const nextPoints = concatPoint(latestPointsRef.current);
    latestPointsRef.current = nextPoints;
    saveDraft(nextPoints);
    setLocalPointsState((prev) => concatPoint(prev));
    return { updatedPoints: nextPoints, version };
  }, [saveDraft]);

  // Mutation structurelle locale (ajout, renommage, suppression, réordonnancement, import ODJ)
  const mutateLocalPoints = useCallback((updater, { markDirty = true } = {}) => {
    editVersionRef.current += 1;
    const version = editVersionRef.current;
    const nextPoints = typeof updater === 'function' ? updater(latestPointsRef.current) : updater;
    latestPointsRef.current = nextPoints;

    if (markDirty) {
      isDirtyRef.current = true;
      setIsDirty(true);
      saveDraft(nextPoints);
    }
    setLocalPointsState((prev) => (typeof updater === 'function' ? updater(prev) : nextPoints));
    return { updatedPoints: nextPoints, version };
  }, [saveDraft]);

  // Acquitte isDirty et purge localStorage uniquement si aucune nouvelle frappe n'a eu lieu
  const markSavedIfCurrent = useCallback((savedVersion) => {
    if (savedVersion !== undefined && editVersionRef.current !== savedVersion) return false;
    isDirtyRef.current = false;
    setIsDirty(false);
    clearDraft();
    return true;
  }, [clearDraft]);

  const getCurrentEditVersion = useCallback(() => editVersionRef.current, []);

  // Ignore un brouillon local restauré et recharge la version Firestore
  const discardRestoredDraft = useCallback(() => {
    const remotePoints = Array.isArray(latestEventRef.current?.pointsOrdreDuJour)
      ? latestEventRef.current.pointsOrdreDuJour
      : [];
    latestPointsRef.current = remotePoints;
    setLocalPointsState(remotePoints);
    isDirtyRef.current = false;
    setIsDirty(false);
    clearDraft();
  }, [clearDraft]);

  return {
    localPoints, latestPointsRef, isDirty, isDraftRestored: isRestored,
    draftContainerRef, handleNotesChange, appendSpeechToPoint,
    mutateLocalPoints, markSavedIfCurrent, getCurrentEditVersion, discardRestoredDraft
  };
}

export default useEventReportDraft;
