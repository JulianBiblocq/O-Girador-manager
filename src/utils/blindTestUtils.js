/**
 * Moteur pur du Blind-test Audio solo en 5 manches (< 85 lignes).
 * Effectue un tirage sans remise immédiate parmi les morceaux disposant d'un audio
 * et résout tous les titres avec extractPieceDisplayTitle.
 */

import { extractPieceDisplayTitle } from './repertoirePreviewHelpers.js';

export const BLIND_TEST_ROUNDS = 5;

const FALLBACK_TITLES = [
  'Baque Luanda',
  'Baque de Parada',
  'Baque Estrela',
  'Baque de Onda',
  'Baque Travado',
  'Arrêt Royal'
];

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Retourne les morceaux éligibles au blind-test (avec audio valide et titre résolu). */
export function getEligibleBlindTestPieces(pieces = [], untitledLabel = 'Morceau') {
  const seenIds = new Set();
  const eligible = [];
  for (const piece of Array.isArray(pieces) ? pieces : []) {
    const audioUrl = String(piece?.activeAudioUrl || piece?.audioUrl || '').trim();
    if (!audioUrl) continue;
    const id = piece.id || audioUrl;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    eligible.push({
      id,
      audioUrl,
      title: extractPieceDisplayTitle(piece, untitledLabel) || untitledLabel
    });
  }
  return eligible;
}

/**
 * Construit une session de `maxRounds` manches (5 par défaut) sans remise immédiate,
 * chacune dotée de 4 propositions uniques dont 1 bonne réponse.
 */
export function buildBlindTestSession(pieces = [], { maxRounds = BLIND_TEST_ROUNDS, untitledLabel = 'Morceau' } = {}) {
  const eligible = getEligibleBlindTestPieces(pieces, untitledLabel);
  if (eligible.length === 0) return [];

  const targetRounds = eligible.length === 1 ? 1 : maxRounds;
  const sequence = [];
  let bag = shuffleArray(eligible);

  while (sequence.length < targetRounds) {
    if (bag.length === 0) {
      bag = shuffleArray(eligible);
      const lastId = sequence[sequence.length - 1]?.id;
      if (bag.length > 1 && bag[0].id === lastId) {
        [bag[0], bag[1]] = [bag[1], bag[0]];
      }
    }
    sequence.push(bag.shift());
  }

  const allTitles = Array.from(new Set(eligible.map((p) => p.title).filter(Boolean)));

  return sequence.map((entry, idx) => {
    const otherGroupTitles = shuffleArray(
      allTitles.filter((title) => title.toLowerCase() !== entry.title.toLowerCase())
    );
    const neededFallbacks = Math.max(0, 3 - otherGroupTitles.length);
    const extraTitles = neededFallbacks > 0
      ? shuffleArray(FALLBACK_TITLES.filter(
        (fb) => fb.toLowerCase() !== entry.title.toLowerCase() && !otherGroupTitles.includes(fb)
      )).slice(0, neededFallbacks)
      : [];

    const distractors = [...otherGroupTitles.slice(0, 3), ...extraTitles].slice(0, 3);
    const choices = shuffleArray([
      { id: `round_${idx}_ok`, text: entry.title, isCorrect: true },
      ...distractors.map((txt, dIdx) => ({ id: `round_${idx}_d_${dIdx}`, text: txt, isCorrect: false }))
    ]);

    return {
      roundKey: `${idx}_${entry.id}`,
      pieceId: entry.id,
      audioUrl: entry.audioUrl,
      correctTitle: entry.title,
      choices
    };
  });
}
