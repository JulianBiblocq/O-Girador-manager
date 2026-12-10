/**
 * Helper pur de génération des questions d'aperçu pour l'Inspecteur Mestre (< 65 lignes utiles).
 * Appelle strictement les mêmes moteurs QCM que l'espace membre Défis.
 */
import { doc } from 'firebase/firestore';
import {
  generateQuizFromRepertoirePiece,
  generateQuizFromSong,
  generateQuizFromSheet
} from './quizGenerator';

export function resolveInspectorDocRef(db, groupId, sourceType, itemId) {
  return sourceType === 'repertoire'
    ? doc(db, 'associations', groupId, 'repertoire', itemId)
    : doc(db, 'documents', itemId);
}

export function buildInspectorPreviewQuestions({
  sourceType,
  selectedItem,
  quizConfig = {},
  sequencerRhythms = [],
  songs = [],
  cultureFiches = [],
  mestreSignals = [],
  dancadorChoreos = [],
  dancadorSteps = [],
  quizDistractors = {},
  qcmGlobalConfig = {},
  previewT
}) {
  if (!selectedItem) return [];
  const difficulty = quizConfig?.difficulty || 'medium';

  if (sourceType === 'repertoire') {
    const toadaDoc = selectedItem.activeToada
      || songs.find((s) => s.id === (selectedItem.toadaDocId || selectedItem.toadaId))
      || null;
    return generateQuizFromRepertoirePiece(
      selectedItem,
      {
        presetData: selectedItem.parsedSequencerData || selectedItem.preset?.parsedData || null,
        allPresets: sequencerRhythms,
        toadaDoc,
        allSongs: songs,
        allSheetsData: cultureFiches,
        catalogSignals: mestreSignals,
        allChoreographies: dancadorChoreos,
        stepsData: dancadorSteps,
        dancadorSteps,
        customDistractors: quizDistractors,
        qcmGlobalConfig,
        t: previewT
      },
      { difficulty, customDistractors: quizDistractors, qcmGlobalConfig, t: previewT }
    );
  }

  if (sourceType === 'song') {
    return generateQuizFromSong(selectedItem, songs, cultureFiches, {
      askRythme: qcmGlobalConfig.askRythme !== false,
      askNacao: qcmGlobalConfig.askNacao !== false,
      askLexique: qcmGlobalConfig.askLexique !== false,
      difficulty,
      customDistractors: quizDistractors,
      t: previewT
    });
  }

  return generateQuizFromSheet(selectedItem, cultureFiches, songs, {
    difficulty,
    customDistractors: quizDistractors,
    t: previewT
  });
}
