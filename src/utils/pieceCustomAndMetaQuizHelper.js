/**
 * Helpers purs pour les questions Rythme/Nação et questions personnalisées du Mestre sur une fiche Répertoire (< 80 lignes).
 */
import { sanitizeQuizText, hasAnswerLeak } from './quizSanitizer.js';
import { distractorPool } from '../data/distractorPool.js';
import { buildDeterministicQuizQuestionId } from './quizOverrideKeyHelper.js';

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

export function buildPieceBaqueAndNacaoQuestions({ pieceDoc, toadaDoc, pieceId, pieceTitle, customDistractors = {}, askRythme = true, askNacao = true, tr }) {
  const list = [];
  const baque = sanitizeQuizText(pieceDoc.rythme || pieceDoc.style || toadaDoc?.rythme || '');
  if (askRythme && baque && !hasAnswerLeak(pieceTitle, baque)) {
    const pool = Array.isArray(customDistractors.baquesPlausibles) && customDistractors.baquesPlausibles.length > 0
      ? customDistractors.baquesPlausibles
      : ['Baque Virado', 'Baque Luanda', 'Arrasto', 'Martelo', 'Parada', 'Samba Reggae', 'Ijexá', 'Coco'];
    const wrongs = shuffle(pool.filter((b) => b.toLowerCase() !== baque.toLowerCase())).slice(0, 3);
    const detId = buildDeterministicQuizQuestionId({ sourceId: pieceId, category: 'repertoire', targetField: 'rythme' });
    list.push({
      id: detId, deterministicId: detId, sourceId: pieceId, category: 'repertoire', targetField: 'rythme', type: 'rythme_carac',
      instruction: tr('pedagogyQuiz.pieceRhythmInstruction', 'Caractéristiques Musicales'),
      questionText: tr('pedagogyQuiz.pieceRhythmQuestion', `Quel est le rythme principal associé à ${pieceTitle} ?`, { titre: pieceTitle }),
      choices: shuffle([{ text: baque, isCorrect: true }, ...wrongs.map((w) => ({ text: w, isCorrect: false }))]),
      correctAnswer: baque,
      feedback: tr('pedagogyQuiz.pieceRhythmFeedback', `Le rythme associé à ${pieceTitle} est ${baque}.`, { titre: pieceTitle, baque })
    });
  }

  const nacao = sanitizeQuizText(pieceDoc.nacao || toadaDoc?.nacao || '');
  if (askNacao && nacao && !hasAnswerLeak(pieceTitle, nacao)) {
    const pool = Array.isArray(customDistractors.nacoesPlausibles) && customDistractors.nacoesPlausibles.length > 0
      ? customDistractors.nacoesPlausibles
      : (distractorPool.nacoesPlausibles || ['Estrela Brilhante', 'Porto Rico', 'Leão Coroado', 'Cambinda Estrela', 'Elefante', 'Encanto do Pina']);
    const wrongs = shuffle(pool.filter((n) => n.toLowerCase() !== nacao.toLowerCase())).slice(0, 3);
    const detId = buildDeterministicQuizQuestionId({ sourceId: pieceId, category: 'repertoire', targetField: 'nacao' });
    list.push({
      id: detId, deterministicId: detId, sourceId: pieceId, category: 'repertoire', targetField: 'nacao', type: 'nacao_carac',
      instruction: tr('pedagogyQuiz.pieceNacaoInstruction', 'Origine & Nação'),
      questionText: tr('pedagogyQuiz.pieceNacaoQuestion', `À quelle Nação ou tradition se rattache ${pieceTitle} ?`, { titre: pieceTitle }),
      choices: shuffle([{ text: nacao, isCorrect: true }, ...wrongs.map((w) => ({ text: w, isCorrect: false }))]),
      correctAnswer: nacao,
      feedback: tr('pedagogyQuiz.pieceNacaoFeedback', `${pieceTitle} est rattaché à la tradition ${nacao}.`, { titre: pieceTitle, nacao })
    });
  }
  return list;
}

export function buildPieceCustomQuestions(pieceDoc, pieceId) {
  if (!Array.isArray(pieceDoc?.customQuestions)) return [];
  const out = [];
  pieceDoc.customQuestions.forEach((cq, idx) => {
    if (!cq || !cq.texte || !cq.bonneReponse) return;
    if (cq.targetField && cq.targetField !== 'custom') return;
    const qId = cq.id || cq.deterministicId || buildDeterministicQuizQuestionId({
      sourceId: pieceId, category: 'repertoire', targetField: `custom_${idx}`
    });
    const wrongs = (cq.mauvaisesReponses || []).filter(Boolean);
    out.push({
      id: qId, deterministicId: qId, sourceId: pieceId, category: 'repertoire', targetField: 'custom',
      type: 'custom_mestre', isCustom: true, questionText: cq.texte, audioUrl: cq.audioUrl || null,
      choices: shuffle([{ text: cq.bonneReponse, isCorrect: true }, ...wrongs.map((w) => ({ text: w, isCorrect: false }))]),
      correctAnswer: cq.bonneReponse, feedback: cq.feedback || cq.bonneReponse
    });
  });
  return out;
}
