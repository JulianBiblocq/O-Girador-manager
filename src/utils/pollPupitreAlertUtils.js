import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';
import { resolveMemberPollPupitres } from './pollAllocationUtils.js';
import { getEffectiveEventVotes } from './pollVoteUtils.js';
import { isMemberArchived } from './memberUtils.js';
import { notifyMembersByTag } from './inAppNotificationService.js';

/** Normalise une clé de pupitre pour construire un champ booléen sûr dans Firestore. */
export function buildPupitreNotifiedFieldKey(pupitre = '') {
  const slug = String(pupitre || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .toLowerCase();
  return `pollFullPupitreNotified_${slug}`;
}

/**
 * Vérifie après un vote sur un sondage `pupitre_dispatch` si 100 % des membres actifs titulaires
 * (`primary`) du pupitre du votant ont répondu (`dispo` ou `indispo`), réclame atomiquement
 * le verrou via `manageEventPoll` (`claim_full_pupitre_quorum`) et notifie la Mestria / le Bureau.
 */
export async function checkAndNotifyFullPupitreParticipation({
  pollOptions = [],
  event = {},
  voterUid,
  updatedOptionId,
  updatedVotesForOption,
  effectiveAllUsers = [],
  pupitresList = [],
  linkedInstruments = [],
  formatDate,
  callManageEventPoll = null,
  notifyMembersByTagFn = notifyMembersByTag
}) {
  try {
    if (!voterUid || !Array.isArray(pollOptions) || pollOptions.length === 0) return false;
    const isDispatch = (event.pollMode || pollOptions[0]?.pollMode) === 'pupitre_dispatch';
    if (!isDispatch) return false;

    const targetPupitres =
      Array.isArray(event.pollTargetPupitres) && event.pollTargetPupitres.length > 0
        ? event.pollTargetPupitres
        : Array.isArray(pollOptions[0]?.pollTargetPupitres) && pollOptions[0].pollTargetPupitres.length > 0
          ? pollOptions[0].pollTargetPupitres
          : pupitresList;

    const voterProfile = effectiveAllUsers.find((u) => (u.id || u.uid) === voterUid);
    if (!voterProfile) return false;

    // Seul un membre titulaire (`primary`) du pupitre peut déclencher le quorum 100 %
    const { primaryPupitre: voterPupitre } = resolveMemberPollPupitres(voterProfile, targetPupitres, linkedInstruments);
    if (!voterPupitre || !targetPupitres.includes(voterPupitre)) return false;

    const notifiedKey = buildPupitreNotifiedFieldKey(voterPupitre);
    const alreadyNotified = Boolean(
      event[notifiedKey] || pollOptions.some((opt) => opt && opt[notifiedKey] === true)
    );
    if (alreadyNotified) return false;

    // Effectif quorum calculé strictement sur les titulaires actifs (les renforts ne bloquent jamais)
    const activeTitularMembers = effectiveAllUsers.filter((u) => {
      if (!u || isMemberArchived(u) || u.isNew === true || u.pending === true) return false;
      const uid = u.id || u.uid;
      if (!uid) return false;
      const resolved = resolveMemberPollPupitres(u, targetPupitres, linkedInstruments);
      return resolved.primaryPupitre === voterPupitre;
    });

    const totalMembers = activeTitularMembers.length;
    if (totalMembers === 0) return false;

    const openOptions = pollOptions.filter((opt) => !opt.status || opt.status === 'sondage');
    if (openOptions.length === 0) return false;

    const getVotesForOpt = (opt) => {
      if (opt.id === updatedOptionId && updatedVotesForOption) return updatedVotesForOption;
      return getEffectiveEventVotes(opt);
    };

    const allHaveVoted = activeTitularMembers.every((member) => {
      const uid = member.id || member.uid;
      return openOptions.some((opt) => {
        const v = getVotesForOpt(opt)?.[uid];
        return v === 'dispo' || v === 'indispo';
      });
    });
    if (!allHaveVoted) return false;

    let bestOpt = openOptions[0];
    let bestCount = -1;
    openOptions.forEach((opt) => {
      const votes = getVotesForOpt(opt);
      const count = activeTitularMembers.filter((m) => votes?.[m.id || m.uid] === 'dispo').length;
      if (count > bestCount) {
        bestCount = count;
        bestOpt = opt;
      }
    });

    const bestDateLabel =
      typeof formatDate === 'function'
        ? formatDate(bestOpt.dateDebut || bestOpt.date)
        : bestOpt.dateDebut || bestOpt.date || 'Créneau';

    const groupId = event.groupId || pollOptions[0]?.groupId || '';
    const pollGroupId = event.pollGroupId || pollOptions[0]?.pollGroupId || '';
    const claimPayload = {
      action: 'claim_full_pupitre_quorum',
      groupId,
      pollGroupId,
      eventId: event.id || openOptions[0]?.id || '',
      pupitre: voterPupitre
    };

    const claimResult =
      typeof callManageEventPoll === 'function'
        ? await callManageEventPoll(claimPayload)
        : (await httpsCallable(functions, 'manageEventPoll')(claimPayload))?.data;

    if (!claimResult?.claimed) return false;

    if (groupId && typeof notifyMembersByTagFn === 'function') {
      await notifyMembersByTagFn({
        groupId,
        tags: ['Mestre', 'mestre', 'Bureau', 'bureau', 'Admin', 'admin'],
        title: `🎯 Pupitre ${voterPupitre} : 100 % ont voté !`,
        message: `Tous les titulaires de ${voterPupitre} (${totalMembers}/${totalMembers}) ont répondu sur ${event.titre || 'le sondage'}. Meilleur créneau : ${bestDateLabel} (${bestCount} dispo).`,
        targetUrl: `/app/agenda?eventId=${event.id || openOptions[0]?.id || ''}`,
        icon: '🎯'
      });
    }
    return true;
  } catch (err) {
    console.warn('checkAndNotifyFullPupitreParticipation - Erreur non bloquante :', err);
    return false;
  }
}
