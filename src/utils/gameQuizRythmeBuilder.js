import { hasAnswerLeak, sanitizeQuizText } from './quizSanitizer.js';

const FALLBACK_BAQUES = ['Baque Virado', 'Baque Luanda', 'Arrasto', 'Martelo', 'Baque Solto', 'Ijexá', 'Samba Reggae', 'Coco'];
const FALLBACK_INSTRUMENTS = ['Alfaia', 'Caixa', 'Tarol', 'Gonguê', 'Agbê', 'Mineiro', 'Atabaque', 'Timbal', 'Surdo', 'Repinique'];

export function shuffleQuizItems(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Sélectionne `count` distracteurs uniques et distincts de la bonne réponse,
 * en privilégiant les données réelles du groupe avant la liste de secours.
 */
export function pickQuizDistractors(correct, primaryPool = [], fallbackPool = [], count = 3) {
  const normCorrect = String(correct || '').trim().toLowerCase();
  const seen = new Set([normCorrect]);
  const selected = [];
  for (const raw of [...shuffleQuizItems(primaryPool), ...shuffleQuizItems(fallbackPool)]) {
    const clean = String(raw || '').trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    selected.push(clean);
    if (selected.length === count) return selected;
  }
  return selected.length === count ? selected : null;
}

function extractExplicitInstruments(piece) {
  const tracks = piece?.tracks || piece?.parsedData?.tracks || piece?.preset?.parsedData?.tracks || [];
  const active = tracks
    .filter((tr) => {
      const steps = tr?.activeSteps || tr?.steps || [];
      return Array.isArray(steps) && steps.some((s) => s !== '-' && s !== 0 && s !== '0' && s !== '' && s !== false && s !== null);
    })
    .map((tr) => sanitizeQuizText(tr.name || tr.instrument || ''))
    .filter(Boolean);
  if (active.length > 0) return Array.from(new Set(active));
  if (Array.isArray(piece?.instruments) && piece.instruments.length > 0) {
    return Array.from(new Set(piece.instruments.map((inst) => sanitizeQuizText(inst)).filter(Boolean)));
  }
  return [];
}

/**
 * Construit les questions dynamiques du thème « Rythme » depuis le répertoire actif et les signaux du Mestre.
 */
export function buildDynamicRythmeQuestions(contextData = {}, tr) {
  const rawRep = contextData?.repertoire || contextData?.repertoireList || [];
  const pieces = rawRep.filter((p) => p && !p.isArchived && !p.archived && p.statutSaison !== 'archive' && p.titre);
  const groupBaques = pieces.map((p) => sanitizeQuizText(p.rythme || p.style || '')).filter(Boolean);
  const allSignals = [...(contextData?.signals || [])];
  pieces.forEach((p) => {
    (p.sinaisDoMestre || p.activeSinaisDoMestre || p.parsedData?.sinaisDoMestre || []).forEach((s) => allSignals.push(s));
  });
  const signalConsignes = allSignals.map((s) => sanitizeQuizText(s?.consigne || s?.description || '')).filter((c) => c.length >= 6);
  const fallbackSignalDistractors = [
    tr('rodaQuiz.dynamic.signalDistractor1'),
    tr('rodaQuiz.dynamic.signalDistractor2'),
    tr('rodaQuiz.dynamic.signalDistractor3'),
    tr('rodaQuiz.dynamic.signalDistractor4')
  ];

  const generated = [];
  for (const piece of pieces) {
    const titre = sanitizeQuizText(piece.titre);
    const baque = sanitizeQuizText(piece.rythme || piece.style || '');
    if (baque && !hasAnswerLeak(titre, baque)) {
      const distractors = pickQuizDistractors(baque, groupBaques, FALLBACK_BAQUES);
      if (distractors) {
        generated.push({
          questionText: tr('rodaQuiz.dynamic.rythmePieceBaqueQ', { titre }),
          correctChoice: baque,
          distractors,
          explanation: tr('rodaQuiz.dynamic.rythmePieceBaqueExp', { titre, baque })
        });
      }
    }

    const activeInsts = extractExplicitInstruments(piece);
    if (activeInsts.length > 0) {
      const targetInst = activeInsts[0];
      const activeLower = new Set(activeInsts.map((i) => i.toLowerCase()));
      const inactivePool = FALLBACK_INSTRUMENTS.filter((i) => !activeLower.has(i.toLowerCase()));
      const distractors = pickQuizDistractors(targetInst, [], inactivePool);
      if (distractors && !hasAnswerLeak(titre, targetInst)) {
        generated.push({
          questionText: tr('rodaQuiz.dynamic.rythmePiecePupitreQ', { titre }),
          correctChoice: targetInst,
          distractors,
          explanation: tr('rodaQuiz.dynamic.rythmePiecePupitreExp', { titre, pupitre: targetInst })
        });
      }
    }

    const bpm = Number(piece.bpm || piece.tempo);
    if (Number.isFinite(bpm) && bpm >= 50 && bpm <= 220) {
      const rounded = Math.round(bpm);
      const correctBpm = `${rounded} BPM`;
      const otherBpms = [rounded - 20, rounded + 20, rounded + 35, rounded - 35]
        .filter((v) => v >= 45 && v <= 240)
        .map((v) => `${v} BPM`);
      const distractors = pickQuizDistractors(correctBpm, otherBpms, ['80 BPM', '100 BPM', '120 BPM', '140 BPM']);
      if (distractors) {
        generated.push({
          questionText: tr('rodaQuiz.dynamic.rythmePieceBpmQ', { titre }),
          correctChoice: correctBpm,
          distractors,
          explanation: tr('rodaQuiz.dynamic.rythmePieceBpmExp', { titre, bpm: rounded })
        });
      }
    }
  }

  const seenSignals = new Set();
  for (const sig of allSignals) {
    const sigName = sanitizeQuizText(sig?.name || sig?.nom || sig?.title || '');
    const consigne = sanitizeQuizText(sig?.consigne || sig?.description || '');
    if (!sigName || consigne.length < 6 || consigne.length > 120 || seenSignals.has(sigName.toLowerCase())) continue;
    seenSignals.add(sigName.toLowerCase());
    if (hasAnswerLeak(sigName, consigne)) continue;
    const distractors = pickQuizDistractors(consigne, signalConsignes, fallbackSignalDistractors);
    if (distractors) {
      generated.push({
        questionText: tr('rodaQuiz.dynamic.rythmeSignalRoleQ', { signal: sigName }),
        correctChoice: consigne,
        distractors,
        explanation: tr('rodaQuiz.dynamic.rythmeSignalRoleExp', { signal: sigName, consigne })
      });
    }
  }
  return generated;
}
