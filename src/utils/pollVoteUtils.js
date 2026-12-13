import { doc, updateDoc, deleteField } from 'firebase/firestore';
import { db } from '../firebase.js';
import { cleanFirestorePayload } from './firestoreUtils.js';
import { isConcretePollInstrument, isMemberEligibleForPollTargetPupitres } from './pollAllocationUtils.js';
import {
  canUserParticipateInReunion,
  resolveReunionPrivacyConfig,
  getTargetGroupDisplayName
} from './reunionPrivacyUtils.js';

/**
 * Utilitaires de gestion des votes et d'éligibilité sur les sondages d'événements et d'ateliers.
 */

/** Extrait le choix ('dispo' | 'indispo' | null) depuis une entrée de vote. */
export function resolveVoteChoice(voteEntry) {
  if (!voteEntry) return null;
  if (typeof voteEntry === 'string') {
    return voteEntry === 'dispo' || voteEntry === 'indispo' ? voteEntry : null;
  }
  if (typeof voteEntry === 'object') {
    const raw = voteEntry.choice || voteEntry.status || voteEntry.vote || null;
    return raw === 'dispo' || raw === 'indispo' ? raw : null;
  }
  return null;
}

/** Construit une carte unifiée `{ [uid]: 'dispo' | 'indispo' }` pour un créneau de sondage. */
export function getEffectiveEventVotes(eventDoc) {
  const result = {};
  if (!eventDoc || typeof eventDoc !== 'object') return result;

  const rawVotes = eventDoc.votes && typeof eventDoc.votes === 'object' ? eventDoc.votes : {};
  const voteTimestamps = {};

  Object.entries(rawVotes).forEach(([uid, entry]) => {
    const choice = resolveVoteChoice(entry);
    if (choice) {
      result[uid] = choice;
      if (entry && typeof entry === 'object' && entry.updatedAt) {
        voteTimestamps[uid] = entry.updatedAt;
      }
    }
  });

  const isPollEvent = Boolean(eventDoc.isPoll || eventDoc.status === 'sondage' || eventDoc.pollGroupId);
  if (isPollEvent && Array.isArray(eventDoc.inscriptions)) {
    eventDoc.inscriptions.forEach((ins) => {
      const uid = ins?.userId;
      if (!uid) return;
      const insChoice =
        ins.pollVote === 'dispo' || ins.pollVote === 'indispo'
          ? ins.pollVote
          : ins.status === 'present'
            ? 'dispo'
            : ins.status === 'absent'
              ? 'indispo'
              : null;
      if (!insChoice) return;

      const existingTs = voteTimestamps[uid];
      const insTs = ins.updatedAt || ins.timestamp || '';
      if (!result[uid] || (insTs && existingTs && insTs > existingTs)) {
        result[uid] = insChoice;
      }
    });
  }

  return result;
}

/** Construit un payload de vote strictement nettoyé incluant `instrumentSecondaire` et `ancienInstrumentRenfort`. */
export function buildSanitizedVotePayload(choice, user, profileData) {
  const firstPlayed = Array.isArray(profileData?.instrumentsJoues) ? profileData.instrumentsJoues[0] : '';
  const primaryCandidates = [profileData?.instrumentPrincipal, profileData?.instrument, firstPlayed];
  const rawPrimaryInst = primaryCandidates.find((c) => isConcretePollInstrument(c)) || '';

  const isVoluntaryRenfort =
    profileData?.volontaireAncienInstrument === true || profileData?.accordRenfortAncienInstrument === true;
  const renfortInst = isVoluntaryRenfort && isConcretePollInstrument(profileData?.ancienInstrumentRenfort)
    ? profileData.ancienInstrumentRenfort.trim()
    : '';
  const secondaryCandidates = [
    profileData?.instrumentSecondaire,
    renfortInst,
    ...(profileData?.isNew !== true && Array.isArray(profileData?.instrumentsJoues)
      ? profileData.instrumentsJoues.slice(1)
      : [])
  ];
  const rawSecondaryInst = secondaryCandidates.find((c) => isConcretePollInstrument(c) && c !== rawPrimaryInst) || '';

  return cleanFirestorePayload({
    choice: choice || '',
    status: choice || '',
    uid: user?.uid || '',
    prenom: profileData?.prenom || user?.displayName || '',
    nom: profileData?.nom || '',
    instrument: rawPrimaryInst || '',
    instrumentSecondaire: rawSecondaryInst || '',
    ancienInstrumentRenfort: renfortInst || '',
    updatedAt: new Date().toISOString()
  });
}

/**
 * Évalue l'éligibilité au vote d'un adhérent sur un sondage (réunion, étiquette, instrument ou `pollTargetPupitres`).
 * Un membre est éligible sur un sondage filtré par pupitres dès que son `primary` OU l'un de ses `secondaries` (renfort inclus) correspond.
 */
