// Constructeur de parcours de révision ciblé sur un morceau du Répertoire (<= 130 lignes)
// Combine Toada, caractéristiques musicales, Danse/Postures Dançador, Culture, customQuestions et quizOverrides

import { detectAlfaiaSticks } from './sequencerParser.js';
import { hasActiveAlfaiaTrack, normalizePatternSteps, buildDistinctPatternDistractors } from './piecePatternQuizHelper.js';
import { buildPieceToadaLexiconQuestion } from './pieceToadaLexiconHelper.js';
import { cleanPromptTitle, sanitizeQuizText, sanitizeQuizQuestions } from './quizSanitizer.js';
import { buildPieceDanceAndPostureQuestions } from './danceQuizBuilder.js';
import { buildDeterministicQuizQuestionId, applyQuizOverrides } from './quizOverrideKeyHelper.js';
import { translateQuiz } from './quizI18nHelper.js';
import { buildPieceBaqueAndNacaoQuestions, buildPieceCustomQuestions } from './pieceCustomAndMetaQuizHelper.js';

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

export const buildPieceRevisionQuestions = (pieceDoc, contextData = {}, config = {}, helpers = {}) => {
  if (!pieceDoc) return [];
  const { generateQuizFromPieceSignals, generateQuizFromSheet, generateQuizFromSong } = helpers;
  const questions = [];
  const rawT = config.t || contextData.t || null;
  const customDistractors = config.customDistractors || contextData.customDistractors || {};
  const qcmFlags = config.qcmGlobalConfig || contextData.qcmGlobalConfig || {};
  const askRythme = qcmFlags.askRythme !== false;
  const askNacao = qcmFlags.askNacao !== false;
  const askLexique = qcmFlags.askLexique !== false;
  const difficulty = config.difficulty || 'medium';
  const maxQuestionCount = Number(config.questionCount) > 0 ? Number(config.questionCount) : null;
  const tr = (key, fb, params) => translateQuiz(rawT, key, fb, params);

  const pieceId = pieceDoc.id || 'p';
  const pieceTitle = cleanPromptTitle(pieceDoc.titre || pieceDoc.title || 'ce morceau');
  const toadaId = pieceDoc.toadaDocId || pieceDoc.toadaId;
  const toadaDoc = contextData.toadaDoc || pieceDoc.activeToada || (contextData.allSongs || []).find((s) => s.id === toadaId);
  const matchedPreset = (contextData.allPresets || []).find((p) => p.id === pieceDoc.sequenceurId || p.presetId === pieceDoc.sequenceurId);
  const parsedSeqData = contextData.presetData || pieceDoc.preset?.parsedData || pieceDoc.parsedSequencerData || matchedPreset?.parsedData || null;

  // 1. Axe Matériel Alfaia
  if (parsedSeqData && hasActiveAlfaiaTrack(parsedSeqData)) {
    const sticksDetId = buildDeterministicQuizQuestionId({ sourceId: pieceId, category: 'repertoire', targetField: 'sticks' });
    const sticksResult = detectAlfaiaSticks(parsedSeqData, { pieceTitle, pieceId, id: sticksDetId, t: rawT });
    if (sticksResult?.question) {
      questions.push({ ...sticksResult.question, deterministicId: sticksDetId, sourceId: pieceId, category: 'repertoire', targetField: 'sticks' });
    }
  }

  // 2. Signes du Mestre, Rythme/Baque, Nação & Tablature
  const rawSignals = pieceDoc.sinaisDoMestre?.length ? pieceDoc.sinaisDoMestre : (pieceDoc.activeSinaisDoMestre?.length ? pieceDoc.activeSinaisDoMestre : (parsedSeqData?.sinaisDoMestre || []));
  if (rawSignals.length > 0 && generateQuizFromPieceSignals) {
    const sigQs = generateQuizFromPieceSignals(pieceDoc, rawSignals, contextData.catalogSignals || contextData.mestreSignals || [], { t: rawT });
    if (Array.isArray(sigQs)) questions.push(...sigQs.slice(0, 2));
  }

  questions.push(...buildPieceBaqueAndNacaoQuestions({ pieceDoc, toadaDoc, pieceId, pieceTitle, customDistractors, askRythme, askNacao, tr }));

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

  // 3. Axe Toada & Paroles
  if (toadaDoc) {
    if (askLexique) {
      const lexQ = buildPieceToadaLexiconQuestion(toadaDoc, pieceId, pieceTitle, rawT);
      if (lexQ) questions.push(lexQ);
    }
    if (generateQuizFromSong) {
      const songQs = generateQuizFromSong(toadaDoc, contextData.allSongs || [], contextData.allSheetsData || [], {
        askRythme, askNacao, askLexique, difficulty, customDistractors, t: rawT
      });
      if (Array.isArray(songQs)) questions.push(...songQs.slice(0, 2));
    }
  }

  // 4. Danse Dançador, Fiches Culture & Questions personnalisées du Mestre
  questions.push(...buildPieceDanceAndPostureQuestions(pieceDoc, contextData, { t: rawT }));
  const cIds = Array.from(new Set([...(Array.isArray(pieceDoc.cultureDocIds) ? pieceDoc.cultureDocIds : []), ...(pieceDoc.cultureDocId ? [pieceDoc.cultureDocId] : [])]));
  const cDocs = [...(contextData.cultureDoc ? [contextData.cultureDoc] : []), ...(Array.isArray(pieceDoc.activeCultureDocs) ? pieceDoc.activeCultureDocs : []), ...(pieceDoc.activeCultureDoc ? [pieceDoc.activeCultureDoc] : []), ...(contextData.allSheetsData || []).filter((s) => cIds.includes(s.id))];
  const seenDocIds = new Set();
  cDocs.forEach((cDoc) => {
    if (!cDoc || (cDoc.id && seenDocIds.has(cDoc.id)) || !generateQuizFromSheet) return;
    if (cDoc.id) seenDocIds.add(cDoc.id);
    const cQuiz = generateQuizFromSheet(cDoc, contextData.allSheetsData || [], contextData.allSongs || [], { difficulty, customDistractors, t: rawT });
    if (Array.isArray(cQuiz) && cQuiz.length > 0) {
      const prio = cQuiz.filter((q) => ['devinette_visuelle', 'symbole_orixa', 'culture', 'anecdote', 'histoire_orixa'].includes(q.type));
      questions.push(...(prio.length > 0 ? prio.slice(0, 2) : cQuiz.slice(0, 1)));
    }
  });
  questions.push(...buildPieceCustomQuestions(pieceDoc, pieceId));

  const resolvedQs = sanitizeQuizQuestions(applyQuizOverrides(questions, { ...(toadaDoc?.quizOverrides || {}), ...(pieceDoc.quizOverrides || {}), ...(config.quizOverrides || {}) }, { sourceId: pieceId, category: 'repertoire' }));
  return maxQuestionCount ? resolvedQs.slice(0, maxQuestionCount) : resolvedQs;
};
