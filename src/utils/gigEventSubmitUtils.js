/**
 * Soumission d'un événement Agenda depuis le Pôle Diffusion (`GigEventCreateModal`).
 * Utilise `createAgendaEvent` (compatible RBAC & Mode Démo) et notifie la troupe
 * lorsque la case est cochée.
 */

import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { createAgendaEvent } from '../services/agendaEventService';
import { normalizeSetlistArray } from './setlistItemNormalizer';
import { resolveGigStatusAfterAgendaLink } from './gigEventPrefillUtils';
import { notifyTroupePrestationConfirmed } from './prestationConfirmNotifyService';
import { notifyNewAgendaEventOrPoll } from './agendaNotificationUtils';

/**
 * Crée l'événement lié dans l'Agenda, met à jour le dossier Diffusion et envoie la notification si demandée.
 *
 * @param {Object} params Paramètres de création
 * @returns {Promise<string>} Identifiant de l'événement créé
 */
export async function submitGigAgendaEvent({
  gig,
  formData,
  groupId,
  isPastEventDate = false,
  actorUid = null,
  locale = 'fr'
}) {
  const effectiveGroupId = String(gig.groupId || groupId || '').trim();
  const resolvedStatus = formData.status || (formData.isOption ? 'a_confirmer' : 'confirme');
  const isOption = Boolean(formData.isOption);
  const isDirectConfirmed = resolvedStatus === 'confirme' && !isOption;
  const shouldNotify = isPastEventDate ? false : (formData.sendPushNotification !== false);

  const eventData = {
    groupId: effectiveGroupId,
    titre: formData.titre.trim(),
    type: 'prestation',
    date: formData.date,
    dateFin: formData.dateFin || '',
    lieu: formData.lieu?.trim() || '',
    horairesPassages: formData.horairesPassages?.trim() || '',
    horaireCovoiturage: formData.horaireCovoiturage?.trim() || '',
    niveauRequis: formData.niveauRequis || 'tous',
    niveauDanseRequis: formData.niveauDanseRequis || 'aucun',
    lienDocument: formData.lienDocument?.trim() || '',
    distanceAllerRetourKm: parseFloat(formData.distanceAllerRetourKm) || 0,
    status: resolvedStatus,
    isOption,
    isPublic: isPastEventDate ? false : Boolean(formData.isPublic),
    includesPercussion: formData.includesPercussion !== false,
    includesDance: formData.includesDance !== false,
    enableCarpool: formData.enableCarpool !== false,
    sendPushNotification: shouldNotify,
    clientNotified: true,
    ...(isDirectConfirmed && shouldNotify ? { troupeConfirmNotified: true } : {}),
    activerRecolteMedias: isPastEventDate ? false : (formData.activerRecolteMedias !== false),
    montantRecette: parseFloat(formData.montantRecette) || 0,
    budgetRecettes: Array.isArray(formData.budgetRecettes) ? formData.budgetRecettes : [],
    budgetDepenses: Array.isArray(formData.budgetDepenses) ? formData.budgetDepenses : [],
    dateLimiteInscription: formData.dateLimiteInscription || '',
    description: formData.description?.trim() || '',
    setlist: normalizeSetlistArray(formData.setlist),
    inscriptions: [],
    gigId: gig.id,
    createdFromGigId: gig.id
  };

  const res = await createAgendaEvent({ groupId: effectiveGroupId, eventData });
  const createdEventId = res?.id || null;
  if (!createdEventId) {
    throw new Error('AGENDA_EVENT_CREATE_FAILED');
  }

  const nextGigStatus = resolveGigStatusAfterAgendaLink(gig.status);
  const gigPatch = { eventId: createdEventId, updatedAt: serverTimestamp() };
  if (nextGigStatus && nextGigStatus !== gig.status) {
    gigPatch.status = nextGigStatus;
  }
  await updateDoc(doc(db, 'gigs_pipeline', gig.id), gigPatch);

  if (shouldNotify) {
    if (isDirectConfirmed) {
      await notifyTroupePrestationConfirmed({
        groupId: effectiveGroupId,
        eventId: createdEventId,
        event: { ...eventData, troupeConfirmNotified: false },
        actorUid,
        locale,
        markNotified: false
      });
    } else {
      await notifyNewAgendaEventOrPoll({
        groupId: effectiveGroupId,
        creatorId: actorUid,
        titre: eventData.titre,
        description: eventData.description,
        isPoll: false,
        dateStr: eventData.date,
        firstCreatedEventId: createdEventId,
        sendPush: true
      });
    }
  }

  return createdEventId;
}
