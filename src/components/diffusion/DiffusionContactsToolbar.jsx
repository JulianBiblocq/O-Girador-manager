import React from 'react';
import CordelButton from '../CordelButton';
import DiffusionSelectionActionBar from './DiffusionSelectionActionBar';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_CONTACT_TYPES, PROSPECT_QUICK_FILTERS } from './diffusionUiTokens';

const ACTIVE_CHIP_CLASS = {
  due_this_month: 'bg-[var(--color-cordel-ocre)] text-white border-[var(--color-cordel-ocre)]',
  scheduled: 'bg-[var(--color-cordel-ocre)] text-white border-[var(--color-cordel-ocre)]',
  relances_dues: 'bg-[var(--color-cordel-ocre)] text-white border-[var(--color-cordel-ocre)]',
  blocked: 'bg-[var(--color-cordel-rouge)] text-white border-[var(--color-cordel-rouge)]',
  booked: 'bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]',
  interested_n1: 'bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]',
  direct_only: 'bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]',
  all: 'bg-[var(--encre-noire)] text-white border-[var(--encre-noire)]'
};

/**
 * Barre de filtres et d'actions du carnet CRM Diffusion :
 * recherche texte, filtres rapides (dont « Programmés »), actualisation Brevo et sélection groupée.
 */
