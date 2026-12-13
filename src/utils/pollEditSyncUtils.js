import { collection, getDocs, query, where } from 'firebase/firestore';
import { resolveSlotRegistrationDeadline, extractDayPart, extractTimePart } from './eventScheduleUtils.js';
import { syncAgendaPollEdit } from '../services/agendaEventService.js';
import { isDemoMode } from '../demo/demoManager.js';

/** Vérifie l'authentification (ou Mode Démo) et le cloisonnement multi-tenant avant toute requête de synchronisation. */
function assertPollSyncContext(user, event, fallbackGroupId = '') {
  const uid = String(user?.uid || '').trim();
  if (!uid && !isDemoMode()) {
    throw new Error('POLL_SYNC_AUTH_REQUIRED');
  }
  const effectiveGroupId = String(event?.groupId || fallbackGroupId || '').trim();
  if (!effectiveGroupId) {
    throw new Error('POLL_SYNC_GROUP_REQUIRED');
  }
  return { uid, effectiveGroupId };
}

/** Normalise et trie les documents frères d'un sondage par optionIndex ou par date. */
export function normalizePollSlotsFromDocs(siblingDocs = []) {
  const sorted = [...siblingDocs].sort((a, b) => {
    const idxA = Number(a?.optionIndex);
    const idxB = Number(b?.optionIndex);
    if (!Number.isNaN(idxA) && !Number.isNaN(idxB) && idxA !== idxB) {
      return idxA - idxB;
    }
    return String(a?.dateDebut || a?.date || '').localeCompare(String(b?.dateDebut || b?.date || ''));
  });

  return {
    sortedDocs: sorted,
    pollOptionIds: sorted.map((d) => d.id),
    pollDates: sorted.map((d) => String(d.dateDebut || d.date || '').slice(0, 16))
  };
}

/**
 * Charge depuis Firestore toutes les dates existantes d'un sondage (`pollGroupId`) pour l'édition.
 * Exige un `user.uid` authentifié (ou Mode Démo) et un `effectiveGroupId` non vide.
 */
export async function fetchPollSiblingsForEdit(db, event, { user = null, resolvedGroupId = '' } = {}) {
  if (!db || !event?.pollGroupId) return null;
  const { effectiveGroupId } = assertPollSyncContext(user, event, resolvedGroupId);

  const snap = await getDocs(
    query(
      collection(db, 'events'),
      where('pollGroupId', '==', event.pollGroupId),
      where('groupId', '==', effectiveGroupId)
    )
  );
  if (snap.empty) return null;

  const rawDocs = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data() || {};
    if (String(data.groupId || '').trim().toLowerCase() === effectiveGroupId.toLowerCase()) {
      rawDocs.push({ id: docSnap.id, ...data });
    }
  });
  if (rawDocs.length === 0) return null;

  const { sortedDocs, pollOptionIds, pollDates } = normalizePollSlotsFromDocs(rawDocs);
  const firstWithPupitres = sortedDocs.find((d) => Array.isArray(d.pollTargetPupitres) && d.pollTargetPupitres.length > 0);

  return {
    siblingDocs: sortedDocs,
    pollOptionIds,
    pollDates,
    pollMode: sortedDocs[0]?.pollMode || event.pollMode || 'single_winner',
    pollTargetPupitres: firstWithPupitres?.pollTargetPupitres || (Array.isArray(event.pollTargetPupitres) ? event.pollTargetPupitres : [])
  };
}

/**
 * Synchronise atomiquement via la callable `manageAgendaEvent` (`sync_poll_edit`) les créneaux
 * modifiés, ajoutés ou supprimés d'un sondage sans écraser les votes.
 */
export async function syncPollGroupOnSave({
  event,
  editForm,
  sharedUpdates,
  resolvedGroupId,
  user,
  callManageAgendaEvent = null
}) {
  const { effectiveGroupId } = assertPollSyncContext(user, event, resolvedGroupId);
  const rawDates = Array.isArray(editForm.pollDates) ? editForm.pollDates : [];
  const rawIds = Array.isArray(editForm.pollOptionIds) ? editForm.pollOptionIds : [];
  const slotEndTime = extractTimePart(editForm.dateFin) || '22:00';
  const validEntries = [];

  rawDates.forEach((d, idx) => {
    const trimmed = String(d || '').trim();
    if (!trimmed) return;
    validEntries.push({
      date: trimmed,
      docId: rawIds[idx] || null,
      dateFin: `${extractDayPart(trimmed)}T${slotEndTime}`,
      dateLimiteInscription: resolveSlotRegistrationDeadline(trimmed, editForm)
    });
  });

  if (validEntries.length < 2) {
    throw new Error('POLL_MIN_TWO_DATES');
  }

  const deletedPollOptionIds = Array.isArray(editForm.deletedPollOptionIds)
    ? editForm.deletedPollOptionIds.filter(Boolean)
    : [];

  const result = await syncAgendaPollEdit({
    groupId: effectiveGroupId,
    pollGroupId: event.pollGroupId,
    currentEventId: event.id,
    validEntries,
    sharedUpdates,
    deletedPollOptionIds,
    pollRestrictionType: event.pollRestrictionType || 'aucun',
    pollTarget: event.pollTarget || '',
    invoker: callManageAgendaEvent
  });

  const currentEventWasDeleted = Boolean(result?.currentEventWasDeleted);
  const firstRemainingId = result?.firstRemainingId || null;
  if (currentEventWasDeleted && firstRemainingId && typeof window !== 'undefined') {
    const url = new URL(window.location);
    url.searchParams.set('eventId', firstRemainingId);
    window.history.replaceState({ ...window.history.state, eventId: firstRemainingId }, '', url.toString());
  }

  return {
    currentEventWasDeleted,
    firstRemainingId,
    finalSlotIds: Array.isArray(result?.finalSlotIds) ? result.finalSlotIds : [],
    validDates: Array.isArray(result?.validDates) ? result.validDates : validEntries.map((e) => e.date)
  };
}
