/**
 * Service client centralisé pour le CRUD sécurisé des événements Agenda
 * via la Cloud Function callable `manageAgendaEvent` (RBAC Piste B & Mode Démo).
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';

/** Marqueurs contrôlés convertis en sentinelles Admin SDK côté serveur (`FieldValue`). */
export const AGENDA_SENTINELS = {
  SERVER_TIMESTAMP: '__OG_SERVER_TIMESTAMP__',
  DELETE_FIELD: '__OG_DELETE_FIELD__'
};

/** Appelle la callable `manageAgendaEvent` (ou une fonction injectable en test unitaire). */
async function invokeManageAgendaEvent(payload, customInvoker = null) {
  if (typeof customInvoker === 'function') {
    const res = await customInvoker(payload);
    return res?.data !== undefined ? res.data : res;
  }
  const callable = httpsCallable(functions, 'manageAgendaEvent');
  const res = await callable(payload);
  return res?.data || {};
}

/**
 * Crée un événement Agenda unique côté serveur (`create_event`).
 *
 * @param {Object} params
 * @param {string} params.groupId Identifiant de l'association
 * @param {Object} params.eventData Données initiales de l'événement
 * @param {Function} [params.invoker] Callable injectable pour tests
 * @returns {Promise<{ ok: boolean, id: string }>}
 */
export async function createAgendaEvent({ groupId, eventData, invoker = null }) {
  const cleanGroup = String(groupId || eventData?.groupId || '').trim();
  if (!cleanGroup) throw new Error('AGENDA_GROUP_ID_REQUIRED');
  return invokeManageAgendaEvent(
    {
      action: 'create_event',
      groupId: cleanGroup,
      eventData: { ...(eventData || {}), groupId: cleanGroup }
    },
    invoker
  );
}

/**
 * Crée atomiquement un lot d'événements (jusqu'à 400 par appel, `batch_create_events`).
 * Utilisé pour les séries de répétitions et les créneaux multi-dates de sondages.
 *
 * @param {Object} params
 * @param {string} params.groupId Identifiant de l'association
 * @param {Array<Object>} params.events Liste des documents d'événements à créer
 * @param {Function} [params.invoker] Callable injectable pour tests
 * @returns {Promise<{ ok: boolean, createdIds: string[], count: number }>}
 */
export async function batchCreateAgendaEvents({ groupId, events = [], invoker = null }) {
  const cleanGroup = String(groupId || '').trim();
  if (!cleanGroup) throw new Error('AGENDA_GROUP_ID_REQUIRED');
  if (!Array.isArray(events) || events.length === 0) {
    return { ok: true, createdIds: [], count: 0 };
  }
  return invokeManageAgendaEvent(
    {
      action: 'batch_create_events',
      groupId: cleanGroup,
      events
    },
    invoker
  );
}

/**
 * Met à jour un événement Agenda existant côté serveur (`update_event`).
 *
 * @param {Object} params
 * @param {string} params.eventId Identifiant du document `/events/{eventId}`
 * @param {string} [params.groupId] Identifiant de l'association
 * @param {Object} params.updates Champs à mettre à jour
 * @param {Function} [params.invoker] Callable injectable pour tests
 * @returns {Promise<{ ok: boolean, eventId: string }>}
 */
export async function updateAgendaEvent({ eventId, groupId = '', updates = {}, invoker = null }) {
  const cleanEventId = String(eventId || '').trim();
  if (!cleanEventId) throw new Error('AGENDA_EVENT_ID_REQUIRED');
  return invokeManageAgendaEvent(
    {
      action: 'update_event',
      eventId: cleanEventId,
      groupId: String(groupId || '').trim(),
      updates
    },
    invoker
  );
}

/**
 * Synchronise atomiquement les créneaux d'un sondage multi-dates en édition (`sync_poll_edit`).
 *
 * @param {Object} params Paramètres de synchronisation
 * @returns {Promise<{ ok: boolean, currentEventWasDeleted: boolean, firstRemainingId: string|null, finalSlotIds: string[], deletedIds: string[], validDates: string[] }>}
 */
export async function syncAgendaPollEdit({
  groupId,
  pollGroupId,
  currentEventId = '',
  validEntries = [],
  sharedUpdates = {},
  deletedPollOptionIds = [],
  pollRestrictionType = 'aucun',
  pollTarget = '',
  invoker = null
}) {
  const cleanGroup = String(groupId || '').trim();
  if (!cleanGroup) throw new Error('AGENDA_GROUP_ID_REQUIRED');
  return invokeManageAgendaEvent(
    {
      action: 'sync_poll_edit',
      groupId: cleanGroup,
      pollGroupId: String(pollGroupId || '').trim(),
      currentEventId: String(currentEventId || '').trim(),
      validEntries,
      sharedUpdates,
      deletedPollOptionIds,
      pollRestrictionType,
      pollTarget
    },
    invoker
  );
}

/**
 * Supprime un événement Agenda individuel côté serveur (`delete_event`).
 *
 * @param {Object} params
 * @param {string} params.eventId Identifiant de l'événement à supprimer
 * @param {string} [params.groupId] Identifiant de l'association
 * @param {Function} [params.invoker] Callable injectable pour tests
 * @returns {Promise<{ ok: boolean, deletedId: string, deletedCount: number }>}
 */
export async function deleteAgendaEvent({ eventId, groupId = '', invoker = null }) {
  const cleanEventId = String(eventId || '').trim();
  if (!cleanEventId) throw new Error('AGENDA_EVENT_ID_REQUIRED');
  return invokeManageAgendaEvent(
    {
      action: 'delete_event',
      eventId: cleanEventId,
      groupId: String(groupId || '').trim()
    },
    invoker
  );
}
