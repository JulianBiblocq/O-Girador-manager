// Tiroir 2 du pupitre Répertoire : S'entraîner en grille de cartes-miniatures Cordel.
import React from 'react';
import { XiloEyeOff, XiloDrum, XiloReverb, XiloSparkles } from '../XiloIcons';
import PupitreMiniCard from './PupitreMiniCard';
import PupitreTrainingMiniCards from './PupitreTrainingMiniCards';
import { ToadaRevealMiniPreview, BaqueMiniPreview, CantadorMiniPreview, DancadorMiniPreview } from './PupitreTrainPreviews';
import { extractBaquePreview, extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { resolveRepertoireVocalFlags } from '../../utils/repertoireCantadorUrl';
import { launchGlobalSequencer, launchCantador } from '../../utils/trainingLauncher';
import { launchDancador, canEditDancadorFromOrganizador } from '../../utils/dancadorLauncher';
import { getChoreoTitle } from '../../utils/dancadorChoreoNormalizer';
import { useViewSimulator } from '../../context/ViewSimulatorContext';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';

const BADGE_NEUTRAL =
  'text-[10px] font-black px-1.5 py-0.5 rounded border border-encre-noire/20 bg-cordel-bg text-encre-noire';

/**
 * Contenu du tiroir « S'entraîner » du pupitre partagé (Adhérent & Mestria).
 */
export default function PupitreTrainDrawer({
  piece,
  resourceSummary,
  mode = 'member',
  groupId = null,
  profileData = null,
  aisanceMap = {},
  sequenceurUrl = undefined,
  onOpenToadaReveal
}) {
  const { t } = useTranslation();
  const { hasDanceSection } = useTerminologyContext();
  const { isSimulating } = useViewSimulator();

  const isMestre = mode === 'mestre';
  const canEditDancador = canEditDancadorFromOrganizador({
    profileData,
    isMestre,
    isSimulated: Boolean(isSimulating || profileData?.isSimulated)
  });
  const hasLinkedChoreo = Boolean(
    resourceSummary?.hasChoreo &&
    (hasDanceSection || piece?.dancadorChoreoId || resourceSummary?.choreoId)
  );
  const showCreateChoreo = Boolean(piece && !hasLinkedChoreo && canEditDancador && hasDanceSection);

  if (!piece || (!resourceSummary?.hasTrain && !showCreateChoreo)) return null;

  const sequencerPresetId = piece.sequenceurId || piece.preset?.id || '';
  const hasSequencerCard = Boolean(resourceSummary.hasSequencer && sequencerPresetId);
  const baque = hasSequencerCard ? extractBaquePreview(piece) : null;
  const vocalFlags = resourceSummary.hasCantadorAction
    ? resolveRepertoireVocalFlags(piece, piece.activeToada || null, isMestre)
    : null;
  const choreoName = getChoreoTitle(
    piece.activeChoreography,
    extractPieceDisplayTitle(piece, t('repertoire.untitledPiece'))
  );
  const hasTrainings = resourceSummary.pieceTrainings.length > 0;
  const openDancador = (choreoId = undefined) =>
    launchDancador({
      choreoId,
      pieceId: piece.id,
      presetId: canEditDancador ? (sequencerPresetId || undefined) : undefined,
      groupId,
      mode: canEditDancador ? 'edit' : 'student'
    });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 text-left">
      {resourceSummary.hasToada && (
        <PupitreMiniCard
          icon={<XiloEyeOff size={15} />}
          title={t('repertoire.btnToadaReveal')}
          accent="ocre"
          mobileSubtitle={`${t('repertoire.cardToadaRevealRowRythme')} • ${t('repertoire.cardToadaRevealRowPuxador')} • ${t('repertoire.cardToadaRevealRowChoeur')}`}
          actionLabel={t('repertoire.cardActionToadaReveal')}
          titleAttr={t('repertoire.tooltipToadaReveal')}
          onClick={() => onOpenToadaReveal && onOpenToadaReveal(piece.activeToada, piece)}
        >
          <ToadaRevealMiniPreview
            rythmeLabel={t('repertoire.cardToadaRevealRowRythme')}
            puxadorLabel={t('repertoire.cardToadaRevealRowPuxador')}
            choeurLabel={t('repertoire.cardToadaRevealRowChoeur')}
          />
        </PupitreMiniCard>
      )}

      {hasSequencerCard && (
        <PupitreMiniCard
          icon={<XiloDrum size={15} />}
          title={t('repertoire.btnSequencerFull')}
          accent="wood"
          badge={baque.bpm ? <span className={BADGE_NEUTRAL}>{t('repertoire.tempoBpm', { bpm: baque.bpm })}</span> : null}
          mobileSubtitle={baque.instruments.length > 0 ? baque.instruments.join(' • ') : t('repertoire.cardBaqueAllTracks')}
          actionLabel={t('repertoire.cardActionOpenSequenciador')}
          isExternal={true}
          titleAttr={t('repertoire.tooltipListenSequencer')}
          onClick={() => launchGlobalSequencer(sequencerPresetId, { baseUrl: sequenceurUrl })}
        >
          <BaqueMiniPreview
            instruments={baque.instruments}
            fallbackLabel={t('repertoire.cardBaqueAllTracks')}
          />
        </PupitreMiniCard>
      )}

      {hasTrainings && (
        <PupitreTrainingMiniCards
          trainings={resourceSummary.pieceTrainings}
          aisanceMap={aisanceMap}
          profileData={profileData}
          sequenceurUrl={sequenceurUrl}
          isMestre={isMestre}
        />
      )}

      {resourceSummary.hasCantadorAction && (
        <PupitreMiniCard
          icon={<XiloReverb size={15} />}
          title={t('repertoire.openCantador')}
          accent="ocre"
          mobileSubtitle={t('repertoire.cardCantadorPreviewSub')}
          actionLabel={t('repertoire.cardActionOpenCantador')}
          isExternal={true}
          titleAttr={isMestre ? t('repertoire.tooltipVocalLab') : t('repertoire.tooltipTrainInCantador')}
          onClick={() =>
            launchCantador({
              songId: vocalFlags.songId,
              toadaId: vocalFlags.toadaId || undefined,
              mode: vocalFlags.mode,
              groupId
            })
          }
        >
          <CantadorMiniPreview
            voicesLabel={t('repertoire.cardCantadorVoices')}
            subtitleLabel={t('repertoire.cardCantadorPreviewSub')}
          />
        </PupitreMiniCard>
      )}

      {hasLinkedChoreo && (
        <PupitreMiniCard
          icon={<XiloSparkles size={15} />}
          title={t('repertoire.btnDancadorShort')}
          accent="wood"
          mobileSubtitle={choreoName}
          actionLabel={t('repertoire.cardActionOpenDancador')}
          isExternal={true}
          titleAttr={t('repertoire.tooltipDancador')}
          onClick={() => openDancador(resourceSummary.choreoId)}
        >
          <DancadorMiniPreview
            choreoName={choreoName}
            subtitleLabel={t('repertoire.cardDancadorPreviewSub')}
          />
        </PupitreMiniCard>
      )}

      {showCreateChoreo && (
        <div className="col-span-full flex justify-start pt-1">
          <button
            type="button"
            title={t('repertoire.tooltipCreateDancadorChoreo')}
            onClick={() => openDancador()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-dashed border-encre-noire/40 bg-cordel-bg/70 hover:bg-cordel-hover text-cordel-wood hover:text-encre-noire text-[11px] font-bold transition-colors cursor-pointer select-none"
          >
            <XiloSparkles size={13} />
            <span>{t('repertoire.btnCreateDancadorChoreo')}</span>
            <span className="text-[10px] opacity-65">↗</span>
          </button>
        </div>
      )}
    </div>
  );
}
