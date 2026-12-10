/**
 * Bloc unifié « Défis autour d'un morceau » (<= 135 lignes).
 * Sélectionne un morceau via les pilules ⭐ Prochaine répétition ou le <select> (titres via extractPieceDisplayTitle),
 * puis n'affiche que les défis réellement jouables (Quiz >= 3 questions, Réflexe Temps 1, Conducteur).
 */

import React, { useState, useMemo } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import PieceDirectionChallengesBar from './PieceDirectionChallengesBar';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { countPlayablePieceQuizQuestions, MIN_PIECE_QUIZ_QUESTIONS } from '../../utils/pieceChallengePreviewUtils';
import { useTranslation } from '../LanguageContext';

export default function PieceRevisionSelectorBanner({
  repertoirePieces = [], scheduledPieces = [], nextRehearsalTitle = '',
  onSelectPiece, onFocusPiece = null, profileData = null, songs = [], educationalSheets = [],
  rhythms = [], rhythmsJsonData = {}, mestreSignals = [], choreographies = [], dancadorSteps = [], evaluations = {}
}) {
  const { t } = useTranslation();
  const [selectedPieceId, setSelectedPieceId] = useState(
    scheduledPieces[0]?.id || repertoirePieces[0]?.id || ''
  );

  const untitledLabel = t('repertoire.untitledPiece') || 'Morceau';
  const selectedPiece = useMemo(() => {
    const targetId = selectedPieceId || scheduledPieces[0]?.id || repertoirePieces[0]?.id || '';
    return repertoirePieces.find((p) => p.id === targetId) || repertoirePieces[0] || null;
  }, [repertoirePieces, scheduledPieces, selectedPieceId]);

  const playableQuizCount = useMemo(
    () => countPlayablePieceQuizQuestions({
      piece: selectedPiece, profileData, songs, educationalSheets, rhythms,
      rhythmsJsonData, mestreSignals, choreographies, dancadorSteps, t
    }),
    [selectedPiece, profileData, songs, educationalSheets, rhythms, rhythmsJsonData, mestreSignals, choreographies, dancadorSteps, t]
  );

  if (!Array.isArray(repertoirePieces) || repertoirePieces.length === 0) return null;

  const canPlayPieceQuiz = playableQuizCount >= MIN_PIECE_QUIZ_QUESTIONS;
  const selectPiece = (piece) => {
    if (!piece) return;
    setSelectedPieceId(piece.id);
    if (onFocusPiece) onFocusPiece(piece);
  };

  const quizAction = canPlayPieceQuiz ? (
    <CordelButton
      variant="primary"
      onClick={() => selectedPiece && onSelectPiece?.(selectedPiece)}
      className="w-full py-2 text-xs font-black uppercase tracking-widest bg-[var(--color-cordel-vert)] text-white shadow-xs"
    >
      {t('pedagogy.btnReviseSelectedPiece')}
    </CordelButton>
  ) : (
    <span className="w-full px-3 py-2 rounded-lg bg-white/80 border border-dashed border-encre-noire/30 text-[11px] font-bold text-encre-noire/65 text-center">
      ℹ️ {t('pedagogy.pieceQuizIncompleteHint')}
    </span>
  );

  return (
    <CordelCard
      data-tour="defis-piece-panel"
      className="h-full p-6 flex flex-col items-center justify-between text-center gap-3.5 bg-[#fdfaf2] border-2 border-encre-noire shadow-[2px_3px_0px_0px_#181716] group"
    >
      <div className="flex flex-col items-center gap-2">
        <div className="text-5xl group-hover:scale-110 transition-transform">🎯</div>
        <h3 className="text-base font-black uppercase text-encre-noire tracking-wider">
          {t('pedagogy.pieceRevisionBannerTitle')}
        </h3>
        <p className="text-xs font-bold text-encre-noire/70 leading-relaxed">
          {t('pedagogy.pieceRevisionBannerSubtitle')}
        </p>
      </div>

      <div className="flex flex-col items-center gap-2.5 w-full">
        {scheduledPieces.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
            {scheduledPieces.map((piece) => {
              const isSelected = piece.id === selectedPiece?.id;
              return (
                <button
                  key={piece.id}
                  type="button"
                  title={nextRehearsalTitle ? `${t('pedagogy.nextRehearsalBadge')} • ${nextRehearsalTitle}` : t('pedagogy.nextRehearsalBadge')}
                  onClick={() => selectPiece(piece)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider border-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--color-cordel-ocre)] text-white border-encre-noire shadow-[2px_2px_0px_0px_#181716]'
                      : 'bg-[var(--color-cordel-ocre)]/10 hover:bg-[var(--color-cordel-ocre)]/25 text-encre-noire border-[var(--color-cordel-ocre)]'
                  }`}
                >
                  <span>⭐</span>
                  <span className="truncate max-w-[160px]">{extractPieceDisplayTitle(piece, untitledLabel)}</span>
                </button>
              );
            })}
          </div>
        )}

        <select
          value={selectedPiece?.id || ''}
          onChange={(e) => selectPiece(repertoirePieces.find((p) => p.id === e.target.value) || null)}
          aria-label={t('pedagogy.pieceRevisionSelectPlaceholder')}
          className="theme-input w-full min-w-0 truncate text-xs font-bold py-2 px-3 bg-white border-2 border-encre-noire/30 rounded-lg cursor-pointer"
        >
          {repertoirePieces.map((piece) => (
            <option key={piece.id} value={piece.id}>
              {piece.isScheduledNextRehearsal ? '⭐ ' : '🎼 '}
              {extractPieceDisplayTitle(piece, untitledLabel)}
              {piece.rythme ? ` — ${piece.rythme}` : ''}
            </option>
          ))}
        </select>
      </div>

      {selectedPiece && (
        <PieceDirectionChallengesBar
          layout="card"
          topAction={quizAction}
          piece={selectedPiece}
          userId={profileData?.uid}
          groupId={profileData?.groupId}
          profileData={profileData}
          mestreSignals={mestreSignals}
          currentComfort={evaluations[selectedPiece.id] || null}
        />
      )}
    </CordelCard>
  );
}
