// Vue Répertoire côté Adhérent basée sur le socle partagé 2 panneaux (Liste 1/3 + Pupitre 2/3 à 3 tiroirs).
import React, { useState, useMemo, useCallback } from 'react';
import MemberRepertoireHeader from './MemberRepertoireHeader';
import MemberPupitreHeaderActions from './MemberPupitreHeaderActions';
import MemberMediaModals from './MemberMediaModals';
import RepertoireSplitLayout from '../repertoire/RepertoireSplitLayout';
import RepertoirePieceListPanel from '../repertoire/RepertoirePieceListPanel';
import RepertoirePupitrePanel from '../repertoire/RepertoirePupitrePanel';
import PrintableSongbook from '../pedagogy/print/PrintableSongbook';
import { useRepertoireCatalog } from '../../hooks/useRepertoireCatalog';
import { useMemberRepertoireProgress } from '../../hooks/useMemberRepertoireProgress';
import { getPieceTablature } from '../../utils/repertoireMatcher';

/**
 * Vue principale « Mon Espace > Répertoire » pour les adhérents.
 * Utilise exclusivement les clés canoniques de confort synchronisées avec MonCarnetAisance.
 */
export default function MemberRepertoireView({
  groupId,
  user,
  profileData,
  sequenceurUrl,
  onNavigateToView = null
}) {
  const effectiveUserId = user?.uid || profileData?.uid || profileData?.id;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPieceId, setSelectedPieceId] = useState(null);
  const [activeTablaturePiece, setActiveTablaturePiece] = useState(null);
  const [activeToadaToView, setActiveToadaToView] = useState(null);
  const [activeSignalsPiece, setActiveSignalsPiece] = useState(null);
  const [activeCultureDocToView, setActiveCultureDocToView] = useState(null);
  const [songbookOpen, setSongbookOpen] = useState(false);

  const {
    pieces,
    filteredPieces,
    loading,
    trainings,
    toadasList,
    mestreSignals
  } = useRepertoireCatalog({
    groupId,
    mode: 'member',
    searchQuery
  });

  const {
    revisionsDemandees,
    piecesProgress,
    aisanceMap,
    handleToggleRevision,
    handleSetComfortLevel
  } = useMemberRepertoireProgress(effectiveUserId, groupId, profileData);

  const selectedPiece = useMemo(
    () =>
      filteredPieces.find((piece) => piece.id === selectedPieceId) ||
      pieces.find((piece) => piece.id === selectedPieceId) ||
      null,
    [filteredPieces, pieces, selectedPieceId]
  );

  const handleOpenLyrics = useCallback((toadaDoc, piece) => {
    setActiveToadaToView(toadaDoc ? { ...toadaDoc, piece, revisionMode: false } : null);
  }, []);

  const handleOpenToadaReveal = useCallback((toadaDoc, piece) => {
    setActiveToadaToView(toadaDoc ? { ...toadaDoc, piece, revisionMode: true } : null);
  }, []);

  const handleOpenTablature = useCallback((piece) => {
    setActiveTablaturePiece(piece ? { ...piece, tablature: getPieceTablature(piece) } : null);
  }, []);

  const handleOpenCulture = useCallback((cultureDoc, piece, docs) => {
    setActiveCultureDocToView(
      cultureDoc ? { ...cultureDoc, piece, docs: docs || [cultureDoc] } : null
    );
  }, []);

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none pb-8" data-tour="tour-repertoire-list">
      <MemberRepertoireHeader
        onOpenSongbook={toadasList.length > 0 ? () => setSongbookOpen(true) : null}
      />

      <RepertoireSplitLayout
        pieces={filteredPieces}
        allPieces={pieces}
        selectedPieceId={selectedPieceId}
        onSelectPiece={setSelectedPieceId}
        loading={loading}
        hasActiveFilter={Boolean(searchQuery.trim())}
        renderListPanel={({ onSelectPiece }) => (
          <RepertoirePieceListPanel
            pieces={filteredPieces}
            selectedPieceId={selectedPieceId}
            onSelectPiece={onSelectPiece}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            mode="member"
            trainings={trainings}
            piecesProgress={piecesProgress}
            revisionsDemandees={revisionsDemandees}
          />
        )}
        renderPupitrePanel={() => (
          <RepertoirePupitrePanel
            piece={selectedPiece}
            mode="member"
            groupId={groupId}
            profileData={profileData}
            trainings={trainings}
            aisanceMap={aisanceMap}
            signalsCatalog={mestreSignals}
            sequenceurUrl={sequenceurUrl}
            onOpenLyrics={handleOpenLyrics}
            onOpenToadaReveal={handleOpenToadaReveal}
            onOpenTablature={handleOpenTablature}
            onOpenSignals={setActiveSignalsPiece}
            onOpenCulture={handleOpenCulture}
            pupitreHeaderActionsSlot={
              selectedPiece ? (
                <MemberPupitreHeaderActions
                  pieceId={selectedPiece.id}
                  comfortLevel={piecesProgress[selectedPiece.id]?.confort}
                  isRevisionRequested={Boolean(revisionsDemandees[selectedPiece.id])}
                  onSetComfortLevel={handleSetComfortLevel}
                  onToggleRevision={handleToggleRevision}
                />
              ) : null
            }
          />
        )}
      />

      <MemberMediaModals
        activeTablaturePiece={activeTablaturePiece}
        onCloseTablature={() => setActiveTablaturePiece(null)}
        activeToadaToView={activeToadaToView}
        onCloseToada={() => setActiveToadaToView(null)}
        activeSignalsPiece={activeSignalsPiece}
        onCloseSignals={() => setActiveSignalsPiece(null)}
        activeCultureDocToView={activeCultureDocToView}
        onCloseCulture={() => setActiveCultureDocToView(null)}
        groupId={groupId}
        profileData={profileData}
        onNavigateToView={onNavigateToView}
      />

      <PrintableSongbook
        isOpen={songbookOpen}
        onClose={() => setSongbookOpen(false)}
        songs={toadasList}
        groupId={groupId}
        userProfile={profileData}
      />
    </div>
  );
}
