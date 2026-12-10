/**
 * Construction de la question de lexique Toada (supporte notesLexique en Array ou string) (< 40 lignes).
 */

import { cleanPromptTitle, cleanChoiceText, sanitizeQuizText, hasAnswerLeak, filterDistractorsByLength } from './quizSanitizer.js';
import { distractorPool } from '../data/distractorPool.js';
import { buildDeterministicQuizQuestionId } from './quizOverrideKeyHelper.js';
import { parseLexiqueString } from './quiz/quizSheetGenerator.js';
import { translateQuiz } from './quizI18nHelper.js';

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

export function buildPieceToadaLexiconQuestion(toadaDoc, pieceId, pieceTitle, rawT = null) {
  if (!toadaDoc) return null;
  const tr = (key, fb, params) => translateQuiz(rawT, key, fb, params);
  const lexList = typeof toadaDoc.notesLexique === 'string'
    ? parseLexiqueString(toadaDoc.notesLexique)
    : (Array.isArray(toadaDoc.notesLexique) ? toadaDoc.notesLexique : (Array.isArray(toadaDoc.lexique) ? toadaDoc.lexique : []));
  const firstLex = lexList[0];
  if (!firstLex) return null;

  const cleanMot = cleanPromptTitle(firstLex.mot || firstLex.pt);
  const cleanExpl = sanitizeQuizText(cleanChoiceText(firstLex.explication || firstLex.fr));
  if (!cleanMot || !cleanExpl || hasAnswerLeak(cleanMot, cleanExpl)) return null;

  const pool = [
    ...lexList.slice(1).map((l) => sanitizeQuizText(l.explication || l.fr)),
    ...(distractorPool.fallbackFailsTraductions || []).map((f) => sanitizeQuizText(f))
  ];
  let wrongs = filterDistractorsByLength(cleanExpl, pool);
  if (wrongs.length < 3) {
    wrongs = [...wrongs, ...pool.filter((p) => p && p.toLowerCase() !== cleanExpl.toLowerCase() && !wrongs.includes(p))].slice(0, 3);
  }
  const detId = buildDeterministicQuizQuestionId({ sourceId: toadaDoc.id || pieceId, category: 'toada', targetField: 'lexique' });
  const toadaTitle = cleanPromptTitle(toadaDoc.titre || pieceTitle);

  return {
    id: detId,
    deterministicId: detId,
    sourceId: toadaDoc.id || pieceId,
    category: 'toada',
    targetField: 'lexique',
    type: 'song_lexique',
    instruction: tr('pedagogyQuiz.songLexiconInstruction', 'Sens des Paroles & Toada'),
    questionText: tr('pedagogyQuiz.pieceToadaLexiconQuestion', `Dans la Toada ${toadaTitle}, que signifie ${cleanMot} ?`, { titre: toadaTitle, mot: cleanMot }),
    choices: shuffle([{ text: cleanExpl, isCorrect: true }, ...wrongs.slice(0, 3).map((w) => ({ text: w, isCorrect: false }))]),
    correctAnswer: cleanExpl,
    feedback: tr('pedagogyQuiz.pieceToadaLexiconFeedback', `Le terme ${cleanMot} signifie : ${cleanExpl}.`, { mot: cleanMot, explication: cleanExpl })
  };
}
