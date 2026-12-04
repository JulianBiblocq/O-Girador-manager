import { useState, useEffect, useRef, useCallback } from 'react';
import { useSafeLocalDraft, readSafeLocalDraft } from './useSafeLocalDraft.js';

const DEFAULT_BUDGET = {
  demande: 0,
  alloue: 0,
  statusArbitrage: 'en_etude',
  motifRefus: '',
  devis: []
};

/**
 * Construit l'état initial normalisé du formulaire d'édition d'une commission.
 */
export function buildCommissionFormData(commission) {
  return {
    titre: commission?.titre || '',
    icone: commission?.icone || '📋',
    description: commission?.description || '',
    referentsIds: Array.isArray(commission?.referentsIds) ? commission.referentsIds : [],
    membresIds: Array.isArray(commission?.membresIds) ? commission.membresIds : [],
    isVolunteerCoordinator: Boolean(commission?.isVolunteerCoordinator),
    modulesActifs: Array.isArray(commission?.modulesActifs) ? commission.modulesActifs : ['jalons'],
    jalons: Array.isArray(commission?.jalons) ? commission.jalons : [],
    budget: commission?.budget ? { ...DEFAULT_BUDGET, ...commission.budget } : { ...DEFAULT_BUDGET },
    creneauxBenevoles: Array.isArray(commission?.creneauxBenevoles) ? commission.creneauxBenevoles : [],
    besoinsMateriel: Array.isArray(commission?.besoinsMateriel) ? commission.besoinsMateriel : []
  };
}

/**
 * Vérifie qu'un brouillon local de commission contient réellement une saisie utile.
 */
export function isCommissionDraftNonEmpty(draft) {
  if (!draft || typeof draft !== 'object') return false;
  return Boolean(
    (typeof draft.titre === 'string' && draft.titre.trim()) ||
    (typeof draft.description === 'string' && draft.description.trim()) ||
    (Array.isArray(draft.jalons) && draft.jalons.length > 0) ||
    (Array.isArray(draft.creneauxBenevoles) && draft.creneauxBenevoles.length > 0) ||
    (Array.isArray(draft.besoinsMateriel) && draft.besoinsMateriel.length > 0) ||
    (Array.isArray(draft.referentsIds) && draft.referentsIds.length > 0)
  );
}

/**
 * Résout l'état initial d'une commission en restaurant un éventuel brouillon local plus récent.
 */
function resolveInitialCommissionState(storageKey, commission) {
  const baseData = buildCommissionFormData(commission);
  const remoteUpdatedAt = commission?.derniereModif || commission?.updatedAt || null;
  const localDraft = readSafeLocalDraft(storageKey, {
    remoteUpdatedAt,
    isNonEmpty: isCommissionDraftNonEmpty
  });

  if (localDraft && localDraft.value && typeof localDraft.value === 'object') {
    const merged = { ...baseData, ...localDraft.value };
    if (JSON.stringify(merged) !== JSON.stringify(baseData)) {
      return { data: merged, restored: true, savedAt: localDraft.savedAt };
    }
  }
  return { data: baseData, restored: false, savedAt: null };
}

/**
 * Hook d'état verrouillé pour CommissionEditModal :
 * - Hydratation unique par clé scalaire (commission?.id || 'new') via initializedKeyRef.
 * - Zéro réécriture de formData sur les ticks onSnapshot temps réel de commission ou event.
 * - Filet de sécurité localStorage synchrone à chaque frappe avec restauration automatique.
 */
export function useCommissionEditForm({ commission = null, eventId = null, commissionKey = null }) {
  const targetKey = commissionKey || commission?.id || 'new';
  const storageKey = eventId ? `organizador_draft_commission_${eventId}_${targetKey}` : null;

  const { saveDraft, clearDraft, isRestored, setIsRestored, markRestored } = useSafeLocalDraft(storageKey);

  const initialBundleRef = useRef(null);
  if (!initialBundleRef.current) {
    initialBundleRef.current = resolveInitialCommissionState(storageKey, commission);
  }

  const [formData, setFormDataState] = useState(() => initialBundleRef.current.data);
  const latestFormDataRef = useRef(formData);
  latestFormDataRef.current = formData;

  const initializedKeyRef = useRef(targetKey);
  const latestCommissionRef = useRef(commission);
  latestCommissionRef.current = commission;

  // Signaler dès le premier montage si un brouillon local plus récent a été restauré
  useEffect(() => {
    if (initialBundleRef.current?.restored) {
      markRestored(initialBundleRef.current.savedAt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Réhydrater UNIQUEMENT si l'identifiant scalaire de commission change (jamais sur un tick onSnapshot)
  useEffect(() => {
    if (initializedKeyRef.current === targetKey) return;
    initializedKeyRef.current = targetKey;

    const resolved = resolveInitialCommissionState(storageKey, latestCommissionRef.current);
    latestFormDataRef.current = resolved.data;
    setFormDataState(resolved.data);
    if (resolved.restored) {
      markRestored(resolved.savedAt);
    } else {
      setIsRestored(false);
    }
  }, [targetKey, storageKey, markRestored, setIsRestored]);

  // Mise à jour fonctionnelle sécurisée + sauvegarde synchrone dans localStorage à chaque frappe
  const setFormData = useCallback((updater) => {
    const prev = latestFormDataRef.current;
    const next = typeof updater === 'function' ? updater(prev) : updater;
    latestFormDataRef.current = next;
    saveDraft(next);
    setFormDataState((current) => (typeof updater === 'function' ? updater(current) : next));
  }, [saveDraft]);

  // Permet à l'utilisateur d'ignorer un brouillon restauré et de revenir à la version Firestore
  const discardRestoredDraft = useCallback(() => {
    const fresh = buildCommissionFormData(latestCommissionRef.current);
    latestFormDataRef.current = fresh;
    setFormDataState(fresh);
    clearDraft();
  }, [clearDraft]);

  return {
    formData,
    setFormData,
    clearDraft,
    isDraftRestored: isRestored,
    discardRestoredDraft
  };
}

export default useCommissionEditForm;
