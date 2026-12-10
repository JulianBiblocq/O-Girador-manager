import React, { useState, useEffect, useRef } from 'react';
import CordelCard from '../../CordelCard';
import CadavreChainStrip from './CadavreChainStrip';
import { useTranslation } from '../../LanguageContext';
import { canPilotGameTransition } from '../../../utils/gameRoomLifecycleHelper';

const COUNCIL_DURATION_MS = 12000;
const COUNCIL_RELAY_GRACE_MS = 2500;

/**
 * Vue du Conseil de la Roda : Délibération collective sur l'arrangement construit (< 140 lignes).
 * Permet à chaque joueur de voter pour valider l'enchaînement ou signaler une faille sur un maillon précis.
 */
export default function CadavreCouncilView({
  roomData = {}, chain = {}, councilVotes = {}, players = {},
  currentUserId, isHost, onVote, onEvaluateRound
}) {
  const { t } = useTranslation();
  const [elapsedMs, setElapsedMs] = useState(0);
  const [suspectStep, setSuspectStep] = useState(null);
  const startedAtRef = useRef(0);
  const allVotedAtRef = useRef(null);
  const evaluatedRef = useRef(false);
  const currentVote = councilVotes[currentUserId];
  const hasVoted = Boolean(currentVote);
  const totalPlayers = Object.keys(players).length || 1;
  const votedCount = Object.keys(councilVotes).length;
  const timeLeft = Math.max(0, Math.ceil((COUNCIL_DURATION_MS - elapsedMs) / 1000));

  useEffect(() => {
    startedAtRef.current = Date.now();
    const timer = setInterval(() => setElapsedMs(Date.now() - startedAtRef.current), 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (evaluatedRef.current) return;
    const allVoted = totalPlayers > 0 && votedCount >= totalPlayers;
    if (allVoted && allVotedAtRef.current === null) allVotedAtRef.current = Date.now();
    const allVotedGrace = Boolean(allVotedAtRef.current && (Date.now() - allVotedAtRef.current) >= COUNCIL_RELAY_GRACE_MS);
    const canPilot = Boolean(isHost) || canPilotGameTransition(roomData, currentUserId, {
      elapsedMs, durationMs: COUNCIL_DURATION_MS, graceMs: COUNCIL_RELAY_GRACE_MS, forceGraceReached: allVotedGrace
    });
    if (canPilot && (allVoted || elapsedMs >= COUNCIL_DURATION_MS)) {
      evaluatedRef.current = true;
      onEvaluateRound();
    }
  }, [elapsedMs, votedCount, totalPlayers, isHost, roomData, currentUserId, onEvaluateRound]);

  const isVoteValid = currentVote?.valid ?? currentVote?.isValid;

  return (
    <div className="flex flex-col gap-3 my-2 text-left animate-fade-in">
      <div className="p-3 bg-cordel-wood/10 border-l-4 border-cordel-wood rounded-r flex items-center justify-between">
        <div>
          <h4 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>🗣️</span><span>{t('rodaQuiz.councilTitle')}</span>
          </h4>
          <p className="text-[11px] font-bold text-encre-noire">L'enchaînement est-il sans fausse note ?</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono font-bold text-cordel-master-dark">Votes : {votedCount}/{totalPlayers}</span>
          <div className="w-8 h-8 rounded-full border-2 border-cordel-wood flex items-center justify-center font-mono font-black text-xs text-cordel-wood bg-white shadow-sm">
            {timeLeft}s
          </div>
        </div>
      </div>

      {/* Frise Cordel horizontale des maillons */}
      <CadavreChainStrip chain={chain} />

      {/* Zone de délibération et vote */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-3 bg-cordel-bg-light">
        {hasVoted ? (
          <div className="text-center py-2">
            <span className="text-xl block mb-1">🗳️</span>
            <p className="text-xs font-black text-cordel-vert uppercase">Ton vote est enregistré !</p>
            <p className="text-[10px] text-cordel-master-dark/70 mt-0.5">
              {isVoteValid ? "« L'enchaînement est calé »" : `« Faille signalée sur : ${currentVote?.suspectedStep} »`}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-black uppercase text-center text-encre-noire">Quelle est ta sentence ?</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button type="button" onClick={() => onVote(true, null)} className="py-2.5 px-3 rounded-[6px_9px_7px_8px] border-2 border-encre-noire bg-cordel-vert text-white font-black text-xs uppercase shadow-[2px_2px_0px_0px_#181716] hover:brightness-110 active:scale-95 transition-all cursor-pointer text-center">
                ✅ Valider l'enchaînement
              </button>
              <button type="button" onClick={() => setSuspectStep(suspectStep ? null : 'pattern')} className="py-2.5 px-3 rounded-[6px_9px_7px_8px] border-2 border-encre-noire bg-cordel-rouge text-white font-black text-xs uppercase shadow-[2px_2px_0px_0px_#181716] hover:brightness-110 active:scale-95 transition-all cursor-pointer text-center">
                ⚠️ Signaler une faille
              </button>
            </div>
            {suspectStep && (
              <div className="mt-2 p-2 bg-white rounded border border-cordel-rouge/30 animate-fade-in flex flex-col gap-1.5">
                <span className="text-[10px] font-bold text-cordel-rouge uppercase">Désigne le maillon défaillant :</span>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => onVote(false, 'pattern')} className="py-1 px-2 text-[10px] font-bold border border-cordel-wood bg-cordel-bg-light hover:bg-cordel-wood hover:text-white rounded transition-colors cursor-pointer">
                    Tablature fausse (pattern)
                  </button>
                  <button type="button" onClick={() => onVote(false, 'signal')} className="py-1 px-2 text-[10px] font-bold border border-cordel-wood bg-cordel-bg-light hover:bg-cordel-wood hover:text-white rounded transition-colors cursor-pointer">
                    Signal Mestre faux (signal)
                  </button>
                  {chain.bonusChoice && (
                    <button type="button" onClick={() => onVote(false, 'bonus')} className="py-1 px-2 text-[10px] font-bold border border-cordel-wood bg-cordel-bg-light hover:bg-cordel-wood hover:text-white rounded transition-colors cursor-pointer">
                      Bonus erroné (bonus)
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </CordelCard>
    </div>
  );
}
