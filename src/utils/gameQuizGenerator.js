// Générateur de questions de manche pour les Défis multijoueurs (Roda Quiz)
// Priorise les données vivantes du groupe (Répertoire, Varal, Signaux) et complète
// avec la banque bilingue FR / PT-BR issue des dictionnaires i18n.

import { fr } from '../locales/fr.js';
import { pt } from '../locales/pt.js';
import { buildDynamicRythmeQuestions } from './gameQuizRythmeBuilder.js';
import { buildDynamicCultureQuestions } from './gameQuizCultureBuilder.js';

const DICTS = { fr, pt };
const FALLBACK_QUESTION_IDS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'];

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getNestedValue(dict, path) {
  return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), dict);
}

function interpolateText(template, params) {
  if (typeof template !== 'string' || !params) return template;
  return Object.entries(params).reduce(
    (acc, [key, val]) => acc.replace(new RegExp(`\\{\\{?${key}\\}\\}?`, 'g'), String(val ?? '')),
    template
  );
}

function createQuizTranslator(contextData = {}) {
  const rawLang = String(contextData?.language || contextData?.locale || 'fr').toLowerCase();
  const lang = rawLang.startsWith('pt') ? 'pt' : 'fr';
  const activeDict = DICTS[lang] || fr;
  const externalT = typeof contextData?.t === 'function' ? contextData.t : null;

  return (key, params) => {
    if (externalT && !contextData?.language && !contextData?.locale) {
      const res = externalT(key, params);
      if (typeof res === 'string' && res.trim().length > 0) return res;
    }
    const direct = getNestedValue(activeDict, key) ?? getNestedValue(fr, key) ?? '';
    return interpolateText(direct, params);
  };
}

function buildLocalizedFallbackBank(theme, tr) {
  const bankKey = theme === 'culture' ? 'rodaQuiz.fallbackCulture' : 'rodaQuiz.fallbackRythme';
  return FALLBACK_QUESTION_IDS.map((qId) => ({
    questionText: tr(`${bankKey}.${qId}.questionText`),
    correctChoice: tr(`${bankKey}.${qId}.correctChoice`),
    distractors: [
      tr(`${bankKey}.${qId}.d1`),
      tr(`${bankKey}.${qId}.d2`),
      tr(`${bankKey}.${qId}.d3`)
    ],
    explanation: tr(`${bankKey}.${qId}.explanation`)
  })).filter((q) => q.questionText && q.correctChoice && q.distractors.every(Boolean));
}

/**
 * Génère 5 questions prêtes pour la manche multijoueur selon le thème et la langue active.
 * Exploite prioritairement les morceaux, fiches Culture/Toadas et signaux du groupe.
 *
 * @param {string} theme 'rythme' | 'culture'
 * @param {Object} contextData { repertoire, varal, varalList, signals, t, language, locale }
 * @returns {Array<Object>}
 */
export function generateGameQuestions(theme = 'rythme', contextData = {}) {
  const tr = createQuizTranslator(contextData);
  const dynamicPool = theme === 'culture'
    ? buildDynamicCultureQuestions(contextData, tr)
    : buildDynamicRythmeQuestions(contextData, tr);

  const fallbackPool = buildLocalizedFallbackBank(theme, tr);
  const seenQuestions = new Set();
  const selectedRaw = [];

  for (const candidate of [...shuffle(dynamicPool), ...shuffle(fallbackPool)]) {
    const key = String(candidate?.questionText || '').trim().toLowerCase();
    if (!key || seenQuestions.has(key)) continue;
    seenQuestions.add(key);
    selectedRaw.push(candidate);
    if (selectedRaw.length === 5) break;
  }

  const defaultExplanation = tr('rodaQuiz.defaultExplanation') || 'Bonne réponse !';

  return selectedRaw.map((raw, idx) => {
    const allChoices = [raw.correctChoice, ...raw.distractors];
    const shuffledChoices = shuffle(allChoices);
    const correctIndex = shuffledChoices.indexOf(raw.correctChoice);

    return {
      id: `q_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      questionText: raw.questionText,
      choices: shuffledChoices,
      correctIndex: correctIndex >= 0 ? correctIndex : 0,
      explanation: raw.explanation || defaultExplanation,
      mediaUrl: raw.mediaUrl || null,
      mediaType: raw.mediaType || null
    };
  });
}
