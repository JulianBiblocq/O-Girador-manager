import React, { useRef, useEffect, useMemo } from 'react';
import ConductorMeasureSlot from './ConductorMeasureSlot';
import { buildCompactTimelineSegments } from '../../../utils/signalTimelineUtils';
import { useTranslation } from '../../LanguageContext';

/**
 * Frise chronologique compacte du Conducteur des signaux.
 * Regroupe les longues plages sans signal en tuiles de continuité cliquables.
 */
export default function ConductorTimeline({
  totalMeasures = 16,
  slotsByMeasure = {},
  userSlots = {},
  validationResults = null,
  currentPlayheadMeasure = null,
  onClickSlot,
  onSeekMeasure = null
}) {
  const { t } = useTranslation();
  const containerRef = useRef(null);

  const segments = useMemo(
    () => buildCompactTimelineSegments(totalMeasures, slotsByMeasure),
    [totalMeasures, slotsByMeasure]
  );

  const slotMeasures = Object.keys(slotsByMeasure || {});
  const placedCount = slotMeasures.filter((m) => Boolean(userSlots[m])).length;

  useEffect(() => {
    if (!currentPlayheadMeasure || !containerRef.current) return;
    const activeEl = containerRef.current.querySelector(`[data-measure="${currentPlayheadMeasure}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [currentPlayheadMeasure]);

  return (
    <div className="w-full flex flex-col gap-2 text-left">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark/70 flex items-center gap-1.5">
          <span>📜</span>
          <span>{t('pedagogy.reflex.friseChronologique')}{totalMeasures} {t('pedagogy.reflex.mesuresFermante')}</span>
        </span>
        <span className="px-2 py-0.5 rounded bg-[#fdfaf2] border border-encre-noire/30 text-[10px] font-black font-mono text-cordel-wood">
          {placedCount} / {slotMeasures.length}
        </span>
      </div>

      <div
        ref={containerRef}
        className="w-full overflow-x-auto p-3 bg-cordel-bg-light/90 border-2 border-encre-noire rounded-lg shadow-inner varal-scrollbar flex items-center gap-2 select-none"
      >
        {segments.map((seg) => {
          if (seg.type === 'gap') {
            const isGapPlaying = Boolean(
              currentPlayheadMeasure && currentPlayheadMeasure >= seg.startMeasure && currentPlayheadMeasure <= seg.endMeasure
            );
            return (
              <button
                key={`gap-${seg.startMeasure}-${seg.endMeasure}`}
                type="button"
                onClick={() => onSeekMeasure && onSeekMeasure(seg.startMeasure)}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-[100px] h-20 px-3 py-1.5 rounded-lg border border-dashed shrink-0 cursor-pointer ${
                  isGapPlaying
                    ? 'bg-amber-100 border-amber-500 text-amber-950'
                    : 'bg-[#fdfaf2]/80 border-cordel-master-dark/25 text-encre-noire/65 hover:bg-amber-50/70'
                }`}
              >
                <span className="text-[10px] font-mono font-black text-cordel-wood">M{seg.startMeasure} → M{seg.endMeasure}</span>
                <span className="text-[9px] font-bold opacity-80">{t('pedagogy.reflex.continuousBaque')}</span>
                <span className="text-[9px] font-mono opacity-65">{t('pedagogy.reflex.measuresShort', { count: seg.count })}</span>
              </button>
            );
          }

          const m = seg.measure;
          return (
            <div key={m} data-measure={m} className="shrink-0">
              <ConductorMeasureSlot
                measure={m}
                slot={seg.type === 'slot' ? seg.slot : null}
                assignedSignal={userSlots[m] || null}
                validation={validationResults ? validationResults[m] : null}
                isCurrentPlayhead={currentPlayheadMeasure === m}
                onClickSlot={onClickSlot}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
