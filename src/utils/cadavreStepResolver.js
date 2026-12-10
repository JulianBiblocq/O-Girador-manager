import {
  getPieceActiveInstruments,
  generatePatternChoices,
  generateSignalChoices,
  getPieceCultureBonus
} from './cadavreExquisGenerator';

/**
 * Calcule les arguments de transition Firestore pour le maillon sélectionné dans Cadavre Exquis.
 *
 * @param {Object} params Contexte courant de la manche
 * @returns {Object|null} Transition `{ stepKey, value, nextPhase, nextChoices, extraTruth }`
 */
export function resolveCadavreStepTransition({
  roundPhase,
  choice,
  chain = {},
  roundTruth = {},
  repertoireList = [],
  varalList = []
}) {
  if (roundPhase === 'step_piece') {
    const instruments = getPieceActiveInstruments(choice);
    return {
      stepKey: 'piece',
      value: choice,
      nextPhase: 'step_instrument',
      nextChoices: instruments,
      extraTruth: null
    };
  }
  if (roundPhase === 'step_instrument') {
    const patternGen = generatePatternChoices(chain.piece, choice, repertoireList);
    return {
      stepKey: 'instrument',
      value: choice,
      nextPhase: 'step_pattern',
      nextChoices: patternGen.choices,
      extraTruth: { patternCorrectIndex: patternGen.correctIndex }
    };
  }
  if (roundPhase === 'step_pattern') {
    const isCorrect = choice.choiceIndex === (roundTruth.patternCorrectIndex ?? 0);
    const signalGen = generateSignalChoices(chain.piece, repertoireList);
    return {
      stepKey: 'patternChoice',
      value: { ...choice, isCorrect },
      nextPhase: 'step_signal',
      nextChoices: signalGen.choices,
      extraTruth: { signalCorrectIndex: signalGen.correctIndex }
    };
  }
  if (roundPhase === 'step_signal') {
    const isCorrect = choice.choiceIndex === (roundTruth.signalCorrectIndex ?? 0);
    const bonus = getPieceCultureBonus(chain.piece, varalList);
    if (bonus) {
      return {
        stepKey: 'signalChoice',
        value: { ...choice, isCorrect },
        nextPhase: 'step_bonus',
        nextChoices: bonus.choices,
        extraTruth: { bonusCorrectIndex: bonus.correctIndex }
      };
    }
    return {
      stepKey: 'signalChoice',
      value: { ...choice, isCorrect },
      nextPhase: 'council',
      nextChoices: null,
      extraTruth: null
    };
  }
  if (roundPhase === 'step_bonus') {
    const isCorrect = choice.choiceIndex === (roundTruth.bonusCorrectIndex ?? 0);
    return {
      stepKey: 'bonusChoice',
      value: { ...choice, isCorrect },
      nextPhase: 'council',
      nextChoices: null,
      extraTruth: null
    };
  }
  return null;
}
