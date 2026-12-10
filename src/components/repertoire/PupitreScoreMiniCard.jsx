// Carte-miniature autonome « Partition » pilotant ToadaScoreSheetModal (mode élève / créateur).
import React, { useState } from 'react';
import { XiloDocument } from '../XiloIcons';
import PupitreMiniCard from './PupitreMiniCard';
import { ScoreMiniPreview } from './PupitreSupportPreviews';
import ToadaScoreSheetModal from './ToadaScoreSheetModal';
import { resolveOfficialToadaMeta } from '../../utils/resolveOfficialToadaMeta';
import { formatOfficialTonality } from '../../utils/formatOfficialTonality';
import { resolveScoreCreatorMode } from '../../utils/vocal-score/scoreCreatorAccessHelper';
import { useTranslation } from '../LanguageContext';

/**
 * Résout la métrique et la tonalité vocale officielle depuis les données déjà en mémoire.
 */
function resolveScoreMeta(piece, locale) {
  const meta = resolveOfficialToadaMeta({ toadaDoc: piece.activeToada, piece });
  const tonality = meta?.officialTonality
    ? formatOfficialTonality(meta.officialTonality, locale)
    : '';
  const sigMatch = String(piece.activeToada?.rawTxtCode || '').match(/\[sig:([^\]]+)\]/i);
  const metric =
    piece.activeCantadorPack?.timeSignature ||
    piece.activeCantadorPack?.project?.timeSignature ||
    piece.activeToada?.signature ||
    piece.activeToada?.timeSignature ||
    sigMatch?.[1] ||
    piece.preset?.parsedData?.timeSig ||
    '';
  return { metric, tonality };
}

/**
 * Carte-miniature Cordel « Partition » avec aperçu double portée SVG et ouverture de la modale A4.
 */
export default function PupitreScoreMiniCard({
  piece,
  isMestre = false,
  groupId = null,
  profileData = null,
  signalsCatalog = [],
  userInstrument = ''
}) {
  const { t, locale } = useTranslation();
  const [scoreOpen, setScoreOpen] = useState(false);

  const scoreMeta = resolveScoreMeta(piece, locale);
  const resolvedUserInstrument =
    userInstrument || profileData?.instrumentPrincipal || profileData?.instrument || '';
  const isInstrumentalOnly =
    Boolean(piece?.hasPercussionScore) &&
    !piece?.activeToada &&
    !piece?.activeCantadorPack &&
    !piece?.cantadorToadaId;
  const pairLabel = t(
    isInstrumentalOnly ? 'repertoire.cardScoreInstrumentalLabel' : 'repertoire.cardScoreVoicePair'
  );
  const resolvedCreatorMode = resolveScoreCreatorMode({
    isCreatorContext: isMestre,
    profileData,
    canWrite: isMestre,
    creatorMode: isMestre
  });

  const mobileSubtitle =
    [scoreMeta.metric, scoreMeta.tonality].filter(Boolean).join(' • ') || pairLabel;

  return (
    <>
      <PupitreMiniCard
        icon={<XiloDocument size={15} />}
        title={t('repertoire.btnScoreSheet')}
        accent="wood"
        mobileSubtitle={mobileSubtitle}
        actionLabel={t('repertoire.cardActionScore')}
        titleAttr={t(
          resolvedCreatorMode
            ? 'repertoire.tooltipScoreSheet'
            : 'repertoire.tooltipScoreSheetStudent'
        )}
        onClick={() => setScoreOpen(true)}
      >
        <ScoreMiniPreview
          metric={scoreMeta.metric}
          tonality={scoreMeta.tonality}
          voicePairLabel={pairLabel}
        />
      </PupitreMiniCard>

      {scoreOpen && (
        <ToadaScoreSheetModal
          isOpen={scoreOpen}
          onClose={() => setScoreOpen(false)}
          piece={piece}
          toadaDoc={piece.activeToada || null}
          groupId={groupId}
          creatorMode={resolvedCreatorMode}
          signalsCatalog={signalsCatalog}
          userInstrument={resolvedUserInstrument}
          userProfile={profileData}
        />
      )}
    </>
  );
}
