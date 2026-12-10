// Modale de consultation intégrale des Paroles / Toadas avec accès fiche et Carnet (< 95 lignes).
import React from 'react';
import SongCard from '../SongCard';
import ErrorBoundary from '../ErrorBoundary';
import { useTranslation } from '../LanguageContext';
import RepertoireVocalActionsBar from '../repertoire/RepertoireVocalActionsBar';
import { resolveScoreCreatorMode } from '../../utils/vocal-score/scoreCreatorAccessHelper';
import { useRepertoireVaralDocs } from '../../hooks/useRepertoireVaralDocs';

export default function PieceLyricsModal({
  isOpen,
  onClose,
  song,
  piece = null,
  groupId = null,
  profileData = null,
  isCreatorContext = false,
  onNavigateToView = null,
  revisionMode = false,
  hideRepertoirePasserelle = false,
  vocalActionsVariant = undefined
}) {
  const { t } = useTranslation();
  const effectiveGroupId = groupId || profileData?.groupId || song?.groupId || null;
  const { toadasList } = useRepertoireVaralDocs(isOpen ? effectiveGroupId : null);

  if (!isOpen) return null;

  if (!song) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
        <div className="relative w-full max-w-md p-6 bg-[#fdfaf2] rounded-lg shadow-2xl border-2 border-encre-noire text-center">
          <p className="text-xs font-bold text-stone-600 mb-4">{t('repertoire.emptyLyrics') || t('pedagogy.modals.aucuneParoleRenseigneePour')}</p>
          <button type="button" onClick={onClose} className="px-3 py-1 bg-stone-200 border border-encre-noire rounded font-bold text-xs cursor-pointer">
            {t('repertoire.closeModal') || t('pedagogy.modals.fermer')}
          </button>
        </div>
      </div>
    );
  }

  const songTitle = song.titre || piece?.titre || '';
  const creatorMode = resolveScoreCreatorMode({ isCreatorContext, profileData });
  const modalHeading = revisionMode
    ? t('repertoire.toadaRevealModalTitle')
    : (t('repertoire.lyricsTitle') || t('pedagogy.modals.parolesDuMorceau'));
  const resolvedVocalVariant = revisionMode
    ? 'none'
    : (vocalActionsVariant || (creatorMode ? 'all' : 'scoreOnly'));
  const fallbackAudioUrl = piece?.activeAudioUrl || piece?.audioUrl || null;

  return (
    <ErrorBoundary compact title={songTitle}>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
        <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-cordel-bg-light rounded-lg shadow-2xl overflow-hidden border-2 border-encre-noire text-left mt-2 sm:mt-0">
          <div className="w-full flex justify-between items-center gap-3 p-3 sm:p-4 bg-cordel-card-bg border-b-2 border-dashed border-cordel-master-dark/20 shrink-0">
            <div className="flex-1 min-w-0 pr-2">
              <span className="text-xs sm:text-sm font-black uppercase text-cordel-wood tracking-wider break-words block">
                {modalHeading} — {songTitle}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {resolvedVocalVariant !== 'none' && (
                <RepertoireVocalActionsBar
                  piece={piece}
                  toadaDoc={song}
                  groupId={effectiveGroupId}
                  isMestreView={creatorMode}
                  isCreatorContext={isCreatorContext}
                  profileData={profileData}
                  creatorMode={creatorMode}
                  variant={resolvedVocalVariant}
                />
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 rounded-lg text-white hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation"
                title={t('repertoire.closeModal')}
              >
                <span className="w-8 h-8 rounded-full bg-encre-noire text-white font-black text-sm flex items-center justify-center border-2 border-white hover:bg-red-700 transition-colors shadow-2xs pointer-events-none">
                  ✕
                </span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 bg-cordel-bg-light flex flex-col items-center">
            <div className="w-full max-w-3xl">
              <SongCard
                key={`${song?.id || 'song'}-${revisionMode ? 'reveal' : 'read'}`}
                song={song}
                piece={piece}
                defaultRevisionMode={revisionMode}
                fallbackAudioUrl={fallbackAudioUrl}
                hideRepertoirePasserelle={hideRepertoirePasserelle}
                groupId={effectiveGroupId}
                profileData={profileData}
                allDocsToPrint={toadasList}
                onNavigateToView={onNavigateToView}
                hideCantadorButton={true}
              />
            </div>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
}
