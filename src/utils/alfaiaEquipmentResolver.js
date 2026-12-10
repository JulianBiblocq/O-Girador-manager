/**
 * Résolution du matériel et des baguettes d'Alfaia (`macaneta`, `fina`, `bacalhau`)
 * appuyée sur le décodeur canonique Sequenciador, avec génération de la question QCM associée.
 */
import { translateQuiz } from './quizI18nHelper.js';
import { resolveAlfaiaEquipment } from './sequencer-decoder/sequencerSignalsAndEquipment.js';

export { resolveAlfaiaEquipment };

const BACALHAU_RE = /[Ii]/;
const FINA_RE = /[Aa]/;

function scanRawValue(val, flags) {
  if (val == null) return;
  if (typeof val === 'string') {
    if (BACALHAU_RE.test(val)) flags.hasBacalhau = true;
    if (FINA_RE.test(val)) flags.hasFina = true;
    return;
  }
  if (Array.isArray(val)) {
    val.forEach((item) => scanRawValue(item, flags));
    return;
  }
  if (typeof val === 'object') {
    scanRawValue(val.activeSteps, flags);
    scanRawValue(val.steps, flags);
    scanRawValue(val.patterns, flags);
    scanRawValue(val.measures, flags);
    if (typeof val.notation === 'string') scanRawValue(val.notation, flags);
  }
}

function resolveEquipmentFromInput(input) {
  if (!input) {
    return { global: 'macaneta', byRole: { marcante: null, meiao: null, repique: null }, byTrackId: {}, hasBacalhau: false, hasFina: false };
  }

  if (Array.isArray(input)) {
    const isTrackList = input.some(
      (item) => item && typeof item === 'object' && (item.name || item.instrument || item.instrumentId || item.instrumentIdx !== undefined || item.activeSteps || item.steps)
    );
    if (isTrackList) return resolveAlfaiaEquipment({ tracks: input });
  } else if (typeof input === 'object') {
    const candidate = input.parsedSequencerData || input;
    const hasStructuredPreset = Boolean(
      candidate.tracks ||
        candidate.circles ||
        candidate.parsedData?.tracks ||
        candidate.parsedData?.circles ||
        candidate.alfaiaEquipment ||
        candidate.parsedData?.alfaiaEquipment
    );
    if (hasStructuredPreset) return resolveAlfaiaEquipment(candidate);
  }

  const flags = { hasBacalhau: false, hasFina: false };
  scanRawValue(input, flags);
  const global = flags.hasBacalhau ? 'bacalhau' : flags.hasFina ? 'fina' : 'macaneta';
  return { global, byRole: { marcante: null, meiao: null, repique: null }, byTrackId: {}, hasBacalhau: flags.hasBacalhau, hasFina: flags.hasFina };
}

/**
 * Détection du matériel et des baguettes d'Alfaia (compatible QCM pédagogique et décodeur canonique).
 *
 * @param {Object|Array|string} alfaiaTrackData - Données des pistes Alfaia ou objet preset
 * @param {Object} [options] - Options complémentaires (titre, t, pieceId)
 * @returns {Object} Résultat binaire/équipement et question QCM prête à l'emploi
 */
export const detectAlfaiaSticks = (alfaiaTrackData, options = {}) => {
  const tr = (key, fb, params) => translateQuiz(options.t, key, fb, params);
  const resolved = resolveEquipmentFromInput(alfaiaTrackData);
  const hasI = resolved.hasBacalhau;

  const oneBacalhau = tr('pedagogyQuiz.alfaiaSticksOneBacalhau', '1 grosse mailloche + 1 bacalhau');
  const twoMallets = tr('pedagogyQuiz.alfaiaSticksTwoMallets', '2 grosses mailloches');
  const correctAnswer = hasI ? oneBacalhau : twoMallets;
  const wrongAnswer = hasI ? twoMallets : oneBacalhau;
  const pieceTitle = options.pieceTitle || options.titre || '';
  const questionText = pieceTitle
    ? tr('pedagogyQuiz.alfaiaSticksQuestion', `Quelles baguettes ou mailloches utilise-t-on pour jouer "${pieceTitle}" à l'Alfaia ?`, { pieceTitle })
    : tr('pedagogyQuiz.alfaiaSticksQuestionGeneric', "Quelles baguettes ou mailloches utilise-t-on pour jouer ce morceau à l'Alfaia ?");

  const choices = [
    { text: correctAnswer, isCorrect: true },
    { text: wrongAnswer, isCorrect: false }
  ].sort(() => Math.random() - 0.5);

  const answerLower = correctAnswer.toLowerCase();
  const question = {
    id: options.id || `qcm_materiel_alfaia_${options.pieceId || 'piece'}`,
    type: 'materiel_alfaia',
    instruction: tr('pedagogyQuiz.alfaiaSticksInstruction', 'Matériel & Baguettes'),
    questionText,
    choices,
    correctAnswer,
    correctAnswerExplanation: tr('pedagogyQuiz.alfaiaSticksExplanation', `Pour ce morceau, l'Alfaia se joue avec ${answerLower}.`, { answer: answerLower }),
    feedback: tr('pedagogyQuiz.alfaiaSticksFeedback', `Exact ! Pour ce morceau, l'Alfaia se joue avec ${answerLower}.`, { answer: answerLower })
  };

  return {
    hasBacalhau: hasI,
    hasFina: resolved.hasFina,
    equipment: resolved.global,
    byRole: resolved.byRole,
    correctAnswer,
    bonneReponse: correctAnswer,
    wrongAnswer,
    distracteur: wrongAnswer,
    question
  };
};
