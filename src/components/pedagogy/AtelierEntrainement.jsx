/**
 * Plateau des Défis Solo relié au Répertoire, Cantador, Sequenciador et Dançador (<= 135 lignes).
 * Réunit la carte « Défis autour d'un morceau » et les défis thématiques dans une grille unique à 3 colonnes,
 * et ouvre tous les QCM Solo dans la modale centrée SoloQuizModal.
 */

import React, { useState, useMemo } from 'react';
import AutoEvalQuizContainer from '../student/AutoEvalQuizContainer';
import PieceRevisionSelectorBanner from './PieceRevisionSelectorBanner';
import PieceRevisionRunner from './PieceRevisionRunner';
import BlindTestTrialModal from './BlindTestTrialModal';
import SoloChallengeCardsGrid from './SoloChallengeCardsGrid';
import SoloQuizModal from './SoloQuizModal';
import { useAtelierRepertoireRevision } from '../../hooks/useAtelierRepertoireRevision';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { useTranslation } from '../LanguageContext';

export default function AtelierEntrainement({
  profileData, songs = [], educationalSheets = [], rhythms = [], rhythmsJsonData = {},
  repertoire = [], piecesResolved = false, mestreSignals: externalSignals = null,
  choreographies = [], dancadorSteps = [], evaluations = {},
  sequenceurUrl, qcmGlobalConfig = null, quizConfig = null, quizDistractors = null, enabledModules = {}
}) {
  const { t } = useTranslation();
  const [activeQuizType, setActiveQuizType] = useState(null);
  const [activeTheme, setActiveTheme] = useState(null);
  const [selectedRevisionPiece, setSelectedRevisionPiece] = useState(null);
  const [quizProgress, setQuizProgress] = useState(null);
  const [isBlindTestOpen, setIsBlindTestOpen] = useState(false);

  const { repertoirePieces, scheduledPieces, nextRehearsalTitle, mestreSignals } = useAtelierRepertoireRevision({
    groupId: profileData?.groupId,
    externalRepertoire: repertoire,
    externalPiecesResolved: piecesResolved,
    externalMestreSignals: externalSignals,
    rhythms,
    rhythmsJsonData
  });

  const audioPieces = useMemo(
    () => repertoirePieces.filter((p) => Boolean(p.activeAudioUrl || p.audioUrl)),
    [repertoirePieces]
  );

  const handleStartTheme = (quizType, theme) => {
    setQuizProgress(null);
    setActiveTheme(theme);
    setActiveQuizType(quizType);
  };
  const handleStartPieceRevision = (piece) => {
    if (!piece) return;
    setQuizProgress(null);
    setSelectedRevisionPiece(piece);
    setActiveQuizType('PIECE_REVISION');
  };
  const handleExitQuiz = () => {
    setActiveQuizType(null);
    setActiveTheme(null);
    setSelectedRevisionPiece(null);
    setQuizProgress(null);
  };

  const sharedPieceProps = {
    profileData, songs, educationalSheets, rhythms, rhythmsJsonData, mestreSignals, dancadorSteps
  };

  const isPieceQuizOpen = activeQuizType === 'PIECE_REVISION' && Boolean(selectedRevisionPiece);
  const isThemeQuizOpen = activeQuizType === 'PAROLES' || activeQuizType === 'CULTURE' || activeQuizType === 'DANSE';

  const modalHeader = useMemo(() => {
    if (isPieceQuizOpen) {
      return { icon: '🎼', title: extractPieceDisplayTitle(selectedRevisionPiece, t('repertoire.untitledPiece') || 'Morceau') };
    }
    if (activeQuizType === 'PAROLES') return { icon: '🇧🇷', title: t('pedagogy.cardSongsTitle') };
    if (activeQuizType === 'CULTURE') return { icon: '📜', title: t('pedagogy.cardCultureQuizTitle') };
    if (activeQuizType === 'DANSE') return { icon: '💃', title: t('pedagogy.cardDanceTitle') };
    return { icon: '🎯', title: '' };
  }, [isPieceQuizOpen, selectedRevisionPiece, activeQuizType, t]);

  const showPieceChallenges = enabledModules?.monParcoursPieceChallenges !== false;
  const leadingPieceCard = showPieceChallenges && repertoirePieces.length > 0 ? (
    <PieceRevisionSelectorBanner
      {...sharedPieceProps}
      repertoirePieces={repertoirePieces}
      scheduledPieces={scheduledPieces}
      nextRehearsalTitle={nextRehearsalTitle}
      choreographies={choreographies}
      evaluations={evaluations}
      onSelectPiece={handleStartPieceRevision}
    />
  ) : null;

  return (
    <div className="flex flex-col gap-6">
      <SoloChallengeCardsGrid
        leadingCard={leadingPieceCard}
        enabledModules={enabledModules}
        audioPiecesCount={audioPieces.length}
        dancadorStepsCount={dancadorSteps.length}
        onStartParoles={() => handleStartTheme('PAROLES', 'traduction')}
        onStartCulture={() => handleStartTheme('CULTURE', 'culture')}
        onStartBlindTest={() => setIsBlindTestOpen(true)}
        onStartDance={() => handleStartTheme('DANSE', 'danse')}
      />
      <SoloQuizModal isOpen={isPieceQuizOpen || isThemeQuizOpen} onClose={handleExitQuiz} icon={modalHeader.icon} title={modalHeader.title} progress={quizProgress}>
        {isPieceQuizOpen && (
          <PieceRevisionRunner
            {...sharedPieceProps} piece={selectedRevisionPiece}
            currentComfort={evaluations[selectedRevisionPiece.id] || null}
            allChoreographies={choreographies} sequenceurUrl={sequenceurUrl}
            qcmGlobalConfig={qcmGlobalConfig} quizConfig={quizConfig} quizDistractors={quizDistractors}
            inModal onProgressChange={setQuizProgress} onExit={handleExitQuiz}
          />
        )}
        {isThemeQuizOpen && (
          <AutoEvalQuizContainer
            profileData={profileData} allSongs={songs} allSheets={educationalSheets}
            initialTheme={activeTheme} qcmGlobalConfig={qcmGlobalConfig} dancadorSteps={dancadorSteps}
            inModal onProgressChange={setQuizProgress} onExit={handleExitQuiz}
          />
        )}
      </SoloQuizModal>
      {isBlindTestOpen && (
        <BlindTestTrialModal
          isOpen={isBlindTestOpen}
          onClose={() => setIsBlindTestOpen(false)}
          pieces={audioPieces}
          profileData={profileData}
          maxRounds={Number(quizConfig?.questionCount) > 0 ? Math.min(Number(quizConfig.questionCount), 10) : 5}
        />
      )}
    </div>
  );
}
