// Panneau droit (2/3) : Pupitre fixe d'un morceau + accordéon exclusif à 3 tiroirs (Supports, S'entraîner, Vidéos).
import React, { useState, useMemo } from 'react';
import CordelCard from '../CordelCard';
import {
  XiloBook,
  XiloSparkles,
  XiloTimeline
} from '../XiloIcons';
import PupitrePieceHeader from './PupitrePieceHeader';
import PupitreDrawerSection from './PupitreDrawerSection';
import PupitreSupportsDrawer from './PupitreSupportsDrawer';
import PupitreTrainDrawer from './PupitreTrainDrawer';
import PupitreVideosDrawer from './PupitreVideosDrawer';
import { computePieceResourceSummary } from '../../utils/repertoirePupitreUtils';
import { buildDrawerSummaries } from '../../utils/repertoireCatalogFilterUtils';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { canEditDancadorFromOrganizador } from '../../utils/dancadorLauncher';
import { useTerminologyContext } from '../TerminologyContext';
import { useViewSimulator } from '../../context/ViewSimulatorContext';
import { useTranslation } from '../LanguageContext';

/**
 * Pupitre partagé d'un morceau du Répertoire (Adhérent & Mestria).
 * Applique strictement la règle Zéro tiroir vide et la cascade par défaut (Vidéos > Supports > S'entraîner).
 */
export default function RepertoirePupitrePanel({
  piece = null,
  mode = 'member',
  groupId = null,
  profileData = null,
  trainings = [],
  aisanceMap = {},
  signalsCatalog = [],
  sequenceurUrl = undefined,
  pupitreMetaBadgesSlot = null,
  pupitreHeaderActionsSlot = null,
  supportsExtraActionsSlot = null,
  onOpenLyrics,
  onOpenToadaReveal,
  onOpenTablature,
  onOpenSignals,
  onOpenCulture
}) {
  const { t } = useTranslation();
  const { hasDanceSection } = useTerminologyContext();
  const { isSimulating } = useViewSimulator();
  const canEditDancador = canEditDancadorFromOrganizador({
    profileData,
    isMestre: mode === 'mestre',
    isSimulated: Boolean(isSimulating || profileData?.isSimulated)
  });

  const summary = useMemo(
    () =>
      computePieceResourceSummary(piece, {
        trainings,
        mode,
        hasExtraSupports: Boolean(supportsExtraActionsSlot),
        canCreateChoreo: Boolean(canEditDancador && hasDanceSection)
      }),
    [piece, trainings, mode, supportsExtraActionsSlot, canEditDancador, hasDanceSection]
  );

  // Mémorisation de l'interaction utilisateur liée à l'ID du morceau courant (zéro setState dans un effet)
  const [drawerSelection, setDrawerSelection] = useState({ pieceId: null, drawer: null });

  const availableKeys = useMemo(() => {
    const keys = [];
    if (summary.hasSupports) keys.push('supports');
    if (summary.hasTrain) keys.push('train');
    if (summary.hasVideos) keys.push('videos');
    return keys;
  }, [summary.hasSupports, summary.hasTrain, summary.hasVideos]);

  const activeDrawer =
    piece &&
    drawerSelection.pieceId === piece.id &&
    (drawerSelection.drawer === null || availableKeys.includes(drawerSelection.drawer))
      ? drawerSelection.drawer
      : summary.defaultDrawer;

  if (!piece) {
    return (
      <CordelCard
        variant="default"
        useExtremeBorder={true}
        className="p-8 text-center border-2 border-encre-noire text-xs font-bold text-cordel-master-dark/70"
      >
        {t('repertoire.selectPiecePrompt')}
      </CordelCard>
    );
  }

  const displayTitle = extractPieceDisplayTitle(piece, t('repertoire.untitledPiece'));
  const summaries = buildDrawerSummaries(summary, t);
  const toggleDrawer = (drawerKey) => {
    setDrawerSelection({
      pieceId: piece.id,
      drawer: activeDrawer === drawerKey ? null : drawerKey
    });
  };

  return (
    <CordelCard
      id={`piece-pupitre-${piece.id}`}
      variant="default"
      useExtremeBorder={true}
      className="p-0 overflow-hidden flex flex-col text-left border-2 border-encre-noire bg-cordel-bg-light"
    >
      <PupitrePieceHeader
        piece={piece}
        displayTitle={displayTitle}
        pupitreMetaBadgesSlot={pupitreMetaBadgesSlot}
        pupitreHeaderActionsSlot={pupitreHeaderActionsSlot}
      />

      {/* Accordéon exclusif à 3 tiroirs (ordre fixe : Supports -> S'entraîner -> Vidéos) */}
      {availableKeys.length > 0 && (
        <div className="flex flex-col divide-y-2 divide-dashed divide-cordel-master-dark/20">
          {summary.hasSupports && (
            <PupitreDrawerSection
              title={t('repertoire.drawerSupportsTitle')}
              icon={<XiloBook size={15} className="text-cordel-wood" />}
              hint={summaries.supports}
              isOpen={activeDrawer === 'supports'}
              onToggle={() => toggleDrawer('supports')}
            >
              <PupitreSupportsDrawer
                key={piece.id}
                piece={piece}
                resourceSummary={summary}
                mode={mode}
                groupId={groupId}
                profileData={profileData}
                signalsCatalog={signalsCatalog}
                onOpenLyrics={onOpenLyrics}
                onOpenTablature={onOpenTablature}
                onOpenSignals={onOpenSignals}
                onOpenCulture={onOpenCulture}
                supportsExtraActionsSlot={supportsExtraActionsSlot}
              />
            </PupitreDrawerSection>
          )}

          {summary.hasTrain && (
            <PupitreDrawerSection
              title={t('repertoire.drawerTrainTitle')}
              icon={<XiloSparkles size={15} className="text-[var(--color-cordel-vert)]" />}
              hint={summaries.train}
              isOpen={activeDrawer === 'train'}
              onToggle={() => toggleDrawer('train')}
            >
              <PupitreTrainDrawer
                piece={piece}
                resourceSummary={summary}
                mode={mode}
                groupId={groupId}
                profileData={profileData}
                aisanceMap={aisanceMap}
                sequenceurUrl={sequenceurUrl}
                onOpenToadaReveal={onOpenToadaReveal}
              />
            </PupitreDrawerSection>
          )}

          {summary.hasVideos && (
            <PupitreDrawerSection
              title={t('repertoire.drawerVideosTitle')}
              icon={<XiloTimeline size={15} className="text-[var(--color-cordel-ocre)]" />}
              hint={summaries.videos}
              isOpen={activeDrawer === 'videos'}
              onToggle={() => toggleDrawer('videos')}
            >
              <PupitreVideosDrawer
                key={piece.id}
                videos={piece.videos}
                defaultVideoUrl={piece.videoUrl || piece.activeVideoUrl || piece.youtubeUrl}
                userInstrument={profileData?.instrumentPrincipal || profileData?.instrument || ''}
              />
            </PupitreDrawerSection>
          )}
        </div>
      )}
    </CordelCard>
  );
}
