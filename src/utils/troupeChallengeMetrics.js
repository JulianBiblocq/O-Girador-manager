/**
 * Calcul des indicateurs synthétiques de la troupe pour les 4 familles de défis (< 115 lignes).
 * - Blind-test Audio : filtre strict blind_test + moyenne réelle en pourcentage.
 * - Défi Réflexe Temps 1 : /users/{uid}/aisance/reflexes.
 * - Conducteur des Signaux : /users/{uid}/aisance/conducteurs + piecesProgress.timelineValidated.
 * - Défis en direct (Roda Quiz / Cadavre Exquis) : parcours.gameStats.
 * Retourne pct: null dès qu'aucune session réelle n'est enregistrée (zéro faux pourcentage).
 */
export function computeTroupeChallengeMetrics(
  usersData = [],
  userReflexesMap = {},
  userConducteursMap = {},
  piecesProgressMap = {},
  gameStatsMap = {}
) {
  // 1. Précision Rythmique / Temps 1 (/users/{uid}/aisance/reflexes)
  let reflexScoresSum = 0;
  let reflexCount = 0;

  Object.values(userReflexesMap || {}).forEach((userRecords) => {
    if (!userRecords || typeof userRecords !== 'object') return;
    Object.values(userRecords).forEach((rec) => {
      if (!rec || typeof rec !== 'object') return;
      if (typeof rec.score === 'number' && typeof rec.totalSignals === 'number' && rec.totalSignals > 0) {
        reflexScoresSum += Math.round((rec.score / rec.totalSignals) * 100);
        reflexCount++;
      } else if (typeof rec.score === 'number' && rec.totalSignals === undefined) {
        reflexScoresSum += rec.score;
        reflexCount++;
      }
    });
  });

  const reflexPct = reflexCount > 0 ? Math.round(reflexScoresSum / reflexCount) : null;

  // 2. Taux de réussite Blind-test Audio (filtre strict, zéro pollution par toadaId)
  let blindTestSum = 0;
  let blindTestCount = 0;

  (usersData || []).forEach((u) => {
    (u.quizHistory || []).forEach((q) => {
      if (q && (q.theme === 'blind_test' || q.type === 'BLIND_TEST')) {
        const pct = typeof q.total === 'number' && q.total > 0
          ? (Number(q.score || 0) / q.total) * 100
          : (q.success ? 100 : 0);
        blindTestSum += pct;
        blindTestCount++;
      }
    });
  });

  const blindTestPct = blindTestCount > 0 ? Math.round(blindTestSum / blindTestCount) : null;

  // 3. Conducteur des Signaux (/users/{uid}/aisance/conducteurs + piecesProgress.timelineValidated)
  let signalsSum = 0;
  let signalsCount = 0;
  const seenConductorKeys = new Set();

  Object.entries(userConducteursMap || {}).forEach(([uid, userRecords]) => {
    if (!userRecords || typeof userRecords !== 'object') return;
    Object.entries(userRecords).forEach(([key, rec]) => {
      if (!rec || typeof rec !== 'object') return;
      if (rec.pieceId || rec.perfectScore !== undefined) {
        const pieceKey = rec.pieceId || key.replace(/_conductor$/, '');
        seenConductorKeys.add(`${uid}::${pieceKey}`);
        signalsSum += rec.perfectScore ? 100 : 0;
        signalsCount++;
      }
    });
  });

  Object.entries(piecesProgressMap || {}).forEach(([uid, userProg]) => {
    if (!userProg || typeof userProg !== 'object') return;
    Object.entries(userProg).forEach(([pieceId, entry]) => {
      if (entry && entry.timelineValidated === true && !seenConductorKeys.has(`${uid}::${pieceId}`)) {
        seenConductorKeys.add(`${uid}::${pieceId}`);
        signalsSum += 100;
        signalsCount++;
      }
    });
  });

  const signalsPct = signalsCount > 0 ? Math.round(signalsSum / signalsCount) : null;

  // 4. Défis en direct (Roda Quiz & Cadavre Exquis via parcours.gameStats)
  let livePlayed = 0;
  let liveWins = 0;
  let livePodiums = 0;

  Object.values(gameStatsMap || {}).forEach((gs) => {
    if (!gs || typeof gs !== 'object') return;
    livePlayed += Number(gs.played) || 0;
    liveWins += Number(gs.wins) || 0;
    livePodiums += Number(gs.podiums) || 0;
  });

  const livePct = livePlayed > 0 ? Math.round((livePodiums / livePlayed) * 100) : null;

  return {
    blindTest: { pct: blindTestPct, count: blindTestCount },
    reflex: { pct: reflexPct, count: reflexCount },
    signals: { pct: signalsPct, count: signalsCount },
    liveGames: { pct: livePct, count: livePlayed, played: livePlayed, wins: liveWins, podiums: livePodiums }
  };
}
