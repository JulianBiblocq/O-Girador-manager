// Orchestrateur centralisé des modales d'administration et de consultation de Mestria > Répertoire.
import React from 'react';
import RepertoirePieceModal from './RepertoirePieceModal';
import ProgramPieceModal from './ProgramPieceModal';
import BatchAssignVideoModal from '../repertoire/BatchAssignVideoModal';
import CreateCultureFicheModal from './CreateCultureFicheModal';
import SignalZoomModal from './SignalZoomModal';
import TablatureModal from './TablatureModal';
import PieceLyricsModal from '../member/PieceLyricsModal';
import PieceCultureModal from '../member/PieceCultureModal';
import PieceSignalsModal from '../member/PieceSignalsModal';
import PrintableSongbook from '../pedagogy/print/PrintableSongbook';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { useTranslation } from '../LanguageContext';

/**
 * Monte proprement toutes les modales Mestria (administration + supports en mode créateur).
 * RepertoirePieceModal gère nativement RepertoireModalNavArrows (◀ / ▶ et clavier) et
 * BatchAssignVideoModal intègre nativement YouTubeVideoPickerModal.
 */
export default function MestreRepertoireModals({
  groupId,
  profileData = null,
  pieces = [],
  filteredPieces = [],
  toadasList = [],
  modalCtrl,
  onSelectPiece = null,
  onPieceSaved = null,
  onNavigateToView = null,
  showToast
}) {
  const { t } = useTranslation();
  const { modals = {}, openModal: onOpenModal, closeModal: onCloseModal } = modalCtrl || {};
  const navPieces = filteredPieces.length > 0 ? filteredPieces : pieces;
  const isRevealMode = Boolean(modals.toada?.revisionMode);

  return (
    <>
      <RepertoirePieceModal
        isOpen={Boolean(modals.edit?.open)}
        onClose={() => onCloseModal('edit')}
        groupId={groupId}
        pieceToEdit={modals.edit?.piece || null}
        piecesList={navPieces}
        onNavigatePiece={(nextPiece) => {
          onOpenModal('edit', { open: true, piece: nextPiece });
          if (nextPiece?.id && onSelectPiece) onSelectPiece(nextPiece.id);
        }}
        onSaveSuccess={(saved) => {
          if (onPieceSaved) onPieceSaved(saved);
          const title = extractPieceDisplayTitle(saved, t('repertoire.untitledPiece'));
          showToast(t('mestre.repertoire.toastPieceSaved', { title }));
        }}
      />

      <ProgramPieceModal
        isOpen={Boolean(modals.program)}
        onClose={() => onCloseModal('program')}
        groupId={groupId}
        piece={modals.program}
        onSuccess={(_ev, _item, meta) => {
          showToast(meta?.alreadyPresent ? t('repertoire.programPieceUpdated') : t('repertoire.programPieceSuccess'));
        }}
      />

      <BatchAssignVideoModal
        isOpen={Boolean(modals.batchVideo)}
        onClose={() => onCloseModal('batchVideo')}
        initialVideo={null}
        piecesList={pieces}
        groupId={groupId}
        onSuccess={(count) => showToast(t('repertoire.batchAssignSuccess', { count }))}
      />

      <CreateCultureFicheModal
        isOpen={Boolean(modals.cultureCreate)}
        onClose={() => onCloseModal('cultureCreate')}
        groupId={groupId}
        piece={modals.cultureCreate}
        onSuccess={() => {
          const title = extractPieceDisplayTitle(modals.cultureCreate, t('repertoire.untitledPiece'));
          showToast(t('mestre.repertoire.toastCultureCreated', { title }));
          onCloseModal('cultureCreate');
        }}
      />

      <TablatureModal
        isOpen={Boolean(modals.tablature)}
        onClose={() => onCloseModal('tablature')}
        piece={modals.tablature}
      />

      {modals.toada && (
        <PieceLyricsModal
          isOpen={Boolean(modals.toada)}
          onClose={() => onCloseModal('toada')}
          song={modals.toada}
          piece={modals.toada?.piece}
          groupId={groupId}
          profileData={profileData}
          isCreatorContext={true}
          revisionMode={isRevealMode}
          hideRepertoirePasserelle={true}
          vocalActionsVariant={isRevealMode ? 'none' : 'all'}
          onNavigateToView={onNavigateToView}
        />
      )}

      {modals.culture && (
        <PieceCultureModal
          isOpen={Boolean(modals.culture)}
          onClose={() => onCloseModal('culture')}
          cultureDocs={modals.culture?.docs || [modals.culture]}
          initialDocId={modals.culture?.id}
          piece={modals.culture?.piece}
          groupId={groupId}
          profileData={profileData}
          isCreatorContext={true}
          onNavigateToView={onNavigateToView}
        />
      )}

      {modals.signals && (
        <PieceSignalsModal
          isOpen={Boolean(modals.signals)}
          onClose={() => onCloseModal('signals')}
          piece={modals.signals}
          groupId={groupId}
          profileData={profileData}
          onZoomSignal={(sig) => onOpenModal('signalZoom', sig)}
        />
      )}

      <SignalZoomModal
        isOpen={Boolean(modals.signalZoom)}
        onClose={() => onCloseModal('signalZoom')}
        signal={modals.signalZoom}
      />

      <PrintableSongbook
        isOpen={Boolean(modals.songbook)}
        onClose={() => onCloseModal('songbook')}
        songs={toadasList}
        groupId={groupId}
        userProfile={profileData}
      />
    </>
  );
}
