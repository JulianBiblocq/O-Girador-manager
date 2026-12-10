import { doc, getDoc, updateDoc, deleteField } from 'firebase/firestore';
import { db } from '../firebase';
import { generateGameQuestions } from './gameQuizGenerator';
import { getActiveSeasonPieces } from './cadavreExquisGenerator';

export const EMPTY_CADAVRE_CHAIN = {
  piece: null,
  instrument: null,
  patternChoice: null,
  signalChoice: null,
  bonusChoice: null
};

/**
 * Construit la charge Firestore de lancement d'une salle (Roda Quiz ou Cadavre Exquis)
 * en initialisant `startedAt`, `questionStartedAt` et `revealStartedAt: null`.
 */
export function buildLaunchRoomPayload(players = {}, theme = 'rythme', contextData = {}) {
  const playerOrder = Object.keys(players);
  const totalRounds = Math.max(1, playerOrder.length);
  const startedAt = Date.now();

  if (theme === 'cadavre_exquis') {
    const activePieces = getActiveSeasonPieces(contextData?.repertoire);
    const stepChoices = (activePieces.length > 0 ? activePieces : (contextData?.repertoire || [])).slice(0, 4);
    return {
      status: 'playing',
      theme: 'cadavre_exquis',
      startedAt,
      totalRounds,
      currentRoundIndex: 0,
      roundPhase: 'step_piece',
      playerOrder,
      chain: { ...EMPTY_CADAVRE_CHAIN },
      councilVotes: {},
      teamScore: 0,
      roundEvaluation: null,
      stepChoices
    };
  }

  const questions = generateGameQuestions(theme, contextData);
  const reset = Object.fromEntries(
    playerOrder.flatMap((uid) => [
      [`players.${uid}.score`, 0],
      [`players.${uid}.currentAnswer`, null]
    ])
  );
  return {
    status: 'playing',
    startedAt,
    currentQuestionIndex: 0,
    phase: 'question',
    questionStartedAt: startedAt,
    revealStartedAt: null,
    questions,
    ...reset
  };
}

/**
 * Retourne l'identifiant d'hôte déclaré sur le document de salle.
 * Supporte `hostUid` (schéma canonique) et `hostId` (repli défensif).
 *
 * @param {Object|null} roomData Document Firestore de la salle
 * @returns {string|null}
 */
export function getDeclaredHostUid(roomData) {
  return roomData?.hostUid || roomData?.hostId || null;
}

/**
 * Résout l'hôte effectif d'une salle active :
 * - si l'hôte déclaré est toujours présent dans `players`, il reste pilote ;
 * - sinon, le premier UID trié encore présent dans `players` prend automatiquement le relais.
 *
 * @param {Object|null} roomData Document Firestore de la salle
 * @returns {string|null}
 */
export function resolveEffectiveHostUid(roomData) {
  const players = roomData?.players || {};
  const declaredHost = getDeclaredHostUid(roomData);
  if (declaredHost && players[declaredHost]) {
    return declaredHost;
  }
  const sortedIds = Object.keys(players).sort();
  return sortedIds[0] || null;
}

/**
 * Détermine si l'utilisateur courant est autorisé à déclencher une transition de phase :
 * - immédiatement s'il est l'hôte actif ;
 * - immédiatement s'il est le premier UID trié lorsque l'hôte a quitté `players` ;
 * - après le délai de grâce (`+2 500 ms`) s'il est le premier relais non-hôte et que l'onglet hôte est en veille.
 *
 * @param {Object|null} roomData Document Firestore de la salle
 * @param {string|null} currentUserId UID du joueur local
 * @param {Object} [timing] Paramètres de délai écoulé
 * @returns {boolean}
 */
export function canPilotGameTransition(
  roomData,
  currentUserId,
  { elapsedMs = 0, durationMs = 0, graceMs = 2500, forceGraceReached = false } = {}
) {
  const players = roomData?.players || {};
  if (!currentUserId || !players[currentUserId]) {
    return false;
  }
  const declaredHost = getDeclaredHostUid(roomData);
  const sortedIds = Object.keys(players).sort();
  if (declaredHost && players[declaredHost]) {
    if (currentUserId === declaredHost) {
      return true;
    }
    const graceReached = forceGraceReached || (durationMs > 0 && elapsedMs >= durationMs + graceMs);
    if (!graceReached) {
      return false;
    }
    const relayUid = sortedIds.find((uid) => uid !== declaredHost) || sortedIds[0];
    return currentUserId === relayUid;
  }
  return currentUserId === sortedIds[0];
}

/**
 * Calcule le temps écoulé dans une phase en protégeant contre la dérive d'horloge entre smartphones.
 * Utilise l'horodatage Firestore si l'écart avec l'instant local d'entrée reste cohérent,
 * sinon s'ancre proprement sur l'horloge locale du client.
 *
 * @param {Object} params Horodatages local et distant
 * @returns {number} Temps écoulé borné en millisecondes
 */
export function computeClockSafeElapsedMs({
  nowMs,
  phaseEnteredAtMs,
  remoteStartedAtMs,
  maxSkewMs = 1500
}) {
  const localElapsed = Math.max(0, nowMs - phaseEnteredAtMs);
  if (typeof remoteStartedAtMs !== 'number' || !Number.isFinite(remoteStartedAtMs)) {
    return localElapsed;
  }
  const remoteElapsed = Math.max(0, nowMs - remoteStartedAtMs);
  if (Math.abs(remoteElapsed - localElapsed) > maxSkewMs) {
    return localElapsed;
  }
  return remoteElapsed;
}

/**
 * Retire proprement un joueur de la salle (lobby ou partie en cours).
 * - Supprime son entrée dans `players` via `deleteField()` et le retire de `playerOrder`.
 * - Transfère automatiquement `hostUid` au premier joueur restant si l'hôte part.
 * - Clôture la salle (`cancelled` en lobby, `finished` en cours de partie) s'il ne reste plus aucun joueur.
 *
 * @param {string} roomId Identifiant de la salle Firestore
 * @param {string} userId UID du joueur qui quitte
 */
export async function leaveGameRoomAndTransferHost(roomId, userId) {
  if (!roomId || !userId) return;
  const roomRef = doc(db, 'game_rooms', roomId);
  const snap = await getDoc(roomRef);
  if (!snap.exists()) return;

  const data = snap.data() || {};
  if (data.status !== 'lobby' && data.status !== 'playing') return;

  const players = data.players || {};
  if (!players[userId]) return;

  const remainingIds = Object.keys(players)
    .filter((uid) => uid !== userId)
    .sort();

  const updates = {
    [`players.${userId}`]: deleteField()
  };

  if (Array.isArray(data.playerOrder)) {
    updates.playerOrder = data.playerOrder.filter((uid) => uid !== userId);
  }

  if (remainingIds.length === 0) {
    updates.status = data.status === 'playing' ? 'finished' : 'cancelled';
  } else if (getDeclaredHostUid(data) === userId) {
    const nextHostUid = remainingIds[0];
    const nextHost = players[nextHostUid] || {};
    updates.hostUid = nextHostUid;
    updates.hostName = nextHost.name || 'Hôte';
    updates.hostAvatar = nextHost.avatar || '';
    updates[`players.${nextHostUid}.isHost`] = true;
  }

  await updateDoc(roomRef, updates);
}
