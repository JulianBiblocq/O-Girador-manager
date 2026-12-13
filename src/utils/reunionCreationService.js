/**
 * Service métier d'assemblage et de création sécurisée des réunions (date fixe ou sondage)
 * via la callable RBAC `manageAgendaEvent` et notification ciblée.
 */

import { createAgendaEvent, batchCreateAgendaEvents } from '../services/agendaEventService';
import { notifyNewAgendaEventOrPoll } from './agendaNotificationUtils';

/** Construit la charge utile normalisée d'une réunion (`type: 'reunion'`). */
export function buildBaseReunionPayload({
  title,
  groupId,
  audience,
  targetGroup,
  reunionPrivacyMode,
  hideAgendaFromNonTarget,
  pointsOrdreDuJour,
  lienDocument,
  sendPushNotification,
  lieu,
  lieuId
}) {
  const cleanLieu = (lieu || '').trim() || 'Salle de réunion / En ligne';
  return {
    titre: title.trim(),
    type: 'reunion',
    groupId,
    audience,
    portee: audience,
    targetGroup: targetGroup || 'all',
    reunionPrivacyMode: reunionPrivacyMode || 'public',
    hideAgendaFromNonTarget: Boolean(hideAgendaFromNonTarget),
    pointsOrdreDuJour,
    lienDocument: (lienDocument || '').trim(),
    sendPushNotification: sendPushNotification !== false,
    clientNotified: true,
    compteRenduStatus: 'brouillon',
    compteRenduApprovals: {},
    autoValidateAfter7Days: false,
    compteRenduAutoValidateAt: null,
    compteRenduValidationMode: 'all_presents',
    compteRenduValidationTags: [],
    compteRenduValidators: [],
    suggestionsOrdreDuJour: [],
    inscriptions: [],
    lieu: cleanLieu,
    lieuSimple: cleanLieu,
    lieuId: lieuId || null
  };
}

/** Exécute la création d'une réunion (date fixe ou sondage multi-créneaux) via `manageAgendaEvent`. */
export async function submitReunionCreation({
  creationMode,
  basePayload,
  groupId,
  creatorId,
  date,
  time,
  timeEnd,
  pollSlots,
  pollRestrictionType,
  pollTarget
}) {
  if (creationMode === 'poll') {
    const validSlots = pollSlots.filter((s) => s.date && s.timeStart);
    const pollGroupId = `poll_reunion_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const eventsPayload = validSlots.map((slot, i) => ({
      ...basePayload,
      date: `${slot.date}T${slot.timeStart}:00`,
      dateFin: slot.timeEnd ? `${slot.date}T${slot.timeEnd}:00` : '',
      status: 'sondage',
      pollGroupId,
      optionIndex: i + 1,
      totalOptions: validSlots.length,
      pollRestrictionType: pollRestrictionType || 'aucun',
      pollTarget: pollTarget || ''
    }));
    const batchRes = await batchCreateAgendaEvents({ groupId, events: eventsPayload });
    const firstCreatedEventId = batchRes?.createdIds?.[0] || null;
    if (firstCreatedEventId) {
      await notifyNewAgendaEventOrPoll({
        groupId,
        creatorId,
        titre: basePayload.titre,
        isPoll: true,
        validDatesCount: validSlots.length,
        firstCreatedEventId,
        audience: basePayload.audience,
        targetGroup: basePayload.targetGroup,
        reunionPrivacyMode: basePayload.reunionPrivacyMode,
        hideAgendaFromNonTarget: basePayload.hideAgendaFromNonTarget,
        pollRestrictionType: pollRestrictionType === 'tag' ? 'badge' : pollRestrictionType,
        pollTarget,
        sendPush: basePayload.sendPushNotification !== false
      });
    }
    return { mode: 'poll', count: validSlots.length, createdId: firstCreatedEventId };
  }

  const dateTimeStartStr = `${date}T${time}:00`;
  const created = await createAgendaEvent({
    groupId,
    eventData: {
      ...basePayload,
      date: dateTimeStartStr,
      dateFin: timeEnd ? `${date}T${timeEnd}:00` : ''
    }
  });
  const createdId = created?.id || null;
  if (createdId) {
    await notifyNewAgendaEventOrPoll({
      groupId,
      creatorId,
      titre: basePayload.titre,
      isPoll: false,
      dateStr: dateTimeStartStr,
      firstCreatedEventId: createdId,
      audience: basePayload.audience,
      targetGroup: basePayload.targetGroup,
      reunionPrivacyMode: basePayload.reunionPrivacyMode,
      hideAgendaFromNonTarget: basePayload.hideAgendaFromNonTarget,
      sendPush: basePayload.sendPushNotification !== false
    });
  }
  return { mode: 'date', count: 1, createdId };
}

/** Valide les champs requis avant création d'une réunion (retourne une clé i18n d'erreur ou null). */
export function validateReunionCreationInput({ title, creationMode, date, time, pollSlots }) {
  if (!String(title || '').trim()) return 'empty';
  if (creationMode === 'date' && (!date || !time)) return 'lot2.secretariatUi.reunionNeedDate';
  if (creationMode === 'poll' && (pollSlots || []).filter((s) => s.date && s.timeStart).length < 2) {
    return 'lot2.secretariatUi.reunionNeedSlots';
  }
  return null;
}

/** Formate une date ISO de réunion en `JJ/MM/AAAA à HHhMM`. */
export function formatReunionDateLabel(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const formattedDate = d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${formattedDate} à ${hours}h${minutes}`;
}

/** Créneaux initiaux par défaut pour un sondage de réunion. */
export const createDefaultReunionPollSlots = () => [
  { date: '', timeStart: '19:00', timeEnd: '21:00' },
  { date: '', timeStart: '19:00', timeEnd: '21:00' }
];
