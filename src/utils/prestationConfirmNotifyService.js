/**
 * Service centralisé d'alerte troupe lors de la confirmation d'une prestation.
 * Cible tous les membres actifs concernés par les disciplines de la prestation
 * (quel que soit leur statut RSVP actuel, y compris « absent »), avec garde anti-doublon.
 */

import {
  getActiveGroupMembers,
  dispatchBulkInAppAndPushNotification,
  NOTIFICATION_TYPES
} from './inAppNotificationService.js';
import { updateAgendaEvent } from '../services/agendaEventService.js';
import { isMemberArchived } from './memberUtils.js';
import { resolveMemberArtisticProfile } from './memberArtisticProfileUtils.js';
import { stripPrestationOptionPrefix } from './agendaPrestationConfirmUtils.js';

/**
 * Vérifie si un membre actif est concerné par les disciplines activées sur la prestation.
 * Ne filtre jamais sur `event.inscriptions` (inclut les membres ayant répondu `'absent'`).
 *
 * @param {Object} member Profil membre Firestore
 * @param {Object} event Document événement prestation
 * @returns {boolean}
 */
export function memberMatchesPrestationDisciplines(member, event = {}) {
  if (!member || isMemberArchived(member) || member.isDependent) return false;

  const includesPercussion = event?.includesPercussion !== false;
  const includesDance = event?.includesDance !== false;

  if ((includesPercussion && includesDance) || (!includesPercussion && !includesDance)) {
    return true;
  }

  const artistic = resolveMemberArtisticProfile(member);
  const hasExtraPercussion =
    (Array.isArray(member.instrumentsPrincipaux) && member.instrumentsPrincipaux.length > 0) ||
    Boolean(member.niveauxParInstrument && Object.keys(member.niveauxParInstrument).length > 0) ||
    Boolean(member.pratiqueChant || member.isSinger);

  const isPercussionOrVocal =
    artistic.hasValidatedPercussion ||
    artistic.hasActivePercussionWishes ||
    hasExtraPercussion ||
    member.pratiquePercussion === true ||
    (!artistic.isPureDancer && artistic.isAwaitingPercussionOrientation);

  const isDancer = artistic.practicesDance;

  return (includesPercussion && isPercussionOrVocal) || (includesDance && isDancer);
}

/**
 * Filtre une liste de membres actifs selon les disciplines de la prestation.
 *
 * @param {Array<Object>} members Membres actifs de l'association
 * @param {Object} event Document événement prestation
 * @returns {Array<Object>}
 */
export function filterMembersForPrestationDisciplines(members = [], event = {}) {
  if (!Array.isArray(members)) return [];
  return members.filter((member) => memberMatchesPrestationDisciplines(member, event));
}

/**
 * Construit le titre et le message bilingue (FR / PT-BR) de confirmation de prestation.
 *
 * @param {Object} event Document événement prestation
 * @param {string} locale Code langue (`'fr'` ou `'pt'`)
 * @returns {{ titre: string, message: string }}
 */
export function buildPrestationConfirmedNotificationContent(event = {}, locale = 'fr') {
  const isPt = String(locale || '').toLowerCase().startsWith('pt');
  const rawTitle = event?.titre || event?.title || (isPt ? 'Apresentação' : 'Prestation');
  const cleanTitle = stripPrestationOptionPrefix(rawTitle) || rawTitle;

  const rawDate = event?.date || event?.dateDebut || '';
  const dateObj = rawDate ? new Date(rawDate) : null;
  const formattedDate = dateObj && !Number.isNaN(dateObj.getTime())
    ? dateObj.toLocaleDateString(isPt ? 'pt-BR' : 'fr-FR', {
        weekday: 'short',
        day: '2-digit',
        month: 'short'
      })
    : '';

  if (isPt) {
    const dateSuffix = formattedDate ? ` (${formattedDate})` : '';
    return {
      titre: `✓ Apresentação confirmada: ${cleanTitle}`,
      message: `A apresentação « ${cleanTitle} »${dateSuffix} está oficialmente confirmada!`
    };
  }

  const dateSuffix = formattedDate ? ` (${formattedDate})` : '';
  return {
    titre: `✓ Prestation confirmée : ${cleanTitle}`,
    message: `La prestation « ${cleanTitle} »${dateSuffix} est officiellement confirmée !`
  };
}

/**
 * Envoie une notification groupée (cloche + push) aux membres actifs des disciplines concernées
 * et persiste `troupeConfirmNotified: true` sur l'événement (garde anti-doublon).
 *
 * @param {Object} params Paramètres d'envoi
 * @returns {Promise<{ notified: boolean, skippedReason?: string, recipientIds: string[], count?: number }>}
 */
export async function notifyTroupePrestationConfirmed({
  groupId,
  eventId,
  event = {},
  actorUid = null,
  locale = 'fr',
  markNotified = true,
  deps = {}
}) {
  if (!groupId || !eventId) {
    return { notified: false, skippedReason: 'missing_ids', recipientIds: [] };
  }

  if (event?.troupeConfirmNotified === true) {
    return { notified: false, skippedReason: 'already_notified', recipientIds: [] };
  }

  const getMembers = deps.getMembers || getActiveGroupMembers;
  const dispatchBulk = deps.dispatchBulk || dispatchBulkInAppAndPushNotification;
  const updateEvent = deps.updateEvent || updateAgendaEvent;

  const activeMembers = await getMembers(groupId, actorUid);
  const eligible = filterMembersForPrestationDisciplines(activeMembers, event);
  const recipientIds = Array.from(new Set(eligible.map((m) => m.id || m.uid).filter(Boolean)));

  if (recipientIds.length === 0) {
    return { notified: false, skippedReason: 'no_recipients', recipientIds: [] };
  }

  const { titre, message } = buildPrestationConfirmedNotificationContent(event, locale);

  await dispatchBulk({
    recipientIds,
    groupId,
    type: NOTIFICATION_TYPES.AGENDA_NEW_EVENT,
    titre,
    message,
    targetUrl: `/app/agenda?eventId=${eventId}`,
    icon: '🔔',
    sendPush: true
  });

  if (markNotified !== false) {
    await updateEvent({
      eventId,
      groupId,
      updates: { troupeConfirmNotified: true }
    });
  }

  return { notified: true, recipientIds, count: recipientIds.length };
}
