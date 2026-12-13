import React from 'react';
import CordelCard from '../CordelCard';
import { normalizeGigStatus, toGigDateMs } from '../../utils/diffusionUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';

/**
 * Bandeau des 3 chiffres clés du pipeline Diffusion (montants formatés selon la devise de l'association).
 */
export default function GigsPipelineKpiStrip({ gigs = [], t, associationSettings }) {
  const money = useDiffusionMoney(associationSettings);
  const activeGigs = gigs.filter((g) => normalizeGigStatus(g.status) !== '7_annule');
  const totalActifs = activeGigs.length;
  const montantTotalEngage = activeGigs.reduce((sum, g) => sum + (parseFloat(g.amount) || 0), 0);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const relancesDuesCount = gigs.filter((g) => {
    const relanceMs = toGigDateMs(g.nextRelanceDate);
    return relanceMs > 0 && relanceMs <= startOfToday.getTime() && !['6_paye', '7_annule'].includes(normalizeGigStatus(g.status));
  }).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
      <CordelCard variant="default" useExtremeBorder={false} className="p-3.5 bg-cordel-card-bg flex flex-col gap-1 border-2 border-stone-200">
        <span className="text-[10px] font-extrabold uppercase text-stone-500">{t('diffusion.metricActiveDossiers')}</span>
        <span className="text-lg font-black text-cordel-wood font-mono">
          {totalActifs === 1 ? t('diffusion.metricDossiersCount', { count: totalActifs }) : t('diffusion.metricDossiersCountPlural', { count: totalActifs })}
        </span>
      </CordelCard>

      <CordelCard variant="default" useExtremeBorder={false} className="p-3.5 bg-cordel-card-bg flex flex-col gap-1 border-2 border-[var(--color-cordel-vert)]">
        <span className="text-[10px] font-extrabold uppercase text-[var(--color-cordel-vert)]">{t('diffusion.metricCommittedAmount')}</span>
        <span className="text-lg font-black text-[var(--color-cordel-vert)] font-mono">{money.format(montantTotalEngage)}</span>
      </CordelCard>

      <CordelCard variant="default" useExtremeBorder={false} className="p-3.5 bg-cordel-card-bg flex flex-col gap-1 border-2 border-[var(--color-cordel-ocre)]">
        <span className="text-[10px] font-extrabold uppercase text-[var(--color-cordel-ocre)]">{t('diffusion.metricFollowUps')}</span>
        <span className="text-lg font-black text-[var(--color-cordel-ocre)] font-mono">
          {relancesDuesCount === 1 ? t('diffusion.metricFollowUpsCount', { count: relancesDuesCount }) : t('diffusion.metricFollowUpsCountPlural', { count: relancesDuesCount })}
        </span>
      </CordelCard>
    </div>
  );
}
