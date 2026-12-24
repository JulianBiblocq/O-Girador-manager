/**
 * Orchestration post-création d'un événement Agenda ou d'un sondage multi-dates.
 * Délègue le provisionnement Framaspace et route les prestations directement confirmées
 * vers `notifyTroupePrestationConfirmed` (ciblage complet par disciplines).
 */

import {
  notifyNewAgendaEventOrPoll,
  triggerFramaspaceEventProvisioning
} from './agendaNotificationUtils';
import { notifyTroupePrestationConfirmed } from './prestationConfirmNotifyService';

/**
 * Exécute les effets de bord non bloquants après création d'un événement ou sondage.
 *
 * @param {Object} params Paramètres de post-création
 */
export async function dispatchAfterAgendaEventCreation({
  groupId,
  creatorId = null,
  formData = {},
  activeType = '',
  reunionPrivacy = null,
  isPoll = false,
  validDates = [],
  createdIds = [],
  createdEventId = null,
  createdPayload = null,
  isRecolteActiveForDoc = false,
  locale = 'fr'
}) {
  const sendPush = formData.sendPushNotification !== false;

  if (isPoll) {
    if (isRecolteActiveForDoc) {
      createdIds.forEach((eid, idx) => {
        triggerFramaspaceEventProvisioning({
          eventId: eid,
          groupId,
          titre: formData.titre,
          type: activeType,
          dateVal: validDates[idx],
          publierSurVaral: formData.publierSurVaral
        });
      });
    }
    if (createdIds[0]) {
      await notifyNewAgendaEventOrPoll({
        groupId,
        creatorId,
        titre: formData.titre,
        description: formData.description,
        isPoll: true,
        validDatesCount: validDates.length,
        firstCreatedEventId: createdIds[0],
        audience: reunionPrivacy?.audience,
        targetGroup: reunionPrivacy?.targetGroup,
        reunionPrivacyMode: reunionPrivacy?.reunionPrivacyMode,
        hideAgendaFromNonTarget: reunionPrivacy?.hideAgendaFromNonTarget,
        pollRestrictionType: formData.pollRestrictionType,
        pollTarget: formData.pollTarget,
        sendPush
      });
    }
    return;
  }

  if (isRecolteActiveForDoc && createdEventId) {
    triggerFramaspaceEventProvisioning({
      eventId: createdEventId,
      groupId,
      titre: formData.titre,
      type: activeType,
      dateVal: formData.date,
      publierSurVaral: formData.publierSurVaral
    });
  }

  if (!createdEventId) return;

  if (activeType === 'prestation') {
    if (sendPush) {
      await notifyTroupePrestationConfirmed({
        groupId,
        eventId: createdEventId,
        event: {
          ...(createdPayload || formData),
          troupeConfirmNotified: false
        },
        actorUid: creatorId,
        locale,
        markNotified: false
      });
    }
    return;
  }

  await notifyNewAgendaEventOrPoll({
    groupId,
    creatorId,
    titre: formData.titre,
    description: formData.description,
    isPoll: false,
    dateStr: formData.date,
    firstCreatedEventId: createdEventId,
    audience: reunionPrivacy?.audience,
    targetGroup: reunionPrivacy?.targetGroup,
    reunionPrivacyMode: reunionPrivacy?.reunionPrivacyMode,
    hideAgendaFromNonTarget: reunionPrivacy?.hideAgendaFromNonTarget,
    sendPush
  });
}
