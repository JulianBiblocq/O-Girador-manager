/**
 * Modale du mini-jeu solo « Blind-test Audio » scoré en 5 manches (<= 140 lignes utiles).
 * Rétrocompatible avec MestreChallengesCompactBar ({ isOpen, onClose, pieces }).
 */

import React, { useState, useMemo } from 'react';
import { doc, setDoc, arrayUnion } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import BlindTestSummaryCard from './BlindTestSummaryCard';
import { buildBlindTestSession, BLIND_TEST_ROUNDS } from '../../utils/blindTestUtils';
import { useTranslation } from '../LanguageContext';

export default function BlindTestTrialModal({
  isOpen,
  onClose,
  pieces = [],
  profileData = null,
  isPreviewMode = false,
  maxRounds = BLIND_TEST_ROUNDS
}) {
  const { t } = useTranslation();
  const [sessionSeed, setSessionSeed] = useState(0);
  const [roundIndex, setRoundIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedChoiceId, setSelectedChoiceId] = useState(null);
  const [isFinished, setIsFinished] = useState(false);

  const effectiveMaxRounds = Number(maxRounds) > 0 ? Number(maxRounds) : BLIND_TEST_ROUNDS;
  const untitledLabel = t('repertoire.untitledPiece') || 'Morceau';
  const rounds = useMemo(
    () => buildBlindTestSession(pieces, { maxRounds: effectiveMaxRounds, untitledLabel }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pieces, effectiveMaxRounds, untitledLabel, sessionSeed]
  );

  if (!isOpen) return null;

  const currentRound = rounds[roundIndex] || null;
  const showFeedback = selectedChoiceId !== null;
  const selectedChoice = currentRound?.choices.find((c) => c.id === selectedChoiceId) || null;

  const handleSelectChoice = (choice) => {
    if (showFeedback) return;
    setSelectedChoiceId(choice.id);
    if (choice.isCorrect) setScore((prev) => prev + 1);
  };

  const handleNextRound = () => {
    if (roundIndex + 1 < rounds.length) {
      setRoundIndex((prev) => prev + 1);
      setSelectedChoiceId(null);
    } else {
      setIsFinished(true);
      const uid = profileData?.uid || profileData?.id;
      if (!isPreviewMode && uid && rounds.length > 0) {
        setDoc(
          doc(db, 'users', uid),
          {
            quizHistory: arrayUnion({
              date: new Date().toISOString(),
              theme: 'blind_test',
              difficulty: 'moyen',
              score,
              total: rounds.length
            })
          },
          { merge: true }
        ).catch((err) => console.warn('[BlindTestTrialModal] Erreur sauvegarde score :', err));
      }
    }
  };

  const handleReplay = () => {
    setSessionSeed((s) => s + 1);
    setRoundIndex(0);
    setScore(0);
    setSelectedChoiceId(null);
    setIsFinished(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <CordelCard
        variant="default"
        className="w-full max-w-lg p-6 bg-[#fdfaf2] border-2 border-encre-noire shadow-2xl flex flex-col gap-5 select-none relative animate-fadeIn"
      >
        <div className="flex justify-between items-start gap-3 border-b-2 border-dashed border-cordel-master-dark/30 pb-3">
          <div className="flex-1 min-w-0 pr-2 flex flex-col gap-1 text-left">
            <h3 className="text-base font-black uppercase tracking-wider text-cordel-wood flex items-center gap-2">
              <span>🎧</span>
              <span>{t('pedagogy.blindTestTitle')}</span>
            </h3>
            {rounds.length > 0 && !isFinished && (
              <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider">
                <span className="px-2 py-0.5 rounded bg-white border border-encre-noire/25 text-cordel-wood">
                  {t('pedagogy.questionProgress', { current: roundIndex + 1, total: rounds.length })}
                </span>
                <span className="text-[var(--color-cordel-vert)]">⭐ {score}</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-[var(--color-cordel-wood,#8b2a1a)] hover:bg-black/5 transition-colors cursor-pointer shrink-0"
            title={t('pedagogy.blindTestBtnClose')}
            aria-label={t('pedagogy.blindTestBtnClose')}
          >
            <span className="text-xl font-black leading-none pointer-events-none">✕</span>
          </button>
        </div>

        {rounds.length === 0 ? (
          <div className="p-6 text-center text-xs font-bold text-encre-noire/60">
            {t('pedagogy.progress.aucunMorceauAvecFichierAudio')}
          </div>
        ) : isFinished ? (
          <BlindTestSummaryCard score={score} total={rounds.length} onReplay={handleReplay} onClose={onClose} />
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-xs font-bold text-cordel-master-dark opacity-80 text-center">
              {t('pedagogy.blindTestSubtitle')}
            </p>
            <div className="flex justify-center w-full">
              <audio
                key={`${sessionSeed}_${currentRound.roundKey}`}
                controls
                src={currentRound.audioUrl}
                className="w-full max-w-sm rounded outline-none shadow-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-1">
              {currentRound.choices.map((choice) => {
                let btnStyle = 'bg-white border-encre-noire/30 hover:bg-neutral-100 text-encre-noire';
                if (showFeedback) {
                  if (choice.isCorrect) btnStyle = 'bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]';
                  else if (choice.id === selectedChoiceId) btnStyle = 'bg-[var(--color-cordel-rouge)] text-white border-[var(--color-cordel-rouge)]';
                  else btnStyle = 'bg-neutral-100 text-encre-noire/40 border-transparent';
                }

                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={showFeedback}
                    onClick={() => handleSelectChoice(choice)}
                    className={`p-3 rounded-lg border-2 text-xs font-bold text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${btnStyle}`}
                  >
                    <span>{choice.text}</span>
                    {showFeedback && choice.isCorrect && <span>✓</span>}
                    {showFeedback && !choice.isCorrect && choice.id === selectedChoiceId && <span>✗</span>}
                  </button>
                );
              })}
            </div>

            {showFeedback && (
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 mt-1 pt-3 border-t border-dashed border-encre-noire/20 animate-fadeIn">
                <span className={`text-xs font-black ${selectedChoice?.isCorrect ? 'text-[var(--color-cordel-vert)]' : 'text-[var(--color-cordel-rouge)]'}`}>
                  {selectedChoice?.isCorrect
                    ? t('pedagogy.progress.bravoBonneReponse')
                    : `❌ ${t('pedagogy.blindTestWrongFeedback', { titre: currentRound.correctTitle })}`}
                </span>
                <CordelButton variant="wood" onClick={handleNextRound} className="text-xs px-4 py-1.5 font-black uppercase shrink-0">
                  {roundIndex + 1 < rounds.length ? t('pedagogy.blindTestBtnNext') : t('pedagogy.blindTestBtnFinish')}
                </CordelButton>
              </div>
            )}
          </div>
        )}

        {!isFinished && (
          <div className="flex justify-end pt-2 border-t border-encre-noire/15">
            <CordelButton variant="outline" onClick={onClose} className="text-xs px-3 py-1 font-black uppercase">
              {t('pedagogy.blindTestBtnClose')}
            </CordelButton>
          </div>
        )}
      </CordelCard>
    </div>
  );
}
