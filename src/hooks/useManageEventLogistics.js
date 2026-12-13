import { useCallback, useRef, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

const FALLBACK_ERROR_MESSAGE = "L'action logistique a échoué. Réessayez dans un instant.";

/**
 * Appelle la Cloud Function `manageEventLogistics` (covoiturage, bac costumes, relances vestiaire)
 * avec verrou anti-double-clic et retour d'erreur propre.
 * En Mode Démo, l'alias Vite de `firebase/functions` simule l'appel sans aucun accès réseau.
 *
 * @param {Object} params
 * @param {string} params.eventId Identifiant de l'événement
 * @param {string} [params.groupId] Groupe de l'événement (recoupé côté serveur)
 * @param {Function} [params.onToast] Notification d'erreur (message)
 * @returns {{pendingAction: string|null, runLogisticsAction: Function}}
 */
export default function useManageEventLogistics({ eventId, groupId, onToast }) {
  const [pendingAction, setPendingAction] = useState(null);
  const busyRef = useRef(false);

  const runLogisticsAction = useCallback(async (action, extraPayload = {}) => {
    if (!eventId || busyRef.current) return { ok: false, message: null };
    busyRef.current = true;
    setPendingAction(action);
    try {
      const callable = httpsCallable(functions, 'manageEventLogistics');
      const { data } = await callable({ action, eventId, groupId, ...extraPayload });
      return { ok: true, data };
    } catch (err) {
      console.error(`manageEventLogistics - Erreur (${action}) :`, err);
      const message = err?.message || FALLBACK_ERROR_MESSAGE;
      if (onToast) onToast(message);
      return { ok: false, message };
    } finally {
      busyRef.current = false;
      setPendingAction(null);
    }
  }, [eventId, groupId, onToast]);

  return { pendingAction, runLogisticsAction };
}
