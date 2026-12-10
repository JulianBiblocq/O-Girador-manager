import React, { useState, useEffect, useMemo } from 'react';
import ReflexGameModal from './ReflexGameModal';
import SignalTimelineModal from './SignalTimelineModal';
import { subscribeUserReflexes, subscribeUserConducteurs } from '../../services/aisanceService';
import { resolvePieceSignalsMeta } from '../../utils/reflexTrackGuard';
import { useTranslation } from '../LanguageContext';

/**
 * Barre compacte des défis de direction musicale pour un morceau (<= 135 lignes).
 * N'affiche « Défi Réflexe Temps 1 » que si audio + pistes décompressées + >= 1 signal interactif non-cueOnly.
 * Affiche « Conducteur des Signaux » dès qu'au moins un signal est résolu sur le morceau.
 */
export default function PieceDirectionChallengesBar({
  piece,
  userId,
  groupId,
  profileData = null,
  mestreSignals = [],
  currentComfort = null,
  timelineValidated = false,
  onComfortPromoted = null,
  embedded = false,
  layout = 'bar',
  topAction = null
}) {
  const { t } = useTranslation();
  const [isReflexOpen, setIsReflexOpen] = useState(false);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const [reflexesData, setReflexesData] = useState({});
  const [conducteursData, setConducteursData] = useState({});
  const [localTimelineValid, setLocalTimelineValid] = useState(false);

  const effectiveUserId = userId || profileData?.uid || profileData?.id;
  const effectiveGroupId = groupId || profileData?.groupId;

  const { hasSignals, interactiveCount, canPlayReflex } = useMemo(
    () => resolvePieceSignalsMeta(piece),
    [piece]
  );

  useEffect(() => {
    if (!effectiveUserId || !hasSignals) return undefined;
    const unsubReflex = subscribeUserReflexes(effectiveUserId, setReflexesData);
    const unsubCond = subscribeUserConducteurs(effectiveUserId, setConducteursData);
    return () => {
      if (unsubReflex) unsubReflex();
      if (unsubCond) unsubCond();
    };
  }, [effectiveUserId, hasSignals]);

  const isCardLayout = layout === 'card';
  if (!piece || (!hasSignals && !isCardLayout)) return null;

  const pieceReflexEntries = Object.entries(reflexesData || {})
    .filter(([k, v]) => v && typeof v === 'object' && (v.pieceId === piece.id || k.startsWith(`${piece.id}_`)))
    .map(([, v]) => v);
  const bestDone = pieceReflexEntries.reduce((max, r) => Math.max(max, Number(r.score) || 0), 0);
  const totalCount = pieceReflexEntries[0]?.totalSignals || interactiveCount;

  const isTimelineDone = Boolean(
    timelineValidated || localTimelineValid || conducteursData?.[`${piece.id}_conductor`]?.perfectScore
  );

  const modals = hasSignals && (
    <>
      {isReflexOpen && (
        <ReflexGameModal
          isOpen={isReflexOpen} onClose={() => setIsReflexOpen(false)} piece={piece}
          profileData={profileData} groupId={effectiveGroupId} currentComfort={currentComfort}
          onComfortPromoted={onComfortPromoted}
        />
      )}
      {isTimelineOpen && (
        <SignalTimelineModal
          isOpen={isTimelineOpen} onClose={() => setIsTimelineOpen(false)} piece={piece}
          mestreSignals={mestreSignals} profileData={profileData} userId={effectiveUserId}
          groupId={effectiveGroupId} currentComfort={currentComfort} onComfortPromoted={onComfortPromoted}
          onValidated={() => setLocalTimelineValid(true)}
        />
      )}
    </>
  );

  if (isCardLayout) {
    return (
      <div className="flex flex-col flex-1 w-full gap-3">
        {hasSignals && (canPlayReflex || isTimelineDone) && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {canPlayReflex && (
              <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood bg-white px-2 py-0.5 rounded border border-[var(--color-cordel-ocre)]/40">
                🎯 {t('pedagogy.reflex.reflexCounterLabel', { done: bestDone, total: totalCount })}
              </span>
            )}
            {isTimelineDone && (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-[var(--color-cordel-vert)] text-white border border-encre-noire">
                📜 {t('pedagogy.reflex.timelineValidatedBadge')}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-3 flex flex-col gap-2 w-full">
          {topAction}
          {hasSignals && canPlayReflex && (
            <button
              type="button"
              onClick={() => setIsReflexOpen(true)}
              className="w-full py-2 px-3 rounded-lg text-xs font-black uppercase tracking-wider bg-cordel-wood text-white border-2 border-encre-noire hover:brightness-110 cursor-pointer transition-all shadow-xs"
            >
              ⚡ {t('pedagogy.reflex.btnReflexChallenge')}
            </button>
          )}
          {hasSignals && (
            <button
              type="button"
              onClick={() => setIsTimelineOpen(true)}
              className="w-full py-2 px-3 rounded-lg text-xs font-black uppercase tracking-wider bg-[var(--color-cordel-ocre)] text-white border-2 border-encre-noire hover:brightness-110 cursor-pointer transition-all shadow-xs"
            >
              🖐️ {t('pedagogy.reflex.btnSignalTimeline')}
            </button>
          )}
        </div>
        {modals}
      </div>
    );
  }

  const containerCls = embedded
    ? 'flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-encre-noire/20 text-left'
    : 'p-2.5 rounded bg-amber-50/85 border border-amber-300/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left';

  return (
    <div className={containerCls}>
      <div className="flex flex-wrap items-center gap-2">
        {canPlayReflex && (
          <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood bg-white px-2 py-0.5 rounded border border-amber-300">
            🎯 {t('pedagogy.reflex.reflexCounterLabel', { done: bestDone, total: totalCount })}
          </span>
        )}
        {isTimelineDone && (
          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-[var(--color-cordel-vert)] text-white border border-encre-noire">
            📜 {t('pedagogy.reflex.timelineValidatedBadge')}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {canPlayReflex && (
          <button
            type="button"
            onClick={() => setIsReflexOpen(true)}
            className="px-3 py-1.5 rounded-lg text-[11px] font-black uppercase bg-cordel-wood text-white border border-encre-noire hover:brightness-110 cursor-pointer transition-all"
          >
            ⚡ {t('pedagogy.reflex.btnReflexChallenge')}
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsTimelineOpen(true)}
          className="px-3 py-1.5 rounded-lg text-[11px] font-black uppercase bg-[var(--color-cordel-ocre)] text-white border border-encre-noire hover:brightness-110 cursor-pointer transition-all"
        >
          🖐️ {t('pedagogy.reflex.btnSignalTimeline')}
        </button>
      </div>
      {modals}
    </div>
  );
}