export function evaluatePollVoteEligibility({
  event = {},
  profileData = null,
  effectiveUserTags = [],
  tagsDisponibles = [],
  effectiveTargetPupitres = [],
  isPupitreDispatch = false,
  linkedInstruments = [],
  t = null
}) {
  const tr = (key, vars, fallback) => (typeof t === 'function' ? t(key, vars) : fallback);

  if (event?.type === 'reunion') {
    const canVote = canUserParticipateInReunion(event, profileData, effectiveUserTags);
    if (!canVote) {
      const cfg = resolveReunionPrivacyConfig(event);
      const groupLabel = getTargetGroupDisplayName(cfg.targetGroup, tagsDisponibles, true);
      return {
        eligible: false,
        message: tr('pollSection.restrictedReunionGroup', { group: groupLabel }, `🔒 Ce sondage est réservé au groupe : ${groupLabel}.`)
      };
    }
  }

  const resType = event?.pollRestrictionType;
  const target = event?.pollTarget;

  if (resType === 'tag' && target) {
    const userTags = Array.from(new Set([...(profileData?.tags || []), ...(effectiveUserTags || [])]));
    const targetLower = String(target).toLowerCase();
    const hasTag = userTags.some(
      (tag) => String(typeof tag === 'object' ? (tag.id || tag.nomM || tag.nom || '') : tag).toLowerCase() === targetLower
    );
    if (!hasTag) {
      return {
        eligible: false,
        message: tr('pollSection.restrictedTag', { target }, `🔒 Sondage réservé à l'étiquette « ${target} »`)
      };
    }
  }

  if (resType === 'instrument' && target) {
    const playsTarget = isMemberEligibleForPollTargetPupitres(profileData, [target], linkedInstruments);
    if (!playsTarget) {
      return {
        eligible: false,
        message: tr('pollSection.restrictedInstrument', { target }, `🔒 Sondage réservé au pupitre « ${target} »`)
      };
    }
  }

  const explicitEventTargets = Array.isArray(event?.pollTargetPupitres) ? event.pollTargetPupitres.filter(Boolean) : [];
  const filteredTargets = explicitEventTargets.length > 0
    ? explicitEventTargets
    : (isPupitreDispatch ? (effectiveTargetPupitres || []).filter(Boolean) : []);

  if (filteredTargets.length > 0 && !isMemberEligibleForPollTargetPupitres(profileData, filteredTargets, linkedInstruments)) {
    const pupitresText = filteredTargets.join(', ');
    return {
      eligible: false,
      message: tr('pollSection.restrictedPupitres', { pupitres: pupitresText }, `🔒 Sondage réservé aux pupitres : ${pupitresText}`)
    };
  }

  return { eligible: true, message: null };
}

/**
 * Enregistre le vote d'un adhérent sur un créneau de sondage avec notation pointée `votes.${uid}`
 * et repli sur `inscriptions`, puis retourne `{ nextVote, updatedVotes }` pour la détection quorum 100 %.
 */
export async function submitPollVote({ optionEvent, user, profileData, choice }) {
  if (!optionEvent?.id || !user?.uid) return null;

  const effectiveVotes = getEffectiveEventVotes(optionEvent);
  const currentChoice = effectiveVotes[user.uid] || null;
  const nextChoice = currentChoice === choice ? null : choice;
  const eventRef = doc(db, 'events', optionEvent.id);
  const nowIso = new Date().toISOString();
  const cleanVote = nextChoice ? buildSanitizedVotePayload(nextChoice, user, profileData) : null;

  try {
    await updateDoc(eventRef, {
      [`votes.${user.uid}`]: nextChoice ? cleanVote : deleteField(),
      updatedAt: nowIso
    });
  } catch {
    const currentInscriptions = Array.isArray(optionEvent.inscriptions) ? [...optionEvent.inscriptions] : [];
    const filtered = currentInscriptions.filter((ins) => ins && ins.userId !== user.uid);
    if (nextChoice && cleanVote) {
      filtered.push(
        cleanFirestorePayload({
          userId: user.uid,
          userName: `${cleanVote.prenom} ${cleanVote.nom}`.trim() || 'Membre',
          prenom: cleanVote.prenom || '',
          nom: cleanVote.nom || '',
          status: nextChoice === 'dispo' ? 'present' : 'absent',
          pollVote: nextChoice,
          instrument: cleanVote.instrument || '',
          instrumentSecondaire: cleanVote.instrumentSecondaire || '',
          ancienInstrumentRenfort: cleanVote.ancienInstrumentRenfort || '',
          instrumentChoisi: cleanVote.instrument || 'Autre',
          transport: null,
          places: 0,
          instruments: '',
          instrumentImposeParMestre: false,
          demandeRemboursementKm: false,
          besoinTransportInstrument: false,
          updatedAt: nowIso
        })
      );
    }
    await updateDoc(eventRef, { inscriptions: cleanFirestorePayload(filtered) });
  }

  const updatedVotes = { ...effectiveVotes };
  if (nextChoice) {
    updatedVotes[user.uid] = nextChoice;
  } else {
    delete updatedVotes[user.uid];
  }
  return { nextVote: nextChoice, updatedVotes };
}
