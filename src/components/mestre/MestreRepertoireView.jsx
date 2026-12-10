// Vue principale « Mestria > Répertoire » harmonisée sur le socle partagé 2 panneaux & 3 tiroirs.
import React, { useState, useMemo, useCallback } from 'react';
import MestreRepertoireHeader from './MestreRepertoireHeader';
import MestreSeasonFilterBar, { renderMestreItemStatus } from './MestreSeasonFilterBar';
import { MestrePupitreMetaBadges, MestrePupitreHeaderActions } from './MestrePupitreHeaderSlots';
import { MestreCreateCultureCard, MestreEmptyCatalogCard, MestreTopBannerSlot, MestreToastBanner } from './MestreRepertoireSlots';
import MestreRepertoireModals from './MestreRepertoireModals';
import RepertoireSplitLayout from '../repertoire/RepertoireSplitLayout';
import RepertoirePieceListPanel from '../repertoire/RepertoirePieceListPanel';
import RepertoirePupitrePanel from '../repertoire/RepertoirePupitrePanel';
import { useRepertoireCatalog } from '../../hooks/useRepertoireCatalog';
import { useMestreRepertoireActions } from '../../hooks/useMestreRepertoireActions';
import { useMestreRepertoireModals } from '../../hooks/useMestreRepertoireModals';
import { useTranslation } from '../LanguageContext';

/**
 * Vue Direction Artistique & Mestria du Répertoire (<= 160 L utiles).
 */
export default function MestreRepertoireView({
  groupId,
  user: _user,
  profileData = null,
  sequenceurUrl,
  features,
  onNavigateToView = null
}) {
  const { t } = useTranslation();
  const isRepertoireOpen = Boolean(features?.repertoireEleves);

  const [seasonFilter, setSeasonFilter] = useState('saison');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPieceId, setSelectedPieceId] = useState(null);

  const catalog = useRepertoireCatalog({ groupId, mode: 'mestre', seasonFilter, searchQuery });

  const actions = useMestreRepertoireActions({
    groupId,
    pieces: catalog.pieces,
    filteredPieces: catalog.filteredPieces,
    rhythms: catalog.rhythms,
    isRepertoireOpen,
    onSelectPiece: setSelectedPieceId
  });

  const modalCtrl = useMestreRepertoireModals({
    toadasList: catalog.toadasList,
    showToast: actions.showToast,
    t
  });

  const selectedPiece = useMemo(
    () =>
      catalog.filteredPieces.find((piece) => piece.id === selectedPieceId) ||
      catalog.pieces.find((piece) => piece.id === selectedPieceId) ||
      null,
    [catalog.filteredPieces, catalog.pieces, selectedPieceId]
  );

  const handleImportPreset = useCallback(async (preset) => {
    const createdId = await actions.handleImportPreset(preset);
    if (createdId && seasonFilter !== 'all' && seasonFilter !== 'chantier') {
      setSeasonFilter('chantier');
    }
  }, [actions, seasonFilter]);

  const handlePieceSaved = useCallback((saved) => {
    if (saved?.id) setSelectedPieceId(saved.id);
    if (saved?.statutSaison && seasonFilter !== 'all' && seasonFilter !== saved.statutSaison) {
      setSeasonFilter(saved.statutSaison);
    }
  }, [seasonFilter]);

  const createCultureSlot =
    selectedPiece && !selectedPiece.hasCulture ? (
      <MestreCreateCultureCard
        piece={selectedPiece}
        onCreateCulture={(piece) => modalCtrl.openModal('cultureCreate', piece)}
      />
    ) : null;

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none pb-8">
      <MestreToastBanner message={actions.toastMsg} />

      <MestreRepertoireHeader
        isRepertoireOpen={isRepertoireOpen}
        onToggleRepertoire={actions.handleToggleRepertoireEleves}
        isToggling={actions.togglingRepertoire}
        onOpenSongbook={catalog.toadasList.length > 0 ? () => modalCtrl.openModal('songbook', true) : null}
        onOpenBatchVideo={() => modalCtrl.openModal('batchVideo', true)}
        onAddPiece={() => modalCtrl.openModal('edit', { open: true, piece: null })}
      />

      <RepertoireSplitLayout
        pieces={catalog.filteredPieces}
        allPieces={catalog.pieces}
        selectedPieceId={selectedPieceId}
        onSelectPiece={setSelectedPieceId}
        loading={catalog.loading}
        hasActiveFilter={Boolean(searchQuery.trim() || seasonFilter !== 'all')}
        topBannerSlot={
          <MestreTopBannerSlot
            error={catalog.error}
            unlinkedPresets={actions.unlinkedPresets}
            onImportPreset={handleImportPreset}
            importingPresetId={actions.importingPresetId}
          />
        }
        emptySlot={
          <MestreEmptyCatalogCard
            onAddFirstPiece={() => modalCtrl.openModal('edit', { open: true, piece: null })}
          />
        }
        renderListPanel={({ onSelectPiece }) => (
          <RepertoirePieceListPanel
            pieces={catalog.filteredPieces}
            selectedPieceId={selectedPieceId}
            onSelectPiece={onSelectPiece}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            mode="mestre"
            trainings={catalog.trainings}
            listFiltersSlot={
              <MestreSeasonFilterBar
                seasonFilter={seasonFilter}
                onChangeSeason={setSeasonFilter}
                seasonCounts={catalog.seasonCounts}
              />
            }
            renderItemStatusDot={renderMestreItemStatus}
          />
        )}
        renderPupitrePanel={() => (
          <RepertoirePupitrePanel
            piece={selectedPiece}
            mode="mestre"
            groupId={groupId}
            profileData={profileData}
            trainings={catalog.trainings}
            signalsCatalog={catalog.mestreSignals}
            sequenceurUrl={sequenceurUrl}
            onOpenLyrics={modalCtrl.handleOpenLyrics}
            onOpenToadaReveal={modalCtrl.handleOpenToadaReveal}
            onOpenTablature={modalCtrl.handleOpenTablature}
            onOpenSignals={(piece) => modalCtrl.openModal('signals', piece)}
            onOpenCulture={modalCtrl.handleOpenCulture}
            supportsExtraActionsSlot={createCultureSlot}
            pupitreMetaBadgesSlot={<MestrePupitreMetaBadges piece={selectedPiece} />}
            pupitreHeaderActionsSlot={
              <MestrePupitreHeaderActions
                piece={selectedPiece}
                groupId={groupId}
                syncingPieceId={actions.syncingPieceId}
                onStatusToast={actions.showToast}
                onSyncSequencer={actions.handleSyncWithSequencer}
                onProgramPiece={(piece) => modalCtrl.openModal('program', piece)}
                onEditPiece={(piece) => modalCtrl.openModal('edit', { open: true, piece })}
                onDeletePiece={actions.handleDeletePiece}
              />
            }
          />
        )}
      />

      <MestreRepertoireModals
        groupId={groupId}
        profileData={profileData}
        pieces={catalog.pieces}
        filteredPieces={catalog.filteredPieces}
        toadasList={catalog.toadasList}
        modalCtrl={modalCtrl}
        onSelectPiece={setSelectedPieceId}
        onPieceSaved={handlePieceSaved}
        onNavigateToView={onNavigateToView}
        showToast={actions.showToast}
      />
    </div>
  );
}
