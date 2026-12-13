import { resolvePupitreForInstrument } from './tagUtils.js';
import { isMemberArchived } from './memberUtils.js';
import { getEffectiveEventVotes } from './pollVoteUtils.js';
import { hasAssociationDanceSection } from './associationSectionsHelper.js';

const PLACEHOLDER_INSTRUMENTS = new Set(['en attente', 'en_attente', 'aucun', 'autre', 'none']);

/** Vérifie qu'un libellé d'instrument correspond à une pratique réelle (hors valeurs d'attente). */
export function isConcretePollInstrument(value) {
  if (!value || typeof value !== 'string') return false;
  const clean = value.trim().toLowerCase();
  return Boolean(clean) && !PLACEHOLDER_INSTRUMENTS.has(clean);
}

/** Associe un libellé brut à l'un des pupitres cibles (insensible à la casse et aux pupitres liés). */
function matchInstrumentToTargetPupitre(rawInst, targetPupitres = [], linkedInstruments = []) {
  if (!isConcretePollInstrument(rawInst)) return '';
  const resolved = resolvePupitreForInstrument(rawInst.trim(), targetPupitres, linkedInstruments);
  const targetNorm = String(resolved || rawInst).toLowerCase().trim();
  return (
    (targetPupitres || []).find((p) => p.toLowerCase().trim() === targetNorm) || ''
  );
}

/**
 * Résout le pupitre principal (`primary`) et les pupitres secondaires / renforts (`secondaries`)
 * d'un adhérent parmi une liste de pupitres cibles (Option 2 : `instrumentSecondaire`,
 * `ancienInstrumentRenfort` si volontaire, autres `instrumentsJoues` actifs et `Danse`).
 */
export function resolveMemberPollPupitres(user, targetPupitres = [], linkedInstruments = [], assocConfig = null) {
  const danceAllowed = assocConfig ? hasAssociationDanceSection(assocConfig) : true;
  const effectiveTargets = danceAllowed
    ? targetPupitres
    : (targetPupitres || []).filter((p) => String(p || '').trim().toLowerCase() !== 'danse');
  const firstPlayed = Array.isArray(user?.instrumentsJoues) ? user.instrumentsJoues[0] : '';
  const primaryCandidates = [user?.instrumentPrincipal, user?.instrument, firstPlayed];
  const concretePrimary = primaryCandidates.find((c) => isConcretePollInstrument(c) && (danceAllowed || String(c).trim().toLowerCase() !== 'danse')) || '';
  const isPureDancer = danceAllowed && !concretePrimary && user?.pratiqueDanse === true;
  const rawPrimary = concretePrimary || (isPureDancer ? 'Danse' : '');
  const matchedPrimary = matchInstrumentToTargetPupitre(rawPrimary, effectiveTargets, linkedInstruments);

  const isVoluntaryRenfort =
    user?.volontaireAncienInstrument === true || user?.accordRenfortAncienInstrument === true;
  const rawSecondaries = [
    user?.instrumentSecondaire,
    isVoluntaryRenfort ? user?.ancienInstrumentRenfort : '',
    ...(user?.isNew !== true && Array.isArray(user?.instrumentsJoues) ? user.instrumentsJoues : []),
    ...(danceAllowed && user?.pratiqueDanse === true ? ['Danse'] : [])
  ].filter((inst) => isConcretePollInstrument(inst) && (danceAllowed || String(inst).trim().toLowerCase() !== 'danse'));

  const secondarySet = new Set();
  rawSecondaries.forEach((inst) => {
    const match = matchInstrumentToTargetPupitre(inst, effectiveTargets, linkedInstruments);
    if (match && match !== matchedPrimary) secondarySet.add(match);
  });

  const secondaryPupitres = Array.from(secondarySet);
  return {
    primary: matchedPrimary,
    secondaries: secondaryPupitres,
    primaryPupitre: matchedPrimary,
    primaryInstrument: rawPrimary || matchedPrimary,
    secondaryPupitres
  };
}

/** Indique si un membre est éligible pour voter sur un sondage filtré par `targetPupitres` (titulaire OU renfort/secondaire). */
export function isMemberEligibleForPollTargetPupitres(user, targetPupitres = [], linkedInstruments = []) {
  if (!Array.isArray(targetPupitres) || targetPupitres.length === 0) return true;
  const { primaryPupitre, secondaryPupitres } = resolveMemberPollPupitres(user, targetPupitres, linkedInstruments);
  return Boolean(primaryPupitre || secondaryPupitres.length > 0);
}

/** Retourne le pupitre principal résolu d'un adhérent parmi une liste de pupitres cibles. */
export function getMemberPrimaryPupitre(user, targetPupitres = [], linkedInstruments = []) {
  const { primaryPupitre, primaryInstrument } = resolveMemberPollPupitres(user, targetPupitres, linkedInstruments);
  return primaryPupitre || primaryInstrument || '';
}

