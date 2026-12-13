/**
 * Simulateur local (Mode Démo) de la callable `manageAgendaEvent`.
 * Applique exactement la politique RBAC Piste B (`eventManagementAccessUtils.js`),
 * l'isolation `CA ➔ reunion`, l'anti-escalade de type et l'exception Rédacteur CR sans aucun réseau.
 */

import {
  getDemoCollection,
  getDemoDoc,
  setDemoDoc,
  updateDemoDoc,
  deleteDemoDoc,
  getDemoAuthUser,
  getDemoProfileData
} from './demoManager.js';
import {
  normalizeAgendaToken,
  resolveAgendaManagementAccess,
  isReportOnlyAgendaUpdates
} from '../utils/eventManagementAccessUtils.js';

const SENTINEL_SERVER_TIMESTAMP = '__OG_SERVER_TIMESTAMP__';
const SENTINEL_DELETE_FIELD = '__OG_DELETE_FIELD__';

/** Crée une erreur alignée sur le format Firebase `HttpsError` (`code`). */
function demoError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

/** Convertit les sentinelles contrôlées en valeurs locales exploitables en Mode Démo. */
function resolveDemoSentinels(obj, nowIso) {
  if (!obj || typeof obj !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'groupId' || k === '__proto__' || k === 'constructor' || k === 'prototype' || v === undefined) continue;
    if (v === SENTINEL_SERVER_TIMESTAMP) out[k] = nowIso;
    else if (v === SENTINEL_DELETE_FIELD) out[k] = undefined;
    else out[k] = v;
  }
  return out;
}

/** Vérifie l'autorisation RBAC Piste B en Mode Démo. */
function assertDemoAgendaPermission({ profile, assoc, groupId, action, existingType = null, nextType = null, callerUid = '', eventDoc = null, updates = null }) {
  const access = resolveAgendaManagementAccess({
    profileData: profile,
    permissionsMatrice: assoc?.permissionsMatrice || null,
    tagsDisponibles: assoc?.tagsDisponibles || assoc?.tags || [],
    eventGroupId: groupId
  });
  if (access.hasFullAgendaAccess) return { isReportRedacteurOnly: false };

  const normExisting = existingType !== null && existingType !== undefined ? normalizeAgendaToken(existingType) : null;
  const normNext = nextType !== null && nextType !== undefined ? normalizeAgendaToken(nextType) : null;

  if (access.hasReunionOnlyAccess) {
    if (action === 'create_event' || action === 'batch_create_events') {
      if (normNext === 'reunion') return { isReportRedacteurOnly: false };
    } else if (action === 'delete_event') {
      if (normExisting === 'reunion') return { isReportRedacteurOnly: false };
    } else if (normExisting === 'reunion' && (!normNext || normNext === 'reunion')) {
      return { isReportRedacteurOnly: false };
    }
  }

  if (action === 'update_event' && callerUid && eventDoc?.redacteurId === callerUid && isReportOnlyAgendaUpdates(updates)) {
    return { isReportRedacteurOnly: true };
  }
  throw demoError('permission-denied', 'Droits insuffisants pour cette action Agenda (Mode Démo).');
}

