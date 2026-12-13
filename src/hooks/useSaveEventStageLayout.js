import { useCallback, useRef, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

/**
 * Appelle la Cloud Function `saveEventStageLayout` (RBAC Piste A) pour enregistrer
 * et/ou publier le Plan de scène d'un événement, avec verrou anti-double-clic.
 * En Mode Démo, l'adaptateur `functionsDemoAdapter` intercepte l'appel localement
 * sans aucun accès réseau.
 *
 * @param {Object} params
 * @param {string} params.eventId Identifiant de l'événement
 * @param {string} [params.groupId] Groupe cible de l'événement
 * @param {Function} [params.onToast] Callback de retour utilisateur `(message, tone)`
 * @returns {{ saving: boolean, saveStageLayout: Function }}
 */
export default function useSaveEventStageLayout({ eventId, groupId, onToast } = {}) {
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false);

  const saveStageLayout = useCallback(async ({
    stageLayout,
    isStageLayoutPublished,
    successMessage,
    errorMessage
  } = {}) => {
    if (!eventId || busyRef.current) return { ok: false, message: null };
    busyRef.current = true;
    setSaving(true);
    try {
      const callable = httpsCallable(functions, 'saveEventStageLayout');
      const { data } = await callable({
        eventId,
        groupId,
        stageLayout,
        isStageLayoutPublished
      });
      if (onToast && successMessage) onToast(successMessage, 'success');
      return { ok: true, data };
    } catch (err) {
      console.error('saveEventStageLayout - Erreur :', err);
      const message = errorMessage || err?.message || '';
      if (onToast && message) onToast(message, 'error');
      return { ok: false, message };
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  }, [eventId, groupId, onToast]);

  return { saving, saveStageLayout };
}
