import React, { useMemo } from 'react';
import CordelCard from '../../CordelCard';
import CadavreStepPicker from './CadavreStepPicker';
import CadavreCouncilView from './CadavreCouncilView';
import CadavreSentenceView from './CadavreSentenceView';
import {
  getActiveSeasonPieces, getCircularActivePlayer, evaluateCadavreCouncilRound
} from '../../../utils/cadavreExquisGenerator';
import { resolveCadavreStepTransition } from '../../../utils/cadavreStepResolver';
import { resolveEffectiveHostUid } from '../../../utils/gameRoomLifecycleHelper';

/**
 * Arène principale du mode coopératif Cadavre Exquis Polyrythmique (< 140 lignes).
 * Gère le décalage circulaire des rôles et l'aiguillage entre le relais, le conseil et la sentence.
 */
export default function CadavreExquisArena({
  roomData = {}, currentUserId, repertoireList = [], varalList = [],
  onSubmitChainStep, onSubmitCouncilVote, onEvaluateRoundResult, onAdvanceToNextRound, onFinishGame, onLeave
}) {
  const {
    id: roomId, playerOrder = [], players = {}, currentRoundIndex = 0,
    totalRounds = 1, roundPhase = 'step_piece', chain = {},
    councilVotes = {}, teamScore = 0, roundEvaluation, stepChoices = [],
    roundTruth = {}
  } = roomData;

  const isHost = Boolean(currentUserId && currentUserId === resolveEffectiveHostUid(roomData));
  const effectivePlayerOrder = useMemo(() => {
    const active = playerOrder.filter((uid) => Boolean(players[uid]));
    return active.length > 0 ? active : Object.keys(players).sort();
  }, [playerOrder, players]);

  // Calcul du maillon k avec décalage circulaire : playerOrder[(roundIndex + k) % N]
  const stepOffset = useMemo(() => {
    switch (roundPhase) {
      case 'step_piece': return 0;
      case 'step_instrument': return 1;
      case 'step_pattern': return 2;
      case 'step_signal': return 3;
      case 'step_bonus': return 4;
      default: return 0;
    }
  }, [roundPhase]);

  const activePlayerUid = getCircularActivePlayer(effectivePlayerOrder, currentRoundIndex, stepOffset);
  const activePlayerName = players[activePlayerUid]?.name || 'Camarade';

  // Sélection d'un maillon de la chaîne
  const handleSelectChoice = (choice) => {
    const next = resolveCadavreStepTransition({
      roundPhase, choice, chain, roundTruth, repertoireList, varalList
    });
    if (!next) return;
    onSubmitChainStep(roomId, next.stepKey, next.value, next.nextPhase, next.nextChoices, next.extraTruth);
  };

  // Évaluation collective à l'issue du Conseil de la Roda
  const handleEvaluateRound = () => {
    const evalResult = evaluateCadavreCouncilRound(chain, councilVotes);
    onEvaluateRoundResult(roomId, evalResult.pointsEarned, evalResult);
  };

  const handleNextRound = () => {
    const activePieces = getActiveSeasonPieces(repertoireList);
    const pool = activePieces.length > 0 ? activePieces : repertoireList;
    onAdvanceToNextRound(roomId, currentRoundIndex + 1, totalRounds, pool.slice(0, 4));
  };

  return (
    <div className="flex flex-col gap-2">
      <CordelCard variant="default" useExtremeBorder={true} className="p-3 bg-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">🤝</span>
            <div>
              <span className="text-[10px] font-mono font-bold text-cordel-wood uppercase block">
                Manche {currentRoundIndex + 1} / {Math.max(1, totalRounds || effectivePlayerOrder.length)}
              </span>
              <h3 className="text-xs font-black uppercase text-encre-noire">Cadavre Exquis — La Chaîne du Mestre</h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              <span className="text-[9px] font-mono font-bold text-cordel-master-dark uppercase block">Axé Collectif</span>
              <span className="text-sm font-black font-mono text-cordel-vert">{teamScore} pts</span>
            </div>
            {onLeave && (
              <button
                type="button"
                onClick={onLeave}
                className="text-xs font-bold text-neutral-400 hover:text-[var(--color-cordel-rouge)] px-2 py-1 rounded cursor-pointer transition-all"
                title="Quitter la partie"
              >✕</button>
            )}
          </div>
        </div>
      </CordelCard>

      {roundPhase.startsWith('step_') && (
        <CadavreStepPicker
          roundPhase={roundPhase} stepChoices={stepChoices}
          activePlayerUid={activePlayerUid} activePlayerName={activePlayerName}
          currentUserId={currentUserId} onSelectChoice={handleSelectChoice}
          piece={chain.piece} instrument={chain.instrument}
        />
      )}

      {roundPhase === 'council' && (
        <CadavreCouncilView
          roomData={roomData} chain={chain} councilVotes={councilVotes} players={players}
          currentUserId={currentUserId} isHost={isHost}
          onVote={(isValid, suspected) => onSubmitCouncilVote(roomId, currentUserId, isValid, suspected)}
          onEvaluateRound={handleEvaluateRound}
        />
      )}

      {roundPhase === 'sentence' && (
        <CadavreSentenceView
          roundEvaluation={roundEvaluation} chain={chain}
          currentRoundIndex={currentRoundIndex} totalRounds={Math.max(1, totalRounds || effectivePlayerOrder.length)}
          isHost={isHost} onNextRound={handleNextRound} onFinishGame={() => onFinishGame(roomId)}
        />
      )}
    </div>
  );
}
