// Modales de consultation du Répertoire Adhérent : Tablature, Paroles / Toada à dévoiler, Signes et Culture.
import React from 'react';
import TablatureModal from '../mestre/TablatureModal';
import PieceLyricsModal from './PieceLyricsModal';
import PieceCultureModal from './PieceCultureModal';
import PieceSignalsModal from './PieceSignalsModal';

/**
 * Orchestrateur léger des modales consultatives du Répertoire Adhérent.
 */
export default function MemberMediaModals({
  activeTablaturePiece,
  onCloseTablature,
  activeToadaToView,
  onCloseToada,
  activeSignalsPiece = null,
  onCloseSignals = null,
  activeCultureDocToView,
  onCloseCulture,
  groupId,
  profileData,
  onNavigateToView = null
}) {
  const isRevealMode = Boolean(activeToadaToView?.revisionMode);

  return (
    <>
      {/* Modale de consultation de la tablature percussion */}
      <TablatureModal
        isOpen={Boolean(activeTablaturePiece)}
        onClose={onCloseTablature}
        piece={activeTablaturePiece}
      />

      {/* Modale Paroles complètes ou Toada à dévoiler */}
      <PieceLyricsModal
        isOpen={Boolean(activeToadaToView)}
        onClose={onCloseToada}
        song={activeToadaToView}
        piece={activeToadaToView?.piece}
        groupId={groupId}
        profileData={profileData}
        isCreatorContext={false}
        revisionMode={isRevealMode}
        hideRepertoirePasserelle={true}
        vocalActionsVariant={isRevealMode ? 'none' : 'scoreOnly'}
        onNavigateToView={onNavigateToView}
      />

      {/* Modale d'aide-mémoire des Signes du Mestre */}
      <PieceSignalsModal
        isOpen={Boolean(activeSignalsPiece)}
        onClose={onCloseSignals}
        piece={activeSignalsPiece}
        groupId={groupId}
        profileData={profileData}
      />

      {/* Modale de consultation culturelle (lecture seule, multi-fiches) */}
      <PieceCultureModal
        isOpen={Boolean(activeCultureDocToView)}
        onClose={onCloseCulture}
        cultureDocs={
          activeCultureDocToView?.docs ||
          (activeCultureDocToView ? [activeCultureDocToView] : [])
        }
        initialDocId={activeCultureDocToView?.id}
        piece={activeCultureDocToView?.piece}
        groupId={groupId}
        profileData={profileData}
        onNavigateToView={onNavigateToView}
      />
    </>
  );
}
