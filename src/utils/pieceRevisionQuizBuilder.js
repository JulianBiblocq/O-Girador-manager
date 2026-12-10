// Constructeur de parcours de révision ciblé sur un morceau du Répertoire (<= 130 lignes)
// Combine Toada, caractéristiques musicales, Danse/Postures Dançador, Culture et surcharges quizOverrides

import { detectAlfaiaSticks } from './sequencerParser.js';
import { hasActiveAlfaiaTrack, normalizePatternSteps, buildDistinctPatternDistractors } from './piecePatternQuizHelper.js';
import { buildPieceToadaLexiconQuestion } from './pieceToadaLexiconHelper.js';
import { cleanPromptTitle, sanitizeQuizText, sanitizeQuizQuestions, hasAnswerLeak } from './quizSanitizer.js';
import { distractorPool } from '../data/distractorPool.js';
import { buildPieceDanceAndPostureQuestions } from './danceQuizBuilder.js';
import { buildDeterministicQuizQuestionId, applyQuizOverrides } from './quizOverrideKeyHelper.js';
import { translateQuiz } from './quizI18nHelper.js';

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

export const buildPieceRevisionQuestions = (pieceDoc, contextData = {}, config = {}, helpers = {}) => {
  if (!pieceDoc) return [];
  const { generateQuizFromPieceSignals, generateQuizFromSheet, generateQuizFromSong } = helpers;
  const questions = [];
  const rawT = config.t || contextData.t || null;
  const tr = (key, fb, params) => translateQuiz(rawT, key, fb, params);

  const pieceId = pieceDoc.id || 'p';
  const pieceTitle = cleanPromptTitle(pieceDoc.titre || pieceDoc.title || 'ce morceau');
  const toadaId = pieceDoc.toadaDocId || pieceDoc.toadaId;
  const toadaDoc = contextData.toadaDoc || pieceDoc.activeToada || (contextData.allSongs || []).find((s) => s.id === toadaId);
  const matchedPreset = (contextData.allPresets || []).find((p) => p.id === pieceDoc.sequenceurId || p.presetId === pieceDoc.sequenceurId);
  const parsedSeqData = contextData.presetData || pieceDoc.preset?.parsedData || pieceDoc.parsedSequencerData || matchedPreset?.parsedData || null;

  // 1. Axe Matériel Alfaia : uniquement si une vraie piste Alfaia active existe dans les données décompressées
  if (parsedSeqData && hasActiveAlfaiaTrack(parsedSeqData)) {
    const sticksDetId = buildDeterministicQuizQuestionId({ sourceId: pieceId, category: 'repertoire', targetField: 'sticks' });
    const sticksResult = detectAlfaiaSticks(parsedSeqData, { pieceTitle, pieceId, id: sticksDetId, t: rawT });
    if (sticksResult?.question) {
      questions.push({ ...sticksResult.question, deterministicId: sticksDetId, sourceId: pieceId, category: 'repertoire', targetField: 'sticks' });
    }
  }

  // 2. Caractéristiques musicales : Signes du Mestre, Rythme/Baque, Nação & Tablature
  const rawSignals = pieceDoc.sinaisDoMestre?.length ? pieceDoc.sinaisDoMestre : (pieceDoc.activeSinaisDoMestre?.length ? pieceDoc.activeSinaisDoMestre : (parsedSeqData?.sinaisDoMestre || []));
  if (rawSignals.length > 0 && generateQuizFromPieceSignals) {
    const sigQs = generateQuizFromPieceSignals(pieceDoc, rawSignals, contextData.catalogSignals || contextData.mestreSignals || [], { t: rawT });
    if (Array.isArray(sigQs)) questions.push(...sigQs.slice(0, 2));
  }

  const baque = sanitizeQuizText(pieceDoc.rythme || pieceDoc.style || toadaDoc?.rythme || '');
  if (baque && !hasAnswerLeak(pieceTitle, baque)) {
    const wrongs = shuffle(['Baque Virado', 'Baque Luanda', 'Arrasto', 'Martelo', 'Parada', 'Samba Reggae', 'Ijexá', 'Coco'].filter((b) => b.toLowerCase() !== baque.toLowerCase())).slice(0, 3);
    const detId = buildDeterministicQuizQuestionId({ sourceId: pieceId, category: 'repertoire', targetField: 'rythme' });
    questions.push({
      id: detId, deterministicId: detId, sourceId: pieceId, category: 'repertoire', targetField: 'rythme', type: 'rythme_carac',
      instruction: tr('pedagogyQuiz.pieceRhythmInstruction', 'Caractéristiques Musicales'),
      questionText: tr('pedagogyQuiz.pieceRhythmQuestion', `Quel est le rythme principal associé à ${pieceTitle} ?`, { titre: pieceTitle }),
      choices: shuffle([{ text: baque, isCorrect: true }, ...wrongs.map((w) => ({ text: w, isCorrect: false }))]),
      correctAnswer: baque,
      feedback: tr('pedagogyQuiz.pieceRhythmFeedback', `Le rythme associé à ${pieceTitle} est ${baque}.`, { titre: pieceTitle, baque })
    });
  }

  const nacao = sanitizeQuizText(pieceDoc.nacao || toadaDoc?.nacao || '');
  if (nacao && !hasAnswerLeak(pieceTitle, nacao)) {
    const wrongs = shuffle((distractorPool.nacoesPlausibles || ['Estrela Brilhante', 'Porto Rico', 'Leão Coroado', 'Cambinda Estrela', 'Elefante', 'Encanto do Pina']).filter((n) => n.toLowerCase() !== nacao.toLowerCase())).slice(0, 3);
    const detId = buildDeterministicQuizQuestionId({ sourceId: pieceId, category: 'repertoire', targetField: 'nacao' });
    questions.push({
      id: detId, deterministicId: detId, sourceId: pieceId, category: 'repertoire', targetField: 'nacao', type: 'nacao_carac',
      instruction: tr('pedagogyQuiz.pieceNacaoInstruction', 'Origine & Nação'),
      questionText: tr('pedagogyQuiz.pieceNacaoQuestion', `À quelle Nação ou tradition se rattache ${pieceTitle} ?`, { titre: pieceTitle }),
      choices: shuffle([{ text: nacao, isCorrect: true }, ...wrongs.map((w) => ({ text: w, isCorrect: false }))]),
      correctAnswer: nacao,
      feedback: tr('pedagogyQuiz.pieceNacaoFeedback', `${pieceTitle} est rattaché à la tradition ${nacao}.`, { titre: pieceTitle, nacao })
    });
  }

  const userInst = (contextData.userInstrument || contextData.pupitre || 'alfaia').toLowerCase();
  const tracks = parsedSeqData?.tracks || pieceDoc.tracks || [];
  const targetTrack = Array.isArray(tracks) && tracks.length > 0 ? (tracks.find((trObj) => (trObj.name || trObj.instrument || '').toLowerCase().includes(userInst)) || tracks[0]) : null;
  const rawSteps = targetTrack?.activeSteps || targetTrack?.steps || targetTrack?.patterns?.[0]?.steps;
  if (rawSteps && (Array.isArray(rawSteps) || typeof rawSteps === 'string')) {
    const formatted = normalizePatternSteps(rawSteps);
    const patText = formatted.join(' ');
    const trName = sanitizeQuizText(targetTrack.name || targetTrack.instrument || 'ce pupitre');
    const wrongPats = buildDistinctPatternDistractors(formatted, userInst, contextData.allPresets || [], pieceDoc.sequenceurId);
    const detId = buildDeterministicQuizQuestionId({ sourceId: pieceId, category: 'repertoire', targetField: `tablature_${userInst}` });
    questions.push({
      id: detId, deterministicId: detId, sourceId: pieceId, category: 'repertoire', targetField: `tablature_${userInst}`,
      type: 'pattern_rythmique', instruction: tr('pedagogyQuiz.rhythmPatternInstruction', 'Tablature & Rythme'),
      questionText: tr('pedagogyQuiz.piecePatternQuestion', `Quel est le pattern rythmique joué par le pupitre ${trName} sur ${pieceTitle} ?`, { instrument: trName, titre: pieceTitle }),
      choices: shuffle([
        { text: patText, isCorrect: true, visualElement: { type: 'pattern', patternData: formatted } },
        ...wrongPats.map((wp) => ({ text: wp.join(' '), isCorrect: false, visualElement: { type: 'pattern', patternData: wp } }))
      ]),
      correctAnswer: patText,
      feedback: tr('pedagogyQuiz.piecePatternFeedback', `Le bon motif pour ${trName} est : ${patText}.`, { instrument: trName, pattern: patText })
    });
  }

  // 3. Axe Toada & Paroles (supporte notesLexique en Array ou en string)
  if (toadaDoc) {
    const lexQ = buildPieceToadaLexiconQuestion(toadaDoc, pieceId, pieceTitle, rawT);
    if (lexQ) questions.push(lexQ);
    if (generateQuizFromSong) {
      const songQs = generateQuizFromSong(toadaDoc, contextData.allSongs || [], contextData.allSheetsData || [], { t: rawT });
      if (Array.isArray(songQs)) questions.push(...songQs.slice(0, 2));
    }
  }

  // 4. Axe Danse Dançador & Postures d'Orixás + Fiches Culture
  questions.push(...buildPieceDanceAndPostureQuestions(pieceDoc, contextData, { t: rawT }));
  const cIds = Array.from(new Set([...(Array.isArray(pieceDoc.cultureDocIds) ? pieceDoc.cultureDocIds : []), ...(pieceDoc.cultureDocId ? [pieceDoc.cultureDocId] : [])]));
  const cDocs = [...(contextData.cultureDoc ? [contextData.cultureDoc] : []), ...(Array.isArray(pieceDoc.activeCultureDocs) ? pieceDoc.activeCultureDocs : []), ...(pieceDoc.activeCultureDoc ? [pieceDoc.activeCultureDoc] : []), ...(contextData.allSheetsData || []).filter((s) => cIds.includes(s.id))];
  const seenDocIds = new Set();
  cDocs.forEach((cDoc) => {
    if (!cDoc || (cDoc.id && seenDocIds.has(cDoc.id)) || !generateQuizFromSheet) return;
    if (cDoc.id) seenDocIds.add(cDoc.id);
    const cQuiz = generateQuizFromSheet(cDoc, contextData.allSheetsData || [], contextData.allSongs || [], { t: rawT });
    if (Array.isArray(cQuiz) && cQuiz.length > 0) {
      const prio = cQuiz.filter((q) => ['devinette_visuelle', 'symbole_orixa', 'culture', 'anecdote', 'histoire_orixa'].includes(q.type));
      questions.push(...(prio.length > 0 ? prio.slice(0, 2) : cQuiz.slice(0, 1)));
    }
  });
  return sanitizeQuizQuestions(applyQuizOverrides(questions, { ...(toadaDoc?.quizOverrides || {}), ...(pieceDoc.quizOverrides || {}), ...(config.quizOverrides || {}) }, { sourceId: pieceId, category: 'repertoire' }));
};
