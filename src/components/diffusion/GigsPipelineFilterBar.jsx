import React from 'react';
import { GIG_STATUSES } from '../../config/gigStatuses';
import { DEFAULT_GIG_SEASON_FILTER, getGigSeasonOptionValue } from '../../utils/gigSeasonFilterUtils';

/**
 * Barre d'actions du pipeline : commutateur de vue (Étapes / Tableau), filtre par saison et filtre par étape.
 */
export default function GigsPipelineFilterBar({
  viewMode,
  onChangeViewMode,
  filterStatus,
  onChangeFilter,
  seasonFilter = DEFAULT_GIG_SEASON_FILTER,
  onChangeSeasonFilter,
  seasonOptions = null,
  t
}) {
  const viewButtonClass = (mode) => `px-3 py-1 text-xs font-bold uppercase cursor-pointer transition-all ${
    viewMode === mode ? 'bg-cordel-wood text-white' : 'text-stone-700 hover:bg-stone-50'
  }`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-stone-100 border border-stone-200 rounded w-full">
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold uppercase text-stone-600">{t('diffusion.displayModeLabel')}</span>
        <div className="flex rounded border border-stone-300 overflow-hidden bg-white">
          <button type="button" onClick={() => onChangeViewMode('kanban')} className={viewButtonClass('kanban')}>
            📊 {t('diffusion.viewSteps')}
          </button>
          <button type="button" onClick={() => onChangeViewMode('table')} className={viewButtonClass('table')}>
            📋 {t('diffusion.viewTable')}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {onChangeSeasonFilter && seasonOptions && (
          <div data-tour="gigs-season-filter" className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase text-stone-600">{t('diffusion.seasonFilter.label')}</span>
            <select
              data-testid="gigs-season-filter"
              value={seasonFilter}
              onChange={(e) => onChangeSeasonFilter(e.target.value)}
              className="text-xs font-bold px-2.5 py-1 border border-stone-300 rounded bg-white cursor-pointer"
            >
              <option value="active_and_upcoming">{t('diffusion.seasonFilter.activeAndUpcoming')}</option>
              <option value="current_only">{t('diffusion.seasonFilter.currentOnly', { season: seasonOptions.currentSeason })}</option>
              {(seasonOptions.specificSeasons || []).map((season) => (
                <option key={season} value={getGigSeasonOptionValue(season)}>
                  {t('diffusion.seasonFilter.seasonOption', { season })}
                </option>
              ))}
              <option value="all">{t('diffusion.seasonFilter.allHistory')}</option>
            </select>
          </div>
        )}

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase text-stone-600">{t('diffusion.filterByStep')}</span>
          <select
            value={filterStatus}
            onChange={(e) => onChangeFilter(e.target.value)}
            className="text-xs font-bold px-2.5 py-1 border border-stone-300 rounded bg-white cursor-pointer"
          >
            <option value="all">{t('diffusion.allSteps')}</option>
            {GIG_STATUSES.map((st) => (
              <option key={st.id} value={st.id}>{t(st.labelKey)}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