/** Exécute les 5 actions de `manageAgendaEvent` localement dans le magasin `demoManager`. */
export function simulateDemoAgendaEvent(payload = {}) {
  const action = String(payload?.action || '').trim();
  const demoUser = getDemoAuthUser();
  const demoProfile = (demoUser?.uid && getDemoDoc('users', demoUser.uid)) || getDemoProfileData();
  const callerUid = String(demoUser?.uid || demoProfile?.uid || '').trim();
  const nowIso = new Date().toISOString();
  const rawGroupId = String(payload?.groupId || payload?.eventData?.groupId || demoProfile?.groupId || '').trim();
  const assoc = rawGroupId ? (getDemoDoc('associations', rawGroupId) || {}) : {};

  if (action === 'create_event') {
    const rawEvent = payload?.eventData || {};
    assertDemoAgendaPermission({ profile: demoProfile, assoc, groupId: rawGroupId, action, nextType: rawEvent.type, callerUid });
    const id = `demo_ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setDemoDoc('events', id, { id, ...resolveDemoSentinels(rawEvent, nowIso), groupId: rawGroupId, createdAt: rawEvent.createdAt || nowIso, updatedAt: nowIso });
    return { ok: true, demo: true, action, id };
  }

  if (action === 'batch_create_events') {
    const list = Array.isArray(payload?.events) ? payload.events : [];
    if (list.length === 0 || list.length > 400) throw demoError('invalid-argument', 'Lot d\'événements invalide.');
    const createdIds = [];
    list.forEach((item, idx) => {
      assertDemoAgendaPermission({ profile: demoProfile, assoc, groupId: rawGroupId, action, nextType: item?.type, callerUid });
      const id = `demo_batch_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      setDemoDoc('events', id, { id, ...resolveDemoSentinels(item, nowIso), groupId: rawGroupId, createdAt: item?.createdAt || nowIso, updatedAt: nowIso });
      createdIds.push(id);
    });
    return { ok: true, demo: true, action, createdIds, count: createdIds.length };
  }

  if (action === 'update_event') {
    const eventId = String(payload?.eventId || '').trim();
    const existing = getDemoDoc('events', eventId);
    if (!existing) throw demoError('not-found', 'Événement introuvable (Mode Démo).');
    const cleanPatch = resolveDemoSentinels(payload?.updates || {}, nowIso);
    const hasNextType = Object.prototype.hasOwnProperty.call(cleanPatch, 'type');
    const res = assertDemoAgendaPermission({
      profile: demoProfile, assoc, groupId: existing.groupId || rawGroupId, action,
      existingType: existing.type, nextType: hasNextType ? cleanPatch.type : null,
      callerUid, eventDoc: existing, updates: cleanPatch
    });
    updateDemoDoc('events', eventId, { ...cleanPatch, updatedAt: nowIso });
    return { ok: true, demo: true, action, eventId, isReportRedacteurOnly: res.isReportRedacteurOnly };
  }

  if (action === 'delete_event') {
    const eventId = String(payload?.eventId || '').trim();
    const existing = getDemoDoc('events', eventId);
    if (!existing) throw demoError('not-found', 'Événement introuvable (Mode Démo).');
    assertDemoAgendaPermission({ profile: demoProfile, assoc, groupId: existing.groupId || rawGroupId, action, existingType: existing.type, callerUid });
    deleteDemoDoc('events', eventId);
    return { ok: true, demo: true, action, deletedId: eventId, deletedCount: 1 };
  }

  if (action === 'sync_poll_edit') {
    const pollGroupId = String(payload?.pollGroupId || '').trim();
    const validEntries = Array.isArray(payload?.validEntries) ? payload.validEntries : [];
    if (!pollGroupId || validEntries.length < 2) throw demoError('invalid-argument', 'Sondage invalide.');
    const existingSlots = (getDemoCollection('events') || []).filter((ev) => ev?.pollGroupId === pollGroupId && normalizeAgendaToken(ev.groupId) === normalizeAgendaToken(rawGroupId));
    if (existingSlots.length === 0) throw demoError('not-found', 'Sondage introuvable (Mode Démo).');
    const shared = resolveDemoSentinels(payload?.sharedUpdates || {}, nowIso);
    const nextType = Object.prototype.hasOwnProperty.call(shared, 'type') ? shared.type : null;
    existingSlots.forEach((slot) => assertDemoAgendaPermission({ profile: demoProfile, assoc, groupId: rawGroupId, action, existingType: slot.type, nextType, callerUid }));

    const existingIds = new Set(existingSlots.map((s) => s.id));
    const keptIds = new Set();
    const finalSlotIds = [];
    validEntries.forEach((entry, idx) => {
      const slotCommon = { ...shared, date: entry.date, dateDebut: entry.date, dateFin: entry.dateFin || shared.dateFin || '', dateLimiteInscription: entry.dateLimiteInscription || '', status: 'sondage', isPoll: true, pollGroupId, optionIndex: idx + 1, totalOptions: validEntries.length, updatedAt: nowIso };
      if (entry.docId && existingIds.has(entry.docId)) {
        keptIds.add(entry.docId);
        finalSlotIds.push(entry.docId);
        updateDemoDoc('events', entry.docId, slotCommon);
      } else {
        const newId = `demo_poll_slot_${Date.now()}_${idx}`;
        finalSlotIds.push(newId);
        setDemoDoc('events', newId, { id: newId, ...slotCommon, groupId: rawGroupId, votes: {}, inscriptions: [], covoiturage: { voitures: [], recherchePlace: [] }, createdAt: nowIso });
      }
    });
    const deletedIds = [];
    existingIds.forEach((id) => {
      if (!keptIds.has(id)) {
        deletedIds.push(id);
        deleteDemoDoc('events', id);
      }
    });
    return {
      ok: true, demo: true, action,
      currentEventWasDeleted: Boolean(payload?.currentEventId && deletedIds.includes(payload.currentEventId)),
      firstRemainingId: finalSlotIds[0] || null, finalSlotIds, deletedIds,
      validDates: validEntries.map((e) => e.date)
    };
  }

  throw demoError('invalid-argument', `Action manageAgendaEvent inconnue (Mode Démo) : ${action}`);
}
