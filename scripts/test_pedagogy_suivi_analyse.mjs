/**
 * Tests unitaires ciblés — Pôle Pédagogie « Suivi & Analyse » & Passerelle Agenda.
 * Vérifie computeTroupeChallengeMetrics, computeTopHotPoints (via Répertoire) et rehearsalSetlistBridge.
 */

import assert from 'node:assert/strict';
import { computeTroupeChallengeMetrics } from '../src/utils/troupeChallengeMetrics.js';
import {
  resolveEventDateIso,
  buildNormalizedSetlistItem,
  extractScheduledKeysFromSetlist,
  isPieceScheduledInKeys
} from '../src/utils/rehearsalSetlistBridge.js';

// 1. computeTroupeChallengeMetrics : zéro faux pourcentage si aucune session
{
  const empty = computeTroupeChallengeMetrics([], {}, {}, {}, {});
  assert.equal(empty.blindTest.pct, null, 'blindTest.pct doit être null sans données');
  assert.equal(empty.blindTest.count, 0);
  assert.equal(empty.reflex.pct, null, 'reflex.pct doit être null sans données');
  assert.equal(empty.reflex.count, 0);
  assert.equal(empty.signals.pct, null, 'signals.pct doit être null sans données');
  assert.equal(empty.signals.count, 0);
  assert.equal(empty.liveGames.pct, null, 'liveGames.pct doit être null sans données');
  assert.equal(empty.liveGames.played, 0);
}

// 2. computeTroupeChallengeMetrics : calcul % exact Blind-test (sans pollution toadaId), Réflexe, Conducteur & Roda Quiz
{
  const usersData = [
    {
      id: 'u1',
      quizHistory: [
        { theme: 'toadas', toadaId: 'song_1', score: 9, total: 10 }, // Ne doit PAS polluer blindTest
        { theme: 'blind_test', score: 4, total: 5 }, // 80 %
        { theme: 'blind_test', score: 3, total: 5 }  // 60 %
      ]
    },
    {
      id: 'u2',
      quizHistory: [
        { theme: 'piece_revision', pieceId: 'p1', toadaId: 'song_1', score: 8, total: 10 } // Ne doit PAS polluer blindTest
      ]
    }
  ];
  const reflexesMap = {
    u1: { p1_alfaia: { pieceId: 'p1', score: 3, totalSignals: 4 }, lastUpdated: 12345 } // 75 %
  };
  const conducteursMap = {
    u1: { p1_conductor: { pieceId: 'p1', perfectScore: true }, lastUpdated: 12345 }, // 100 %
    u2: { p2_conductor: { pieceId: 'p2', perfectScore: false } } // 0 %
  };
  const piecesProgressMap = {
    u1: {
      p1: { timelineValidated: true }, // Déjà compté via conducteursMap (pas de double comptage)
      p3: { timelineValidated: true }  // +100 %
    }
  };
  const gameStatsMap = {
    u1: { played: 4, wins: 2, podiums: 3 },
    u2: { played: 6, wins: 1, podiums: 2 }
  };

  const res = computeTroupeChallengeMetrics(usersData, reflexesMap, conducteursMap, piecesProgressMap, gameStatsMap);
  assert.equal(res.blindTest.count, 2);
  assert.equal(res.blindTest.pct, 70, 'Moyenne réelle de 80% et 60% = 70%');
  assert.equal(res.reflex.count, 1);
  assert.equal(res.reflex.pct, 75);
  assert.equal(res.signals.count, 3, '3 validations uniques sans double comptage sur u1::p1');
  assert.equal(res.signals.pct, 67, 'Moyenne de [100, 0, 100] = 67%');
  assert.equal(res.liveGames.played, 10);
  assert.equal(res.liveGames.wins, 3);
  assert.equal(res.liveGames.podiums, 5);
  assert.equal(res.liveGames.pct, 50);
}

// 3. Passerelle Agenda (rehearsalSetlistBridge) ⇄ Pilule ⭐ Prochaine répétition
{
  assert.equal(resolveEventDateIso({ dateDebut: '2026-12-20T19:00:00Z' }), '2026-12-20');
  assert.equal(resolveEventDateIso({ startDate: '2026-12-21' }), '2026-12-21');
  assert.equal(resolveEventDateIso({ date: '2026-12-22' }), '2026-12-22');

  const noteItem = buildNormalizedSetlistItem({
    pieceId: 'piece_abc',
    itemId: 'piece_abc',
    rawTitle: 'Nagô Real',
    titre: '🛠️ À travailler [Percussion] : Nagô Real (2 demandes)',
    contenu: 'Travailler la virada',
    itemType: 'percussion'
  });
  assert.equal(noteItem.pieceId, 'piece_abc');
  assert.equal(noteItem.repertoireId, 'piece_abc');
  assert.equal(noteItem.titre, 'Nagô Real', 'Le titre injecté dans setlist doit être le titre nu');

  const songItem = buildNormalizedSetlistItem({
    pieceId: null,
    itemId: 'toada_xyz',
    rawTitle: 'Chegou Estrela',
    itemType: 'song'
  });

  const keys = extractScheduledKeysFromSetlist([noteItem, songItem]);
  assert.equal(isPieceScheduledInKeys({ id: 'piece_abc', titre: 'Autre libellé' }, keys), true);
  assert.equal(isPieceScheduledInKeys({ id: 'piece_other', toadaDocId: 'toada_xyz', titre: 'Pièce liée Toada' }, keys), true);
  assert.equal(isPieceScheduledInKeys({ id: 'piece_unscheduled', titre: 'Non programmé' }, keys), false);
}

console.log('✅ Tous les tests unitaires Suivi & Analyse / Passerelle Agenda ont réussi.');
