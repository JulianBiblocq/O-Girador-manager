import { useState, useEffect, useCallback } from 'react';
import {
  collection, query, where, onSnapshot, addDoc, updateDoc, getDoc,
  doc, serverTimestamp, increment
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { isRoomExpired } from '../utils/gameUtils';
import {
  EMPTY_CADAVRE_CHAIN,
  buildLaunchRoomPayload,
  leaveGameRoomAndTransferHost
} from '../utils/gameRoomLifecycleHelper';

/** Hook pour détecter et orchestrer le salon et la partie multijoueur (Quiz & Cadavre Exquis) (< 130 lignes). */
export function useActiveGameRoom(groupId, isEnabled = true) {
  const [activeRoom, setActiveRoom] = useState(null);
  const [loading, setLoading] = useState(Boolean(groupId && isEnabled));

  useEffect(() => {
    const hasAuthSession = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !isEnabled || !hasAuthSession) {
      setActiveRoom(null);
      setLoading(false);
      return;
    }
    const q = query(collection(db, 'game_rooms'), where('groupId', '==', groupId.trim().toLowerCase()), where('status', '==', 'lobby'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      let foundRoom = null;
      snapshot.forEach((docSnap) => {
        const candidate = { id: docSnap.id, ...docSnap.data() };
        if (!isRoomExpired(candidate, 10) && (!foundRoom || (candidate.createdAt?.toMillis?.() || 0) > (foundRoom.createdAt?.toMillis?.() || 0))) {
          foundRoom = candidate;
        }
      });
      setActiveRoom(foundRoom);
      setLoading(false);
    }, () => { setActiveRoom(null); setLoading(false); });
    return () => unsubscribe();
  }, [groupId, isEnabled]);

  const createRoom = useCallback(async (theme, hostProfile) => {
    if (!groupId || !hostProfile) throw new Error('Données manquantes.');
    const uid = hostProfile.uid || hostProfile.id;
    const displayName = hostProfile.prenom || hostProfile.displayName || hostProfile.nom || 'Hôte';
    const avatar = hostProfile.photoURL || hostProfile.avatar || '';
    const docRef = await addDoc(collection(db, 'game_rooms'), {
      groupId: groupId.trim().toLowerCase(), theme: theme || 'rythme', status: 'lobby',
      hostUid: uid, hostName: displayName, hostAvatar: avatar, createdAt: serverTimestamp(), maxPlayers: 4,
      players: { [uid]: { name: displayName, avatar, isHost: true, ready: true, score: 0 } }
    });
    return docRef.id;
  }, [groupId]);

  const joinRoom = useCallback(async (roomId, userProfile) => {
    if (!roomId || !userProfile) return;
    const uid = userProfile.uid || userProfile.id;
    const displayName = userProfile.prenom || userProfile.displayName || userProfile.nom || 'Joueur';
    const avatar = userProfile.photoURL || userProfile.avatar || '';
    await updateDoc(doc(db, 'game_rooms', roomId), { [`players.${uid}`]: { name: displayName, avatar, isHost: false, ready: true, score: 0 } });
  }, []);

  const leaveRoom = useCallback((roomId, userId) => leaveGameRoomAndTransferHost(roomId, userId), []);
  const cancelRoom = useCallback((roomId) => roomId && updateDoc(doc(db, 'game_rooms', roomId), { status: 'cancelled' }), []);

  const launchRoom = useCallback(async (roomId, theme = 'rythme', contextData = {}) => {
    if (!roomId) return;
    const snap = await getDoc(doc(db, 'game_rooms', roomId));
    if (!snap.exists()) return;
    const payload = buildLaunchRoomPayload(snap.data()?.players || {}, theme, contextData);
    await updateDoc(doc(db, 'game_rooms', roomId), payload);
  }, []);

  const advanceToReveal = useCallback((rId) => rId && updateDoc(doc(db, 'game_rooms', rId), { phase: 'reveal', revealStartedAt: Date.now() }), []);
  const advanceToNextQuestion = useCallback(async (roomId, nextIndex, playerIds = []) => {
    if (!roomId) return;
    const reset = Object.fromEntries(playerIds.map((u) => [`players.${u}.currentAnswer`, null]));
    await updateDoc(doc(db, 'game_rooms', roomId), { currentQuestionIndex: nextIndex, phase: 'question', questionStartedAt: Date.now(), revealStartedAt: null, ...reset });
  }, []);

  const finishGame = useCallback((rId) => rId && updateDoc(doc(db, 'game_rooms', rId), { status: 'finished' }), []);
  const submitAnswer = useCallback(async (roomId, uid, choiceIndex, isCorrect, remainingTimeRatio) => {
    if (!roomId || !uid) return;
    const points = isCorrect ? Math.round(500 + 500 * Math.max(0, Math.min(1, Number(remainingTimeRatio) || 0))) : 0;
    await updateDoc(doc(db, 'game_rooms', roomId), { [`players.${uid}.score`]: increment(points), [`players.${uid}.currentAnswer`]: { choiceIndex, isCorrect, points, answeredAt: Date.now() } });
  }, []);

  const submitChainStep = useCallback(async (roomId, stepKey, value, nextPhase, nextStepChoices = null, extraTruth = null) => {
    if (!roomId) return;
    const updates = { [`chain.${stepKey}`]: value, roundPhase: nextPhase, stepChoices: nextStepChoices, ...(extraTruth ? { roundTruth: extraTruth } : {}) };
    await updateDoc(doc(db, 'game_rooms', roomId), updates);
  }, []);

  const submitCouncilVote = useCallback(async (roomId, uid, isValid, suspectedStep = null) => {
    if (!roomId || !uid) return;
    await updateDoc(doc(db, 'game_rooms', roomId), { [`councilVotes.${uid}`]: { valid: Boolean(isValid), isValid: Boolean(isValid), suspectedStep, votedAt: Date.now() } });
  }, []);

  const evaluateRoundResult = useCallback(async (roomId, pointsEarned, roundEvaluation) => {
    if (!roomId) return;
    await updateDoc(doc(db, 'game_rooms', roomId), { teamScore: increment(pointsEarned), roundEvaluation, roundPhase: 'sentence' });
  }, []);

  const advanceToNextRound = useCallback(async (roomId, nextRoundIndex, totalRounds, firstChoices = null) => {
    if (!roomId) return;
    if (nextRoundIndex >= totalRounds) return updateDoc(doc(db, 'game_rooms', roomId), { status: 'finished' });
    await updateDoc(doc(db, 'game_rooms', roomId), { currentRoundIndex: nextRoundIndex, roundPhase: 'step_piece', chain: { ...EMPTY_CADAVRE_CHAIN }, councilVotes: {}, roundEvaluation: null, stepChoices: firstChoices });
  }, []);

  const restartLobby = useCallback(async (roomId) => {
    if (!roomId) return;
    const snap = await getDoc(doc(db, 'game_rooms', roomId));
    const players = snap.exists() ? snap.data()?.players || {} : {};
    const reset = Object.fromEntries(Object.keys(players).flatMap((u) => [[`players.${u}.score`, 0], [`players.${u}.currentAnswer`, null]]));
    await updateDoc(doc(db, 'game_rooms', roomId), {
      status: 'lobby', currentQuestionIndex: 0, phase: 'question',
      revealStartedAt: null, startedAt: null, questions: [], createdAt: serverTimestamp(), ...reset
    });
  }, []);

  return {
    activeRoom, loading, createRoom, joinRoom, leaveRoom, cancelRoom, launchRoom,
    advanceToReveal, advanceToNextQuestion, finishGame, submitAnswer, restartLobby,
    submitChainStep, submitCouncilVote, evaluateRoundResult, advanceToNextRound
  };
}
