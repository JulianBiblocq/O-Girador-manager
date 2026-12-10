/**
 * Calcul pur du nombre de questions jouables pour un morceau du Répertoire (< 45 lignes).
 * Permet d'activer le bouton « Quiz par morceau » uniquement à partir de 3 questions valides.
 */

import { generateQuizFromRepertoirePiece } from './quizGenerator.js';
import { resolveUserSequencerRole } from './trainingLauncher.js';

export const MIN_PIECE_QUIZ_QUESTIONS = 3;

export function countPlayablePieceQuizQuestions({
  piece,
  profileData = null,
  songs = [],
  educationalSheets = [],
  rhythms = [],
  rhythmsJsonData = {},
  mestreSignals = [],
  choreographies = [],
  dancadorSteps = [],
  t = null
}) {
  if (!piece) return 0;
  const activeToada = piece.activeToada || songs.find((s) => s.id === (piece.toadaDocId || piece.toadaId)) || null;
  const presetData =
    (piece.sequenceurId && rhythmsJsonData[piece.sequenceurId]) ||
    piece.parsedSequencerData ||
    piece.preset?.parsedData ||
    null;
  const userInstrument = resolveUserSequencerRole(profileData) || 'alfaia';
  const questions = generateQuizFromRepertoirePiece(
    { ...piece, activeToada },
    {
      presetData,
      allPresets: rhythms,
      toadaDoc: activeToada,
      allSongs: songs,
      allSheetsData: educationalSheets,
      catalogSignals: mestreSignals,
      allChoreographies: choreographies,
      stepsData: dancadorSteps,
      dancadorSteps,
      audioUrl: piece.activeAudioUrl || piece.audioUrl || null,
      userInstrument,
      t
    },
    { t }
  );
  return Array.isArray(questions) ? questions.length : 0;
}
