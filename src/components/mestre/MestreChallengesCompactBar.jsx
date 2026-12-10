import React, { useState } from 'react';
import CordelCard from '../CordelCard';
import BlindTestTrialModal from '../pedagogy/BlindTestTrialModal';
import ReflexGameModal from '../pedagogy/ReflexGameModal';
import SignalTimelineModal from '../pedagogy/SignalTimelineModal';
import { useTranslation } from '../LanguageContext';

/**
 * Barre synthétique d'une seule ligne pour le Cockpit Pédagogique Mestre (< 130 lignes utiles).
 * Affiche les taux réels (🎧 Blind Tests, ⚡ Réflexes Temps 1, 🖐️ Conducteur Signaux, 🏆 Défis en direct)
 * avec « — » si aucune donnée réelle n'existe, et ouvre les modales d'essai en mode aperçu (isPreviewMode).
 */
export default function MestreChallengesCompactBar({
  metrics = {},
  pieces = [],
  mestreSignals = [],
  profileData = {},
  groupId = null
}) {
  const { t } = useTranslation();
  const [activeModal, setActiveModal] = useState(null);

  const eligiblePiece = pieces.find(
    (p) => (p.sinaisDoMestre?.length > 0 || p.activeSinaisDoMestre?.length > 0)
      && (p.activeAudioUrl || p.audioUrl)
      && (p.preset?.parsedData || p.parsedSequencerData)
  ) || pieces.find(
    (p) => (p.sinaisDoMestre?.length > 0 || p.activeSinaisDoMestre?.length > 0) && (p.activeAudioUrl || p.audioUrl)
  ) || pieces.find((p) => p.activeAudioUrl || p.audioUrl) || pieces[0] || null;

  const getBadgeStyle = (pct) => {
    if (pct === null || pct === undefined) {
      return 'bg-stone-100 text-encre-noire/60 border-encre-noire/20';
    }
    if (pct >= 75) return 'bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]/40';
    if (pct >= 50) return 'bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]/40';
    return 'bg-[var(--color-cordel-rouge)]/15 text-[var(--color-cordel-rouge)] border-[var(--color-cordel-rouge)]/40';
  };

  const livePlayed = metrics?.liveGames?.played || 0;
  const livePodiums = metrics?.liveGames?.podiums || 0;

  const items = [
    {
      id: 'blind_test',
      icon: '🎧',
      label: t('pedagogy.reflex.compactBarBlindTests'),
      pct: metrics?.blindTest?.pct ?? null,
      count: metrics?.blindTest?.count ?? 0,
      canTest: true
    },
    {
      id: 'reflex',
      icon: '⚡',
      label: t('pedagogy.reflex.compactBarReflexes'),
      pct: metrics?.reflex?.pct ?? null,
      count: metrics?.reflex?.count ?? 0,
      canTest: Boolean(eligiblePiece)
    },
    {
      id: 'timeline',
      icon: '🖐️',
      label: t('pedagogy.reflex.compactBarTimeline'),
      pct: metrics?.signals?.pct ?? null,
      count: metrics?.signals?.count ?? 0,
      canTest: Boolean(eligiblePiece)
    },
    {
      id: 'live_games',
      icon: '🏆',
      label: t('pedagogy.reflex.compactBarLiveGames'),
      pct: metrics?.liveGames?.pct ?? null,
      count: livePlayed,
      customValue: livePlayed > 0
        ? t('pedagogy.reflex.compactBarLiveSummary', { played: livePlayed, podiums: livePodiums })
        : '—',
      canTest: false
    }
  ];

  return (
    <>
      <CordelCard className="px-4 py-2.5 bg-[#fdfaf2] border-2 border-encre-noire shadow-[2px_2px_0px_0px_#181716] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm">🎯</span>
          <span className="text-[11px] font-black uppercase tracking-wider text-cordel-wood">
            {t('pedagogy.challengeResultsTitle')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {items.map((item) => {
            const displayValue = item.customValue !== undefined
              ? item.customValue
              : (item.pct !== null && item.pct !== undefined ? `${item.pct}%` : '—');
            return (
              <div
                key={item.id}
                className="flex items-center gap-2 px-2.5 py-1 bg-white border border-encre-noire/20 rounded shadow-2xs"
                title={t('pedagogy.reflex.compactBarSessionsTooltip', { count: item.count })}
              >
                <span className="text-xs font-black text-encre-noire flex items-center gap-1">
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${getBadgeStyle(item.pct)}`}>
                  {displayValue}
                </span>
                {item.canTest && (
                  <button
                    type="button"
                    onClick={() => setActiveModal(item.id)}
                    className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 bg-stone-50 hover:bg-amber-50 text-cordel-wood border border-cordel-wood/30 rounded cursor-pointer transition-all"
                  >
                    🎮 {t('pedagogy.reflex.compactBarTestBtn')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </CordelCard>

      {activeModal === 'blind_test' && (
        <BlindTestTrialModal isOpen onClose={() => setActiveModal(null)} pieces={pieces} isPreviewMode />
      )}
      {activeModal === 'reflex' && eligiblePiece && (
        <ReflexGameModal
          isOpen
          onClose={() => setActiveModal(null)}
          piece={eligiblePiece}
          presetData={eligiblePiece.preset?.parsedData || eligiblePiece.parsedSequencerData || null}
          profileData={profileData}
          groupId={groupId}
          isPreviewMode
        />
      )}
      {activeModal === 'timeline' && eligiblePiece && (
        <SignalTimelineModal
          isOpen
          onClose={() => setActiveModal(null)}
          piece={eligiblePiece}
          presetData={eligiblePiece.preset?.parsedData || eligiblePiece.parsedSequencerData || null}
          mestreSignals={mestreSignals}
          profileData={profileData}
          userId={profileData?.uid}
          groupId={groupId}
          isPreviewMode
        />
      )}
    </>
  );
}

