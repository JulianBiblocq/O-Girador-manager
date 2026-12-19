import React from 'react';
import GigsPipelineTableView from './GigsPipelineTableView';
import { GIG_STATUSES } from '../../config/gigStatuses';
import { matchesGigStatus, formatGigDate } from '../../utils/diffusionUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useTranslation } from '../LanguageContext';

/**
 * Vue Kanban (colonnes par étape) et Tableau des dossiers du Pipeline Diffusion.
 * Montants formatés selon la devise de l'association (EUR / BRL) et dates affichées de façon sûre.
 */
export default function GigsPipelineBoardView({
  gigs,
  filteredGigs,
  loading,
  error,
  saving,
  viewMode,
  filterStatus,
  associationSettings,
  onOpenDetails,
  onOpenEdit,
  onDelete,
  readOnly = false
}) {
  const { t, locale } = useTranslation();
  const money = useDiffusionMoney(associationSettings);

  if (loading) {
    return <div className="py-12 text-center text-xs font-bold animate-pulse text-stone-500 w-full">{t('diffusion.board.loading')}</div>;
  }

  if (error) {
    return <div className="py-12 text-center text-xs font-bold text-[var(--color-cordel-rouge)] w-full">{error}</div>;
  }

  if (filteredGigs.length === 0) {
    return (
      <div className="py-12 text-center text-xs italic text-stone-500 bg-cordel-card-bg p-6 rounded border border-dashed w-full" data-tour="gigs-kanban-board">
        {t('diffusion.emptyDossiersNotice')}
      </div>
    );
  }

  if (viewMode !== 'kanban') {
    return (
      <GigsPipelineTableView
        filteredGigs={filteredGigs}
        saving={saving}
        readOnly={readOnly}
        onOpenDetails={onOpenDetails}
        onOpenEdit={onOpenEdit}
        onDelete={onDelete}
        formatMoney={money}
      />
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-auto pb-4" data-tour="gigs-kanban-board">
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 min-w-[750px] w-full">
        {GIG_STATUSES.filter((st) => filterStatus === 'all' || filterStatus === st.id).map((statusObj) => {
          const sourceList = Array.isArray(filteredGigs) ? filteredGigs : (gigs || []);
          const statusGigs = sourceList.filter((g) => matchesGigStatus(g.status, statusObj.id));

          return (
            <div key={statusObj.id} className="flex flex-col gap-2 bg-stone-100/70 p-3 rounded-lg border border-stone-200 min-w-[220px]">
              <div className="flex items-center justify-between pb-2 border-b border-stone-300">
                <h4 className="text-[11px] font-extrabold uppercase text-stone-800">{t(statusObj.labelKey)}</h4>
                <span className="text-[10px] font-black font-mono px-2 py-0.5 rounded-full bg-stone-200 text-stone-800">{statusGigs.length}</span>
              </div>

              <div className="flex flex-col gap-2 min-h-[120px]">
                {statusGigs.length === 0 ? (
                  <div className="text-[10px] italic text-stone-400 py-6 text-center">{t('diffusion.board.noDossier')}</div>
                ) : (
                  statusGigs.map((gig) => (
                    <div
                      key={gig.id}
                      onClick={() => onOpenDetails(gig)}
                      className="bg-cordel-card-bg p-3 rounded border border-stone-300 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col gap-1.5 text-left border-l-4 border-l-cordel-wood"
                    >
                      <h5 className="text-xs font-black text-[var(--encre-noire)] leading-snug">{gig.eventName}</h5>
                      {gig.organizer && <span className="text-[10px] font-semibold text-stone-600">🏢 {gig.organizer}</span>}
                      <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1 border-t border-stone-100">
                        <span>📅 {formatGigDate(gig.date, locale) || t('diffusion.board.dateTbd')}</span>
                        <span className="font-mono font-extrabold text-cordel-wood">{money.format(gig.amount)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
