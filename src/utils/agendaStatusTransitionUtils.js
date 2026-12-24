/**
 * Orchestration des transitions de statut d'événement depuis `EventDetails`.
 * Centralise la confirmation de prestation (nettoyage `[OPTION]` + alerte troupe)
 * et les changements de statut génériques (autres types ou annulation).
 */

import { updateAgendaEvent } from '../services/agendaEventService';
import { triggerEventStatusAutomation } from './automationEngine';
import { buildConfirmedEventStatusPatch } from './agendaPrestationConfirmUtils';
import { notifyTroupePrestationConfirmed } from './prestationConfirmNotifyService';

/**
 * Confirme officiellement une prestation (option → confirmée) et prévient la troupe si demandé.
 *
 * @param {Object} params Paramètres de confirmation
 * @returns {Promise<{ updates: Object, notifiedCount: number, toastKey: string }>}
 */
export async function executePrestationConfirmation({
  event,
  groupId,
  actorUid = null,
  locale = 'fr',
  notifyTroupe = true
}) {
  const updates = buildConfirmedEventStatusPatch(event);
  await updateAgendaEvent({
    eventId: event.id,
    groupId: event.groupId || groupId,
    updates
  });

  let notifiedCount = 0;
  const targetGroupId = event.groupId || groupId;
  if (notifyTroupe && targetGroupId && !event.troupeConfirmNotified) {
    const res = await notifyTroupePrestationConfirmed({
      groupId: targetGroupId,
      eventId: event.id,
      event: { ...event, ...updates },
      actorUid,
      locale,
      markNotified: true
    });
    notifiedCount = res?.count || 0;
  }

  return {
    updates,
    notifiedCount,
    toastKey: notifiedCount > 0 ? 'eventDetailsUi.eventValidatedNotified' : 'eventDetailsUi.eventValidatedSilent'
  };
}

/**
 * Exécute un changement de statut générique (hors confirmation de prestation en option).
 *
 * @param {Object} params Paramètres de transition
 * @returns {Promise<{ cancelled: boolean, toastText?: string, durationMs?: number }>}
 */
export async function executeGenericEventStatusChange({
  event,
  groupId,
  newStatus,
  confirm,
  t
}) {
  const updates = { status: newStatus };
  let isConfirmingNow = false;
  let isCancellingNow = false;

  if (event.status === 'a_confirmer' && newStatus === 'confirme') {
    const isOk = await confirm({
      title: t('eventDetailsUi.confirmEventTitle'),
      message: t('eventDetailsUi.confirmEventMessage'),
      confirmText: t('eventDetailsUi.confirmEventBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return { cancelled: true };
    updates.wasConfirmedLater = true;
    isConfirmingNow = true;
  } else if (event.status !== 'annule' && newStatus === 'annule') {
    const isOk = await confirm({
      title: t('eventDetailsUi.cancelEventTitle'),
      message: t('eventDetailsUi.cancelEventMessage'),
      confirmText: t('eventDetailsUi.cancelEventBtn'),
      cancelText: t('common.back'),
      variant: 'danger'
    });
    if (!isOk) return { cancelled: true };
    isCancellingNow = true;
  }

  await updateAgendaEvent({
    eventId: event.id,
    groupId: event.groupId || groupId,
    updates
  });

  if (isConfirmingNow && event.groupId) {
    const result = await triggerEventStatusAutomation(event.groupId, { ...event, ...updates }, 'eventConfirmed');
    return {
      cancelled: false,
      toastText: result.triggeredCount > 0
        ? t('eventDetailsUi.eventValidatedNotified', { count: result.triggeredCount })
        : t('eventDetailsUi.eventValidatedSilent'),
      durationMs: 4500
    };
  }

  if (isCancellingNow && event.groupId) {
    const result = await triggerEventStatusAutomation(event.groupId, { ...event, ...updates }, 'eventCancelled');
    return {
      cancelled: false,
      toastText: result.triggeredCount > 0
        ? t('eventDetailsUi.eventCancelledNotified', { count: result.triggeredCount })
        : t('eventDetailsUi.eventCancelledSilent'),
      durationMs: 4500
    };
  }

  return { cancelled: false, toastText: t('eventDetailsUi.statusUpdatedToast'), durationMs: 3000 };
}
