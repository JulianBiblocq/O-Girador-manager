/**
 * Simulation locale (Mode Démo) de la callable `manageEventLogistics`.
 * Met à jour l'état démo local (collection `events`) sans aucun appel réseau Cloud Function.
 * Les erreurs métier reflètent celles du serveur (double traitement du bac, relance déjà faite).
 */

import { getDemoDoc, updateDemoDoc } from './demoManager.js';

const REMINDER_COOLDOWN_HOURS = 24;

/** Lit l'événement démo ciblé ou lève une erreur explicite. */
function readDemoEvent(eventId) {
  const demoEvent = eventId ? getDemoDoc('events', eventId) : null;
  if (!demoEvent) {
    throw new Error('Événement introuvable (Mode Démo).');
  }
  return demoEvent;
}

/** Bascule les tenues du bac en « Au sale » dans l'état démo (idempotent : refus si déjà traité). */
function processDemoWardrobeReturn(demoEvent) {
  if (demoEvent.costumesBacTraites === true) {
    throw new Error('Le bac de cet événement a déjà été traité.');
  }
  const inscriptions = Array.isArray(demoEvent.inscriptions) ? demoEvent.inscriptions : [];
  const nowIso = new Date().toISOString();
  const returnedCount = inscriptions.filter(
    (ins) => ins?.status === 'present' && ins.costumeStatus === 'rendu'
  ).length;
  if (returnedCount === 0) {
    throw new Error('Aucune tenue déposée au bac pour cet événement.');
  }
  updateDemoDoc('events', demoEvent.id, {
    costumesBacTraites: true,
    costumesBacStatus: 'au_sale',
    costumesBacDate: nowIso,
    updatedAt: nowIso,
    inscriptions: inscriptions.map((ins) => (
      ins?.costumeStatus === 'rendu'
        ? { ...ins, costumeBacStatut: 'au_sale', costumeBacTraiteAt: nowIso }
        : ins
    ))
  });
  return { ok: true, demo: true, processedPieces: 0, processedInscriptions: returnedCount };
}

/** Mémorise une relance Push simulée sur l'inscription ciblée (anti-spam 24 h). */
function sendDemoWardrobeReminder(demoEvent, targetUserId) {
  const inscriptions = Array.isArray(demoEvent.inscriptions) ? demoEvent.inscriptions : [];
  const target = inscriptions.find((ins) => ins?.userId === targetUserId && ins.status === 'present');
  if (!target) {
    throw new Error('Membre présent introuvable sur cet événement.');
  }
  const lastSentMs = target.lastCostumeReminderSentAt ? new Date(target.lastCostumeReminderSentAt).getTime() : 0;
  if (lastSentMs && (Date.now() - lastSentMs) / 3600000 < REMINDER_COOLDOWN_HOURS) {
    throw new Error('Ce membre a déjà été relancé dans les dernières 24 h.');
  }
  const nowIso = new Date().toISOString();
  updateDemoDoc('events', demoEvent.id, {
    inscriptions: inscriptions.map((ins) => (
      ins?.userId === targetUserId ? { ...ins, lastCostumeReminderSentAt: nowIso } : ins
    ))
  });
  return { ok: true, demo: true, reminded: targetUserId };
}

/**
 * Point d'entrée de la simulation locale de `manageEventLogistics`.
 *
 * @param {Object} payload Charge utile transmise par le client (`action`, `eventId`, ...)
 * @returns {Object} Réponse simulée conforme au contrat serveur
 */
export function simulateDemoEventLogistics(payload = {}) {
  const demoEvent = readDemoEvent(String(payload.eventId || ''));
  if (payload.action === 'toggle_carpool') {
    updateDemoDoc('events', demoEvent.id, { enableCarpool: Boolean(payload.enableCarpool) });
    return { ok: true, demo: true, enableCarpool: Boolean(payload.enableCarpool) };
  }
  if (payload.action === 'process_wardrobe_return') {
    return processDemoWardrobeReturn(demoEvent);
  }
  if (payload.action === 'send_wardrobe_reminder') {
    return sendDemoWardrobeReminder(demoEvent, String(payload.targetUserId || ''));
  }
  throw new Error('Action logistique inconnue (Mode Démo).');
}
