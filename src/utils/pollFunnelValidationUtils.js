import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';
import { cleanFirestorePayload } from './firestoreUtils.js';
import { normalizeWorkshopPolicy, partitionWorkshopParticipants } from './workshopSanctuaryUtils.js';

/** Appelle la Cloud Function callable `manageEventPoll` (interceptée localement en Mode Démo). */
async function invokeManageEventPoll(payload, customCallable = null) {
  if (typeof customCallable === 'function') {
    return customCallable(payload);
  }
  const callable = httpsCallable(functions, 'manageEventPoll');
  const { data } = await callable(payload);
  return data;
}

/** Complète la carte des membres avec les votants déjà résolus dans la matrice. */
function enrichUsersWithMatrix(allUsersMap, matrix, slotId, pupitres) {
  const enriched = { ...allUsersMap };
  (pupitres || []).forEach((p) => {
    (matrix?.[slotId]?.[p]?.availableMembers || []).forEach((m) => {
      if (m?.uid && !enriched[m.uid]) {
        enriched[m.uid] = {
          id: m.uid,
          name: m.name || m.prenom || 'Membre',
          instrumentPrincipal: m.instrumentChoisi || p
        };
      }
    });
  });
  return enriched;
}

/** Valide unitairement un créneau de sondage pour un pupitre donné ("En entonnoir") via `manageEventPoll`. */
export async function confirmSinglePupitrePollSlot({
  pupitre,
  targetEventId,
  allowLatecomers = true,
  otherPupitresPolicy = 'reconfirm',
  matrix = {},
  pollOptions = [],
  event = {},
  allUsersMap = {},
  pupitresList = [],
  linkedInstruments = [],
  callManageEventPoll = null
}) {
  if (!pupitre || !targetEventId) throw new Error('Paramètres manquants.');
  const slotEv = pollOptions.find((ev) => ev.id === targetEventId);
  if (!slotEv) throw new Error('Créneau cible introuvable.');

  const cleanPolicy = normalizeWorkshopPolicy(otherPupitresPolicy);
  const baseTitre = String(event.titre || slotEv.titre || 'Atelier').replace(/\s*—\s*.*$/, '').trim();
  const mergedAssigned = Array.from(
    new Set([...(Array.isArray(slotEv.pollAssignedPupitres) ? slotEv.pollAssignedPupitres : []), pupitre])
  );
  const finalTitre = `${baseTitre} — ${mergedAssigned.join(' & ')}`;
  const enrichedUsers = enrichUsersWithMatrix(allUsersMap, matrix, targetEventId, mergedAssigned);
  const triaged = partitionWorkshopParticipants({
    event: slotEv,
    targetPupitres: mergedAssigned,
    policy: cleanPolicy,
    allUsersMap: enrichedUsers,
    pupitresList,
    linkedInstruments,
    mode: 'poll_validation'
  });

  await invokeManageEventPoll(
    cleanFirestorePayload({
      action: 'confirm_pupitre_funnel_slot',
      groupId: event.groupId || slotEv.groupId || '',
      pollGroupId: event.pollGroupId || slotEv.pollGroupId || '',
      targetEventId,
      pupitre,
      titre: finalTitre,
      pollAssignedPupitres: mergedAssigned,
      inscriptions: triaged.inscriptions,
      allowLatecomers: Boolean(allowLatecomers),
      otherPupitresPolicy: cleanPolicy,
      saveAssociationPolicy: true
    }),
    callManageEventPoll
  );

  return {
    validatedSlot: slotEv,
    finalTitre,
    reconfirmRecipients: triaged.reconfirmRecipients,
    mergedAssigned
  };
}

/** Valide globalement la répartition par pupitre (tous les pupitres restants d'un coup) via `manageEventPoll`. */
export async function executeBatchPupitreDispatch({
  pollEvents = [],
  allocation = {},
  matrix = {},
  targetPupitres = [],
  allowLatecomers = true,
  otherPupitresPolicy = 'reconfirm',
  baseTitre = 'Atelier',
  allUsersMap = {},
  pupitresList = [],
  linkedInstruments = [],
  callManageEventPoll = null
}) {
  const cleanPolicy = normalizeWorkshopPolicy(otherPupitresPolicy);
  const reconfirmSlots = [];
  const slotUpdates = [];

  pollEvents.forEach((slotEv) => {
    if (slotEv.status && slotEv.status !== 'sondage') return;
    const assignedPupitres = (targetPupitres || []).filter((p) => allocation[p] === slotEv.id);
    if (assignedPupitres.length === 0) return;

    const enrichedUsers = enrichUsersWithMatrix(allUsersMap, matrix, slotEv.id, assignedPupitres);
    const triaged = partitionWorkshopParticipants({
      event: slotEv,
      targetPupitres: assignedPupitres,
      policy: cleanPolicy,
      allUsersMap: enrichedUsers,
      pupitresList,
      linkedInstruments,
      mode: 'poll_validation'
    });
    const slotDateDebut = slotEv.dateDebut || slotEv.date || '';
    const pupitreLabel = assignedPupitres.join(' & ');
    slotUpdates.push(
      cleanFirestorePayload({
        eventId: slotEv.id,
        titre: `${baseTitre} — ${pupitreLabel}`,
        pollAssignedPupitres: assignedPupitres,
        inscriptions: triaged.inscriptions
      })
    );
    if (cleanPolicy === 'reconfirm' && triaged.reconfirmRecipients.length > 0) {
      reconfirmSlots.push({
        eventId: slotEv.id,
        rawDate: slotDateDebut,
        pupitreLabel,
        recipientIds: triaged.reconfirmRecipients.map((r) => r.uid)
      });
    }
  });

  const firstEv = pollEvents[0] || {};
  await invokeManageEventPoll(
    cleanFirestorePayload({
      action: 'confirm_pupitre_batch_dispatch',
      groupId: firstEv.groupId || '',
      pollGroupId: firstEv.pollGroupId || '',
      allowLatecomers: Boolean(allowLatecomers),
      otherPupitresPolicy: cleanPolicy,
      saveAssociationPolicy: true,
      slotUpdates
    }),
    callManageEventPoll
  );

  return { reconfirmSlots, policy: cleanPolicy };
}

/** Valide définitivement l'option gagnante unique d'un sondage classique via `manageEventPoll`. */
export async function executeSingleWinningPollOption({
  winningOptionEvent,
  allUsersMap = {},
  groupId,
  callManageEventPoll = null
}) {
  if (!winningOptionEvent?.id) throw new Error('Créneau gagnant introuvable.');
  const userNamesMap = {};
  Object.entries(allUsersMap || {}).forEach(([uid, u]) => {
    if (u?.name) userNamesMap[uid] = u.name;
  });

  await invokeManageEventPoll(
    cleanFirestorePayload({
      action: 'confirm_single_winner',
      groupId: groupId || winningOptionEvent.groupId || '',
      pollGroupId: winningOptionEvent.pollGroupId || '',
      winningEventId: winningOptionEvent.id,
      userNamesMap
    }),
    callManageEventPoll
  );
}