export default function DiffusionContactsToolbar({
  searchQuery,
  onSearchChange,
  filterType,
  onFilterTypeChange,
  quickFilter = 'all',
  onQuickFilterChange,
  quickFilterCounts = {},
  filteredCount = 0,
  selectedCount = 0,
  followUpDueCount = 0,
  hasPendingCampaigns = false,
  refreshingCampaigns = false,
  readOnly = false,
  onExportCsv,
  onOpenImport,
  onOpenOpenData,
  onOpenWaves,
  onOpenFollowUpDueWave,
  onOpenAutomationSettings,
  onOpenBrevoSync,
  onOpenBrevoCampaign,
  onRefreshCampaignStatuses,
  onClearSelection,
  onApplyBulkAction,
  onAddContact
}) {
  const { t } = useTranslation();
  const secondaryBtnClass = 'px-2.5 py-1.5 text-[11px] font-extrabold uppercase rounded border border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)] hover:border-encre-noire cursor-pointer disabled:opacity-50 flex items-center gap-1';

  return (
    <div data-tour="contacts-filter-bar" className="flex flex-col gap-3 bg-stone-50 p-3.5 rounded-lg border border-stone-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('diffusion.searchContactsPlaceholder')}
            className={`${DIFFUSION_INPUT_CLASS} !w-full sm:!w-64 font-bold`}
          />
          <select
            value={filterType}
            onChange={(e) => onFilterTypeChange(e.target.value)}
            className={`${DIFFUSION_INPUT_CLASS} !w-auto font-bold`}
          >
            <option value="all">{t('diffusion.filterAllContactTypes')}</option>
            {DIFFUSION_CONTACT_TYPES.map((type) => (
              <option key={type} value={type}>{t(`diffusion.crm.types.${type}`)}</option>
            ))}
          </select>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onExportCsv} disabled={filteredCount === 0} className={secondaryBtnClass} title={t('diffusion.crm.exportCsvHint')}>
              <span>📥</span>
              <span>{t('diffusion.crm.btnExportCsv')}</span>
            </button>
            <button type="button" onClick={onOpenImport} className={secondaryBtnClass} title={t('diffusion.crm.importCsvHint')}>
              <span>📤</span>
              <span>{t('diffusion.crm.btnImportCsv')}</span>
            </button>
            <button type="button" onClick={onOpenOpenData} className={secondaryBtnClass} title={t('diffusion.crm.openDataHint')}>
              <span>🏛️</span>
              <span>{t('diffusion.crm.btnOpenData')}</span>
            </button>
            <button type="button" onClick={onOpenWaves} disabled={filteredCount === 0 && selectedCount === 0} className="px-2.5 py-1.5 text-[11px] font-extrabold uppercase rounded border border-[var(--color-cordel-vert)] bg-cordel-card-bg text-[var(--color-cordel-vert)] hover:bg-emerald-50 cursor-pointer disabled:opacity-50 flex items-center gap-1" title={t('diffusion.crm.prepareWavesHint')}>
              <span>📦</span>
              <span>{selectedCount > 0 ? t('diffusion.crm.btnPrepareWavesSelected', { count: selectedCount }) : t('diffusion.crm.btnPrepareWaves')}</span>
            </button>
            {followUpDueCount > 0 && onOpenFollowUpDueWave && (
              <button
                type="button"
                onClick={onOpenFollowUpDueWave}
                className="px-2.5 py-1.5 text-[11px] font-extrabold uppercase rounded border border-[var(--color-cordel-ocre)] bg-[var(--color-cordel-ocre)] text-white hover:brightness-95 cursor-pointer flex items-center gap-1 shadow-xs"
                title={t('diffusion.crm.followUpDueBtnHint')}
              >
                <span>🔔</span>
                <span>{t('diffusion.crm.btnFollowUpDue', { count: followUpDueCount })}</span>
              </button>
            )}
            {onOpenAutomationSettings && (
              <button type="button" onClick={onOpenAutomationSettings} className={secondaryBtnClass} title={t('diffusion.crm.automationSettingsHint')}>
                <span>⚙️</span>
                <span>{t('diffusion.crm.btnAutomationSettings')}</span>
              </button>
            )}
            {hasPendingCampaigns && onRefreshCampaignStatuses && (
              <button
                type="button"
                onClick={onRefreshCampaignStatuses}
                disabled={refreshingCampaigns}
                className="px-2.5 py-1.5 text-[11px] font-extrabold uppercase rounded border border-[var(--color-cordel-ocre)] bg-amber-50 text-[var(--color-cordel-ocre)] hover:brightness-95 cursor-pointer disabled:opacity-50 flex items-center gap-1"
                title={t('diffusion.crm.refreshCampaignsHint')}
              >
                <span>🔄</span>
                <span>{refreshingCampaigns ? t('diffusion.crm.refreshCampaignsLoading') : t('diffusion.crm.btnRefreshCampaigns')}</span>
              </button>
            )}
            <button type="button" onClick={onOpenBrevoSync} className="px-2.5 py-1.5 text-[11px] font-extrabold uppercase rounded border border-[var(--color-cordel-ocre)] bg-amber-50 text-amber-950 hover:brightness-95 cursor-pointer flex items-center gap-1" title={t('diffusion.crm.brevoSyncHint')}>
              <span>⚡</span>
              <span>{t('diffusion.crm.btnBrevoSync')}</span>
            </button>
            <button type="button" onClick={onOpenBrevoCampaign} className="px-2.5 py-1.5 text-[11px] font-extrabold uppercase rounded border border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)] hover:brightness-95 cursor-pointer flex items-center gap-1" title={t('diffusion.crm.brevoCampaignHint')}>
              <span>✉️</span>
              <span>{t('diffusion.crm.btnBrevoCampaign')}</span>
            </button>
            <CordelButton type="button" variant="vert" data-tour="contacts-add-button" onClick={onAddContact} className="text-xs font-extrabold flex items-center gap-1.5">
              <span>{t('diffusion.btnAddContact')}</span>
            </CordelButton>
          </div>
        )}
      </div>

      {onQuickFilterChange && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-200">
          {PROSPECT_QUICK_FILTERS.map((key) => {
            const isActive = quickFilter === key;
            const count = quickFilterCounts[key] ?? 0;
            const cls = isActive ? ACTIVE_CHIP_CLASS[key] : 'bg-cordel-card-bg text-stone-700 border-stone-300 hover:border-stone-500';
            return (
              <button
                key={key}
                type="button"
                onClick={() => onQuickFilterChange(key)}
                className={`px-2.5 py-1 text-[10px] font-extrabold uppercase rounded-full border cursor-pointer transition-colors ${cls}`}
              >
                {t(`diffusion.crm.quickFilters.${key}`)} ({count})
              </button>
            );
          })}
        </div>
      )}

      {!readOnly && (
        <DiffusionSelectionActionBar
          selectedCount={selectedCount}
          onClearSelection={onClearSelection}
          onOpenWaves={onOpenWaves}
          onApplyBulkAction={onApplyBulkAction}
        />
      )}
    </div>
  );
}