/** Construit la matrice croisée (Dates x Pupitres) avec titulaires, renforts/secondaires, Indispo et Sans réponse. */
export function buildPollPupitreMatrix({ pollEvents = [], allUsers = [], targetPupitres = [], linkedInstruments = [], assocConfig = null }) {
  const danceAllowed = assocConfig ? hasAssociationDanceSection(assocConfig) : true;
  const effectiveTargetPupitres = danceAllowed
    ? targetPupitres
    : (targetPupitres || []).filter((p) => String(p || '').trim().toLowerCase() !== 'danse');
  const activeMembers = (allUsers || [])
    .filter((u) => u && !isMemberArchived(u))
    .map((u) => {
      const uid = u.id || u.uid;
      const { primaryPupitre, primaryInstrument, secondaryPupitres } = resolveMemberPollPupitres(u, effectiveTargetPupitres, linkedInstruments, assocConfig);
      return {
        id: uid,
        uid,
        name: `${u.prenom || ''} ${u.nom || ''}`.trim() || u.displayName || 'Membre',
        prenom: (u.prenom || u.displayName || 'Membre').trim(),
        photoURL: u.photoURL || '',
        primaryPupitre,
        instrumentChoisi: primaryInstrument || primaryPupitre,
        secondaryPupitres
      };
    });

  const validEvents = (pollEvents || []).filter((ev) => ev?.id);
  const votesByEvent = Object.fromEntries(validEvents.map((ev) => [ev.id, getEffectiveEventVotes(ev)]));
  const pupitreStats = {};
  (effectiveTargetPupitres || []).forEach((p) => {
    const members = activeMembers.filter((m) => m.primaryPupitre === p);
    const totallyUnansweredMembers = members.filter(
      (m) => !validEvents.some((ev) => ['dispo', 'indispo'].includes(votesByEvent[ev.id]?.[m.uid]))
    );
    pupitreStats[p] = {
      members,
      totalPupitre: members.length,
      respondedCount: members.length - totallyUnansweredMembers.length,
      totallyUnansweredMembers
    };
  });

  const matrix = { pupitreStats };
  validEvents.forEach((ev) => {
    const votes = votesByEvent[ev.id] || {};
    matrix[ev.id] = {};
    (effectiveTargetPupitres || []).forEach((p) => {
      const { members = [], totalPupitre = 0, respondedCount = 0, totallyUnansweredMembers = [] } = pupitreStats[p] || {};
      const availableMembers = members.filter((m) => votes[m.uid] === 'dispo');
      const unavailableMembers = members.filter((m) => votes[m.uid] === 'indispo');
      const unansweredMembers = members.filter((m) => !votes[m.uid]);
      const secondaryAvailableMembers = activeMembers.filter((m) => m.secondaryPupitres.includes(p) && votes[m.uid] === 'dispo');
      const count = availableMembers.length;
      const percentage = Math.round((count / Math.max(1, totalPupitre)) * 100);
      matrix[ev.id][p] = {
        availableMembers,
        unavailableMembers,
        unansweredMembers,
        secondaryAvailableMembers,
        count,
        totalPupitre,
        percentage,
        respondedCount,
        totallyUnansweredMembers
      };
    });
  });
  return matrix;
}

/** Calcule par backtracking exact l'affectation optimale (1 créneau distinct par pupitre). */
export function computeOptimalPupitreAllocation(matrix = {}, pollEvents = [], targetPupitres = []) {
  const eventIds = (pollEvents || []).map((e) => e.id).filter(Boolean);
  const pupitres = (targetPupitres || []).filter(Boolean);
  if (eventIds.length === 0 || pupitres.length === 0) {
    return { allocation: {}, byEventId: {}, totalPresents: 0, score: 0 };
  }

  let bestScore = -1;
  let bestPresents = 0;
  let bestAllocation = {};
  const currentAlloc = {};
  const usedDates = new Set();

  const backtrack = (idx, accScore, accPresents) => {
    if (idx === pupitres.length) {
      if (accScore > bestScore) {
        bestScore = accScore;
        bestPresents = accPresents;
        bestAllocation = { ...currentAlloc };
      }
      return;
    }
    const p = pupitres[idx];
    const allowReuse = usedDates.size >= eventIds.length;
    for (let i = 0; i < eventIds.length; i++) {
      const evId = eventIds[i];
      if (!allowReuse && usedDates.has(evId)) continue;
      const cell = matrix?.[evId]?.[p] || { count: 0, totalPupitre: 0 };
      const c = cell.count || 0;
      const t = Math.max(1, cell.totalPupitre || 0);
      const wasUsed = usedDates.has(evId);
      usedDates.add(evId);
      currentAlloc[p] = evId;
      backtrack(idx + 1, accScore + c + 0.01 * (c / t), accPresents + c);
      delete currentAlloc[p];
      if (!wasUsed) usedDates.delete(evId);
    }
  };

  backtrack(0, 0, 0);
  const byEventId = Object.fromEntries(eventIds.map((id) => [id, []]));
  Object.entries(bestAllocation).forEach(([p, evId]) => {
    if (!byEventId[evId]) byEventId[evId] = [];
    byEventId[evId].push(p);
  });
  return { allocation: bestAllocation, byEventId, totalPresents: bestPresents, score: Number(bestScore.toFixed(4)) };
}
