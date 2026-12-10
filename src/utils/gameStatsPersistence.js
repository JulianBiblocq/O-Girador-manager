import { doc, setDoc, increment } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Construit la clé d'idempotence sessionStorage pour une partie terminée.
 * Une nouvelle manche (« Revanche ») régénère `startedAt` et produit donc une nouvelle clé.
 *
 * @param {Object|null} roomData Document Firestore de la salle
 * @returns {string}
 */
export function buildGameStatsSessionKey(roomData) {
  return `ogirador_gamestats_${roomData?.id || ''}_${roomData?.startedAt || ''}`;
}

/**
 * Enregistre de façon idempotente les statistiques de fin de partie dans
 * `users/{uid}/parcours/{groupId}.gameStats` sous forme d'objet imbriqué valide.
 *
 * @param {Object} params Paramètres de la partie terminée
 * @returns {Promise<boolean>} `true` si l'écriture a été effectuée, `false` si ignorée (doublon)
 */
export async function persistMatchGameStats({
  currentUserId,
  groupId,
  roomData,
  isCoop,
  coopRatio,
  rankedPlayers = []
}) {
  if (!currentUserId || !groupId || !roomData?.id) return false;
  if (!isCoop && rankedPlayers.length === 0) return false;

  const statsSessionKey = buildGameStatsSessionKey(roomData);
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(statsSessionKey)) {
      return false;
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(statsSessionKey, '1');
    }
  } catch {
    // Ignorer si sessionStorage est indisponible en navigation privée
  }

  const parcoursRef = doc(db, 'users', currentUserId, 'parcours', groupId);
  const nowIso = new Date().toISOString();

  try {
    if (isCoop) {
      const isCoopWin = coopRatio >= 0.7;
      await setDoc(parcoursRef, {
        gameStats: {
          played: increment(1),
          coopWins: isCoopWin ? increment(1) : increment(0),
          lastPlayedAt: nowIso
        }
      }, { merge: true });
      return true;
    }

    const myRankIndex = rankedPlayers.findIndex((p) => p.uid === currentUserId);
    const maxScore = rankedPlayers[0]?.score || 0;
    const myScore = rankedPlayers.find((p) => p.uid === currentUserId)?.score || 0;
    const isWinner = myScore > 0 && myScore === maxScore;
    const isOnPodium = myRankIndex >= 0 && myRankIndex < 3;

    await setDoc(parcoursRef, {
      gameStats: {
        played: increment(1),
        wins: isWinner ? increment(1) : increment(0),
        podiums: isOnPodium ? increment(1) : increment(0),
        lastPlayedAt: nowIso
      }
    }, { merge: true });
    return true;
  } catch (err) {
    console.warn('[Podium] Erreur stats :', err);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(statsSessionKey);
      }
    } catch {
      // Ignorer si sessionStorage est indisponible
    }
    return false;
  }
}
