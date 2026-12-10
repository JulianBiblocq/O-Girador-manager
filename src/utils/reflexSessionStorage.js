/**
 * Sauvegarde Firestore des résultats d'une session Défi Réflexe Temps 1 et auto-promotion du confort (< 35 lignes).
 */

import { saveReflexProgress } from '../services/aisanceService';
import { syncComfortAfterPractice } from './aisanceAutoSync';

export async function persistReflexSessionScore({
  db,
  userId,
  groupId,
  piece,
  pupitre,
  score,
  totalCount,
  currentComfort = null,
  onComfortPromoted = null,
  onScoreSaved = null
}) {
  if (!userId || !piece?.id || totalCount <= 0) return;
  const scorePct = score / totalCount;
  await saveReflexProgress(userId, {
    pieceId: piece.id,
    pieceTitle: piece.titre || 'Morceau',
    pupitre,
    score,
    totalSignals: totalCount,
    perfectScore: score === totalCount,
    groupId
  });
  if (scorePct >= 0.75) {
    await syncComfortAfterPractice({
      db,
      userId,
      groupId,
      pieceId: piece.id,
      currentComfort,
      quizScorePct: scorePct,
      completedStagesCount: score,
      totalStagesCount: totalCount,
      onPromoted: onComfortPromoted
    });
  }
  if (onScoreSaved) onScoreSaved({ score, totalSignals: totalCount, pupitre });
}
