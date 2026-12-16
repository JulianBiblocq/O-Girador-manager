import { useState, useEffect, useCallback, useMemo } from 'react';
import { callManageAssociationConfig } from '../services/associationConfigService';
import { useViewSimulator } from '../context/ViewSimulatorContext';
import {
  ALLOWED_SETUP_GUIDE_CHECK_IDS,
  sanitizeSetupGuideCheckedIds,
  buildSetupGuideHiddenKey,
  readSetupGuideHiddenFlag
} from '../config/setup-guide/setupGuideConstants';

const CARD_VISIBILITY_EVENT = 'og-setup-guide-card-visibility';
const OPTIMISTIC_PROGRESS_EVENT = 'og-setup-guide-progress-sync';

/**
 * Hook client de suivi du « Guide de Mise en Route » :
 * - Synchronise `associationData.setupGuideProgress.checkedIds` avec mise à jour optimiste
 * - Enregistre en base via `manageAssociationConfig` (`save_setup_guide_progress`)
 * - Bloque toute écriture distante sous Simulateur de vue (`isSimulating === true`)
 * - Gère séparément le masquage personnel de la carte d'accueil dans `localStorage`.
 */
export function useSetupGuideProgress({ groupId, uid, associationData } = {}) {
  const { isSimulating } = useViewSimulator();
  const storageKey = buildSetupGuideHiddenKey(groupId, uid);

  const remoteCheckedIds = useMemo(
    () => sanitizeSetupGuideCheckedIds(associationData?.setupGuideProgress?.checkedIds),
    [associationData?.setupGuideProgress?.checkedIds]
  );

  const [checkedIds, setCheckedIds] = useState(remoteCheckedIds);
  const [saving, setSaving] = useState(false);
  const [simulationNotice, setSimulationNotice] = useState(false);
  const [isHomeCardHidden, setIsHomeCardHidden] = useState(() => readSetupGuideHiddenFlag(storageKey));

  useEffect(() => {
    if (!isSimulating) {
      setCheckedIds(remoteCheckedIds);
      setSimulationNotice(false);
    }
  }, [remoteCheckedIds, isSimulating]);

  useEffect(() => {
    setIsHomeCardHidden(readSetupGuideHiddenFlag(storageKey));
    if (typeof window === 'undefined') return undefined;

    const handleSync = () => setIsHomeCardHidden(readSetupGuideHiddenFlag(storageKey));
    window.addEventListener(CARD_VISIBILITY_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(CARD_VISIBILITY_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleProgressSync = (event) => {
      if (event?.detail?.groupId === groupId && Array.isArray(event?.detail?.checkedIds)) {
        setCheckedIds(sanitizeSetupGuideCheckedIds(event.detail.checkedIds));
      }
    };
    window.addEventListener(OPTIMISTIC_PROGRESS_EVENT, handleProgressSync);
    return () => window.removeEventListener(OPTIMISTIC_PROGRESS_EVENT, handleProgressSync);
  }, [groupId]);

  const toggleCheckId = useCallback(
    async (checkId) => {
      if (!ALLOWED_SETUP_GUIDE_CHECK_IDS.includes(checkId)) return;

      const nextChecked = checkedIds.includes(checkId)
        ? checkedIds.filter((id) => id !== checkId)
        : [...checkedIds, checkId];

      setCheckedIds(nextChecked);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(OPTIMISTIC_PROGRESS_EVENT, {
            detail: { groupId, checkedIds: nextChecked }
          })
        );
      }

      if (isSimulating) {
        setSimulationNotice(true);
        return;
      }

      if (!groupId) return;
      setSaving(true);
      try {
        await callManageAssociationConfig({
          assocId: groupId,
          groupId,
          action: 'save_setup_guide_progress',
          setupGuideProgress: { checkedIds: nextChecked }
        });
      } catch (err) {
        console.error('Impossible de sauvegarder la progression du guide :', err);
        setCheckedIds(remoteCheckedIds);
      } finally {
        setSaving(false);
      }
    },
    [checkedIds, groupId, isSimulating, remoteCheckedIds]
  );

  const updateHiddenState = useCallback(
    (shouldHide) => {
      setIsHomeCardHidden(shouldHide);
      if (typeof window === 'undefined') return;
      try {
        if (shouldHide) localStorage.setItem(storageKey, 'true');
        else localStorage.removeItem(storageKey);
        window.dispatchEvent(new CustomEvent(CARD_VISIBILITY_EVENT));
      } catch {
        // Stockage navigateur indisponible
      }
    },
    [storageKey]
  );

  const hideHomeCard = useCallback(() => updateHiddenState(true), [updateHiddenState]);
  const restoreHomeCard = useCallback(() => updateHiddenState(false), [updateHiddenState]);

  const totalCount = ALLOWED_SETUP_GUIDE_CHECK_IDS.length;
  const completedCount = checkedIds.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  return {
    checkedIds,
    completedCount,
    totalCount,
    progressPercent,
    saving,
    simulationNotice,
    isSimulating,
    isHomeCardHidden,
    toggleCheckId,
    hideHomeCard,
    restoreHomeCard
  };
}
