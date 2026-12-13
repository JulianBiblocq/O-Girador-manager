import React from 'react';
import CordelCard from '../CordelCard';
import { GIG_STATUSES } from '../../config/gigStatuses';
import { matchesGigStatus, formatGigDate } from '../../utils/diffusionUtils';
import { useTranslation } from '../LanguageContext';

/**
 * Vue Tableau des dossiers du Pipeline Diffusion (extraite de `GigsPipelineBoardView.jsx`).
 */
export default function GigsPipelineTableView({ filteredGigs, saving, readOnly, onOpenDetails, onOpenEdit, onDelete, formatMoney }) {
  const { t, locale } = useTranslation();
  const headCell = 'text-[9px] font-extrabold uppercase tracking-wider text-cordel-wood';

  return (
    <CordelCard variant="default" useExtremeBorder={false} className="p-4 bg-cordel-bg w-full">
      <div className="flex flex-col gap-2 overflow-x-auto w-full max-w-full">
        <div className={`grid grid-cols-12 gap-2 ${headCell} border-b border-dashed border-cordel-master-dark/15 pb-2 min-w-[700px] px-1`}>
          <div className="col-span-3 text-left">{t('diffusion.board.colEvent')}</div>
          <div className="col-span-2 text-left">{t('diffusion.board.colDatePlace')}</div>
          <div className="col-span-2 text-right">{t('diffusion.board.colBudget', { currency: formatMoney.symbol })}</div>
          <div className="col-span-2 text-center">{t('diffusion.board.colStatus')}</div>
          <div className="col-span-2 text-left">{t('diffusion.board.colFollowUp')}</div>
          <div className="col-span-1 text-center">{t('diffusion.board.colActions')}</div>
        </div>

        <div className="flex flex-col gap-1.5 min-w-[700px] max-h-[500px] overflow-y-auto pr-1">
          {filteredGigs.map((gig) => {
            const statusObj = GIG_STATUSES.find((s) => matchesGigStatus(gig.status, s.id)) || GIG_STATUSES[0];
            return (
              <div key={gig.id} className="grid grid-cols-12 gap-2 items-center text-xs border-b border-dashed border-stone-200 py-2 px-1 hover:bg-stone-50/80 rounded">
                <div className="col-span-3 text-left flex flex-col">
                  <span className="font-bold text-[var(--encre-noire)]">{gig.eventName}</span>
                  {gig.organizer && <span className="text-[10px] text-stone-500">🏢 {gig.organizer}</span>}
                </div>
                <div className="col-span-2 text-left text-[11px]">
                  <div>📅 {formatGigDate(gig.date, locale) || '-'}</div>
                  <div className="text-[10px] text-stone-500 truncate">{gig.location}</div>
                </div>
                <div className="col-span-2 text-right font-mono font-bold">{formatMoney.format(gig.amount)}</div>
                <div className="col-span-2 flex justify-center">
                  <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded border ${statusObj.color}`}>{t(statusObj.labelKey)}</span>
                </div>
                <div className="col-span-2 text-left font-mono text-[11px] text-[var(--color-cordel-ocre)] font-semibold">
                  {gig.nextRelanceDate ? `⏰ ${formatGigDate(gig.nextRelanceDate, locale)}` : '-'}
                </div>
                <div className="col-span-1 flex items-center justify-center gap-1.5">
                  <button type="button" onClick={() => onOpenDetails(gig)} className="font-bold text-xs cursor-pointer" title={t('diffusion.board.viewDetails')}>🔍</button>
                  {!readOnly && onOpenEdit && (
                    <button type="button" onClick={() => onOpenEdit(gig)} disabled={saving} className="font-bold text-xs cursor-pointer" title={t('diffusion.board.edit')}>✏️</button>
                  )}
                  {!readOnly && onDelete && (
                    <button type="button" onClick={() => onDelete(gig.id, gig.eventName)} disabled={saving} className="text-[var(--color-cordel-rouge)] font-bold text-xs cursor-pointer" title={t('diffusion.board.delete')}>🗑️</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </CordelCard>
  );
}
