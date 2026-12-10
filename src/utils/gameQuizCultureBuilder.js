import { hasAnswerLeak, sanitizeQuizText } from './quizSanitizer.js';
import { pickQuizDistractors } from './gameQuizRythmeBuilder.js';

const FALLBACK_ORIXAS = ['Ogum', 'Oxum', 'Iemanjá', 'Xangô', 'Iansã', 'Oxóssi', 'Oxalá', 'Nanã'];
const FALLBACK_NACOES = ['Nação Leão Coroado', 'Nação Porto Rico', 'Nação Estrela Brilhante', 'Nação Elefante', 'Nação Encanto do Pina', 'Nação Cambinda Estrela'];
const FALLBACK_ORIGINS = ['Pernambuco (Recife / Olinda)', 'Bahia (Salvador)', 'Maranhão (São Luís)', 'Rio de Janeiro', 'Ceará (Fortaleza)'];

function cleanVerseLine(rawLyrics) {
  const plain = String(rawLyrics || '').replace(/<[^>]+>/g, '').replace(/\[[^\]]+\]/g, '');
  return plain
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .find((line) => line.length >= 12 && line.length <= 95) || '';
}

/**
 * Construit les questions dynamiques du thème « Culture » depuis le Varal (fiches Culture & Toadas) et le répertoire.
 */
export function buildDynamicCultureQuestions(contextData = {}, tr) {
  const rawVaral = contextData?.varal || contextData?.varalList || [];
  const rawRep = contextData?.repertoire || contextData?.repertoireList || [];
  const docs = [...rawVaral, ...rawRep].filter((d) => d && !d.isArchived && !d.archived && d.titre);
  const groupOrixas = docs.map((d) => sanitizeQuizText(d.orixa || '')).filter(Boolean);
  const groupNacoes = docs.map((d) => sanitizeQuizText(d.nacao || '')).filter(Boolean);
  const groupOrigins = docs.map((d) => sanitizeQuizText(d.origine || d.region || '')).filter(Boolean);
  const groupTitles = Array.from(new Set(docs.map((d) => sanitizeQuizText(d.titre)).filter(Boolean)));
  const groupMeanings = docs
    .map((d) => sanitizeQuizText(d.traduction || d.definition || ''))
    .filter((m) => m.length >= 10 && m.length <= 115);
  const fallbackMeanings = [
    tr('rodaQuiz.dynamic.meaningDistractor1'),
    tr('rodaQuiz.dynamic.meaningDistractor2'),
    tr('rodaQuiz.dynamic.meaningDistractor3')
  ];

  const generated = [];
  for (const item of docs) {
    const titre = sanitizeQuizText(item.titre);
    const orixa = sanitizeQuizText(item.orixa || '');
    if (orixa && !hasAnswerLeak(titre, orixa)) {
      const distractors = pickQuizDistractors(orixa, groupOrixas, FALLBACK_ORIXAS);
      if (distractors) {
        generated.push({
          questionText: tr('rodaQuiz.dynamic.cultureOrixaQ', { titre }),
          correctChoice: orixa,
          distractors,
          explanation: tr('rodaQuiz.dynamic.cultureOrixaExp', { titre, orixa })
        });
      }
    }

    const nacao = sanitizeQuizText(item.nacao || '');
    if (nacao && !hasAnswerLeak(titre, nacao)) {
      const distractors = pickQuizDistractors(nacao, groupNacoes, FALLBACK_NACOES);
      if (distractors) {
        generated.push({
          questionText: tr('rodaQuiz.dynamic.cultureNacaoQ', { titre }),
          correctChoice: nacao,
          distractors,
          explanation: tr('rodaQuiz.dynamic.cultureNacaoExp', { titre, nacao })
        });
      }
    }

    const verse = cleanVerseLine(item.refrain || item.paroles || item.parolesOriginales || '');
    if (verse && groupTitles.length >= 4 && !hasAnswerLeak(verse, titre)) {
      const distractors = pickQuizDistractors(titre, groupTitles, []);
      if (distractors) {
        generated.push({
          questionText: tr('rodaQuiz.dynamic.cultureToadaVerseQ', { vers: verse }),
          correctChoice: titre,
          distractors,
          explanation: tr('rodaQuiz.dynamic.cultureToadaVerseExp', { titre })
        });
      }
    }

    const origine = sanitizeQuizText(item.origine || item.region || '');
    if (origine && !hasAnswerLeak(titre, origine)) {
      const distractors = pickQuizDistractors(origine, groupOrigins, FALLBACK_ORIGINS);
      if (distractors) {
        generated.push({
          questionText: tr('rodaQuiz.dynamic.cultureOriginQ', { titre }),
          correctChoice: origine,
          distractors,
          explanation: tr('rodaQuiz.dynamic.cultureOriginExp', { titre, origine })
        });
      }
    }

    const meaning = sanitizeQuizText(item.traduction || item.definition || '');
    if (meaning.length >= 10 && meaning.length <= 115 && !hasAnswerLeak(titre, meaning)) {
      const distractors = pickQuizDistractors(meaning, groupMeanings, fallbackMeanings);
      if (distractors) {
        generated.push({
          questionText: tr('rodaQuiz.dynamic.cultureMeaningQ', { titre }),
          correctChoice: meaning,
          distractors,
          explanation: tr('rodaQuiz.dynamic.cultureMeaningExp', { titre, sens: meaning })
        });
      }
    }
  }
  return generated;
}
