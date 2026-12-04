import { useState, useCallback, useEffect, useRef } from 'react';

/** Convertit un horodatage (ISO, Firestore Timestamp ou ms) en millisecondes. */
export function toTimestampMs(rawValue) {
  if (!rawValue) return 0;
  if (typeof rawValue === 'number') return Number.isFinite(rawValue) ? rawValue : 0;
  if (typeof rawValue === 'string') {
    const parsed = Date.parse(rawValue);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof rawValue === 'object') {
    if (typeof rawValue.toMillis === 'function') return rawValue.toMillis();
    if (typeof rawValue.seconds === 'number') return rawValue.seconds * 1000;
  }
  return 0;
}

/** Lit et valide un brouillon local dans localStorage s'il est plus récent que Firestore. */
export function readSafeLocalDraft(storageKey, { remoteUpdatedAt = null, isNonEmpty = null } = {}) {
  if (!storageKey || typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !('value' in parsed)) return null;
    const savedAt = toTimestampMs(parsed.savedAt);
    const remoteMs = toTimestampMs(remoteUpdatedAt);
    if (remoteMs > 0 && savedAt > 0 && savedAt <= remoteMs) return null;
    const hasContent = typeof isNonEmpty === 'function' ? isNonEmpty(parsed.value) : Boolean(parsed.value);
    if (!hasContent) return null;
    return { value: parsed.value, savedAt };
  } catch {
    return null;
  }
}

/**
 * Hook léger (< 90 lignes) de filet de sécurité localStorage synchrone anti-perte de saisie.
 */
export function useSafeLocalDraft(storageKey) {
  const [restoredState, setRestoredState] = useState({ key: storageKey, restored: false, savedAt: null });
  const keyRef = useRef(storageKey);

  useEffect(() => {
    keyRef.current = storageKey;
  }, [storageKey]);

  const isRestored = restoredState.key === storageKey && restoredState.restored;
  const restoredAt = isRestored ? restoredState.savedAt : null;

  const readDraft = useCallback((options = {}) => readSafeLocalDraft(storageKey || keyRef.current, options), [storageKey]);

  const saveDraft = useCallback((value) => {
    const activeKey = storageKey || keyRef.current;
    if (!activeKey || typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(activeKey, JSON.stringify({ value, savedAt: Date.now() }));
    } catch {
      // Ignorer les restrictions de quota ou de navigation privée
    }
  }, [storageKey]);

  const clearDraft = useCallback(() => {
    const activeKey = storageKey || keyRef.current;
    if (activeKey && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(activeKey);
      } catch {
        // Ignorer les erreurs d'accès localStorage
      }
    }
    setRestoredState({ key: activeKey, restored: false, savedAt: null });
  }, [storageKey]);

  const setIsRestored = useCallback((val) => {
    setRestoredState({ key: storageKey, restored: Boolean(val), savedAt: val ? Date.now() : null });
  }, [storageKey]);

  const markRestored = useCallback((savedAt = null) => {
    setRestoredState({ key: storageKey, restored: true, savedAt: savedAt || Date.now() });
  }, [storageKey]);

  return { readDraft, saveDraft, clearDraft, isRestored, setIsRestored, restoredAt, markRestored };
}

export default useSafeLocalDraft;
