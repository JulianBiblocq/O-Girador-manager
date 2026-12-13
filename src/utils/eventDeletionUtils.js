import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { deleteAgendaEvent } from '../services/agendaEventService';
import {
  dispatchBulkInAppAndPushNotification,
  getActiveGroupMembers,
  NOTIFICATION_TYPES
} from './inAppNotificationService';
import { getEffectiveMemberTags } from './memberUtils';
import { canUserSeeReunionInAgenda } from './reunionPrivacyUtils';
import { unlinkGigOnAgendaEventDelete } from '../services/gigAgendaSyncService';

/**
 * Supprime un événement (ou l'intégralité des créneaux d'un sondage partageant le même `pollGroupId`
 * via la Cloud Function callable `manageEventPoll` RBAC Piste A) et envoie, uniquement si
 * `sendPush === true`, une notification d'annulation aux membres concernés.
 */
export async function executeEventOrPollDeletion({
  db,
  event,
  actorUid = null,
  sendPush = false,
  callManageEventPoll = null,
  callManageAgendaEvent = null
}) {
  if (!db || !event?.id) return { deletedCount: 0 };

  const groupId = event.groupId || null;
  const isPoll = Boolean(event.pollGroupId || event.isPoll || event.status === 'sondage');

  // 1. Suppression atomique en base Firestore (callable RBAC Piste A/B)
  let deletedCount = 0;
  if (isPoll && groupId) {
    const payload = {
      action: 'delete_poll_group',
      groupId,
      pollGroupId: event.pollGroupId || '',
      eventId: event.id
    };
    const result = typeof callManageEventPoll === 'function'
      ? await callManageEventPoll(payload)
      : (await httpsCallable(functions, 'manageEventPoll')(payload))?.data;
    deletedCount = Number(result?.deletedCount || 0);
  } else {
    const result = await deleteAgendaEvent({
      eventId: event.id,
      groupId: groupId || '',
      invoker: callManageAgendaEvent
    });
    deletedCount = Number(result?.deletedCount ?? 1);
  }

  // Synchronisation bidirectionnelle : nettoie `eventId: null` sur le dossier Diffusion lié
  await unlinkGigOnAgendaEventDelete(db, event);

  // 2. Notification optionnelle aux membres actifs éligibles (si sendPush === true)
  if (sendPush && groupId) {
    try {
      const activeMembers = await getActiveGroupMembers(groupId, actorUid);
      const recipientIds = [];

      activeMembers.forEach((u) => {
        const userTags = getEffectiveMemberTags(u);
        if (event.type === 'reunion' && !canUserSeeReunionInAgenda(event, u, userTags)) {
          return;
        }
        recipientIds.push(u.id);
      });

      if (recipientIds.length > 0) {
        const titleStr = event.titre || event.title || 'Événement';
        const rawDate = event.dateDebut || event.date || '';
        const formattedDate = rawDate
          ? new Date(rawDate).toLocaleDateString('fr-FR', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit'
            })
          : '';

        const notifTitle = isPoll
          ? `🗑️ Sondage supprimé : ${titleStr}`
          : `🗑️ Événement supprimé : ${titleStr}`;
        const notifBody = isPoll
          ? `Le sondage "${titleStr}" a été retiré de l'agenda.`
          : formattedDate
            ? `La date du ${formattedDate} a été retirée de l'agenda.`
            : `"${titleStr}" a été retiré de l'agenda.`;

        await dispatchBulkInAppAndPushNotification({
          recipientIds,
          groupId,
          type: NOTIFICATION_TYPES.SYSTEM,
          titre: notifTitle,
          message: notifBody,
          targetUrl: '/app/agenda',
          icon: '🗑️',
          sendPush: true
        });
      }
    } catch (notifErr) {
      console.warn('eventDeletionUtils - Erreur notification suppression événement :', notifErr);
    }
  }

  return { deletedCount };
}
