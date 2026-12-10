/**
 * Persistance Firestore des résultats d'auto-évaluation (historique, confort et répétition espacée) (< 110 lignes).
 * Extrait d'AutoEvalQuizContainer pour alléger le composant en Mode Cliquet.
 */

import { doc, getDoc, setDoc, arrayUnion } from 'firebase/firestore';
import { calculateNextReview } from './spacedRepetitionEngine.js';

const LEVEL_VALUES = { decouverte: 1, pratique: 2, alaise: 3, referent: 4 };

/**
 * Enregistre l'historique du quiz, promeut les niveaux d'aisance Toada sans rétrogradation
 * et met à jour la file de répétition espacée.
 */
export async function persistAutoEvalQuizResults({
  db,
  profileData,
  selectedTheme,
  selectedDifficulty,
  targetedToadaId = null,
  pieceId = null,
  finalScore,
  totalQuestions,
  allResults = [],
  isPreviewMode = false
}) {
  if (isPreviewMode || !db || !profileData?.uid) return;

  const docRef = doc(db, 'users', profileData.uid);
  const nowIso = new Date().toISOString();
  const baseEntry = {
    date: nowIso,
    theme: selectedTheme,
    difficulty: selectedDifficulty,
    score: finalScore,
    total: totalQuestions,
    toadaId: targetedToadaId || null
  };
  if (pieceId) baseEntry.pieceId = pieceId;
  const historyUpdates = [baseEntry];

  // Agrégation par toada pour les analyses et sous-sessions
  const toadaStats = {};
  for (const res of allResults) {
    const tId = res?.q?.toadaId;
    if (tId && tId !== targetedToadaId) {
      if (!toadaStats[tId]) toadaStats[tId] = { score: 0, total: 0 };
      toadaStats[tId].total += 1;
      if (res.isCorrect) toadaStats[tId].score += 1;
    }
  }

  Object.keys(toadaStats).forEach((tId) => {
    historyUpdates.push({
      date: nowIso,
      theme: selectedTheme,
      difficulty: selectedDifficulty,
      score: toadaStats[tId].score,
      total: toadaStats[tId].total,
      toadaId: tId,
      isSubSession: true
    });
  });

  await setDoc(docRef, { quizHistory: arrayUnion(...historyUpdates) }, { merge: true });

  if (!profileData.groupId) return;

  // Synchronisation ascendante des niveaux d'aisance (sans rétrogradation)
  const parcoursRef = doc(db, 'users', profileData.uid, 'parcours', profileData.groupId);
  const parcoursSnap = await getDoc(parcoursRef);
  const oldEvals = parcoursSnap.exists() ? (parcoursSnap.data().evaluations || {}) : {};
  const newEvals = { ...oldEvals };
  let evalChanged = false;

  const promoteIfBetter = (itemId, pct) => {
    let nextLevel = 'decouverte';
    if (pct === 1) nextLevel = 'referent';
    else if (pct >= 0.8) nextLevel = 'alaise';
    else if (pct >= 0.5) nextLevel = 'pratique';

    if ((LEVEL_VALUES[nextLevel] || 0) > (LEVEL_VALUES[oldEvals[itemId]] || 0)) {
      newEvals[itemId] = nextLevel;
      evalChanged = true;
    }
  };

  if (targetedToadaId) {
    promoteIfBetter(targetedToadaId, totalQuestions > 0 ? finalScore / totalQuestions : 0);
  }
  Object.keys(toadaStats).forEach((tId) => {
    const stat = toadaStats[tId];
    if (stat && stat.total > 0) promoteIfBetter(tId, stat.score / stat.total);
  });
  if (evalChanged) {
    await setDoc(parcoursRef, { evaluations: newEvals }, { merge: true });
  }

  // Mise à jour de la répétition espacée par question
  const srRef = doc(db, 'users', profileData.uid, 'spaced_repetition', profileData.groupId);
  const srSnap = await getDoc(srRef);
  const srUpdates = srSnap.exists() ? { ...srSnap.data() } : {};
  let srChanged = false;

  for (const res of allResults) {
    const qId = res?.q?.id;
    if (!qId) continue;
    const prevConsecutive = srUpdates[qId]?.consecutiveCorrect || 0;
    srUpdates[qId] = calculateNextReview(res.isCorrect, prevConsecutive);
    srChanged = true;
  }

  if (srChanged) {
    await setDoc(srRef, srUpdates);
  }
}
