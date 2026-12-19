import React, { useState } from 'react';
import CordelButton from '../CordelButton';
import DiffusionContactsToolbar from './DiffusionContactsToolbar';
import DiffusionAnalyticsStrip from './DiffusionAnalyticsStrip';
import DiffusionContactsTable from './DiffusionContactsTable';
import DiffusionContactsModals from './DiffusionContactsModals';
import GigRelanceEmailModal from './GigRelanceEmailModal';
import EmailStatusBanner from './EmailStatusBanner';
import useConfirm from '../../hooks/useConfirm';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { useDiffusionContactsData } from '../../hooks/useDiffusionContactsData';
import { useDiffusionFilteredContacts } from '../../hooks/useDiffusionFilteredContacts';
import { useDiffusionSelection } from '../../hooks/useDiffusionSelection';
import { useDiffusionScheduleActions } from '../../hooks/useDiffusionScheduleActions';
import { useDiffusionContactsOrchestrator } from '../../hooks/useDiffusionContactsOrchestrator';
import { isToRelance } from '../../utils/diffusionUtils.js';
import { buildRelanceGigFromContact } from '../../utils/diffusionContactUtils';
import { useTranslation } from '../LanguageContext';

export { isToRelance };

/**
 * Carnet de contacts CRM du Pôle Diffusion : suivi analytique Brevo, relances prêtes,
 * sélection manuelle, voyants d'état, planification par tranches et croisement `gigs_pipeline`.
 */
export default function DiffusionContactsManager({
  groupId,
  associationSettings = {},
  gigs = [],
  readOnly = false,
  onCreateGigFromContact
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { feedback, showFeedback } = useFeedbackBanner(5000);
  const contactsData = useDiffusionContactsData({ groupId, readOnly, confirm, showFeedback, t });
  const scheduleActions = useDiffusionScheduleActions({ groupId, readOnly, showFeedback, t });

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [quickFilter, setQuickFilter] = useState('all');

  const { pipelineIndex, quickFilterCounts, filteredContacts, hasPendingCampaigns } = useDiffusionFilteredContacts({
    contacts: contactsData.contacts,
    gigs,
    searchQuery,
    filterType,
    quickFilter
  });
  const selection = useDiffusionSelection(contactsData.contacts, filteredContacts);
  const ui = useDiffusionContactsOrchestrator({
    groupId,
    associationSettings,
    contacts: contactsData.contacts,
    filteredContacts,
    gigs,
    readOnly,
    selection,
    contactsData,
    scheduleActions,
    showFeedback,
    t
  });

  const handleSyncReports = () => scheduleActions.refreshCampaignStatuses(contactsData.contacts, ui.effectiveSettings);

  return (
    <div className="flex flex-col gap-4 text-left select-none">
      <DiffusionAnalyticsStrip
        summary={ui.effectiveSettings.diffusionBrevoSummary}
        readOnly={readOnly}
        refreshing={scheduleActions.refreshingCampaigns}
        onSyncReports={handleSyncReports}
      />

      <DiffusionContactsToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterType={filterType}
        onFilterTypeChange={setFilterType}
        quickFilter={quickFilter}
        onQuickFilterChange={setQuickFilter}
        quickFilterCounts={quickFilterCounts}
        filteredCount={filteredContacts.length}
        selectedCount={selection.selectedCount}
        followUpDueCount={ui.followUpDueContacts.length}
        hasPendingCampaigns={hasPendingCampaigns}
        refreshingCampaigns={scheduleActions.refreshingCampaigns}
        readOnly={readOnly}
        onExportCsv={ui.handleExportCsv}
        onOpenImport={() => ui.setActiveModal('import')}
        onOpenMboxImport={ui.openMboxImport}
        onOpenOpenData={() => ui.setActiveModal('opendata')}
        onOpenWaves={() => { ui.setWavePreset(null); ui.setActiveModal('wave'); }}
        onOpenFollowUpDueWave={ui.handleOpenFollowUpDueWave}
        onOpenAutomationSettings={() => ui.setActiveModal('automationSettings')}
        onOpenBrevoSync={() => ui.setActiveModal('brevoSync')}
        onOpenBrevoCampaign={() => { ui.setCampaignOverride(null); ui.setActiveModal('brevoCampaign'); }}
        onRefreshCampaignStatuses={handleSyncReports}
        onClearSelection={selection.clearSelection}
        onApplyBulkAction={ui.handleBulkAction}
        onAddContact={() => ui.openForm()}
      />

      <EmailStatusBanner feedback={feedback} />

      {contactsData.loading ? (
        <div className="py-12 text-center text-xs uppercase font-bold tracking-widest text-stone-400 animate-pulse">
          ⏳ {t('diffusion.crm.loading')}
        </div>
      ) : filteredContacts.length > 0 ? (
        <div data-tour="contacts-table">
          <DiffusionContactsTable
            contacts={filteredContacts}
            pipelineIndex={pipelineIndex}
            readOnly={readOnly}
            selectedIds={selection.selectedIds}
            allFilteredSelected={selection.allFilteredSelected}
            someFilteredSelected={selection.someFilteredSelected}
            onToggleSelect={selection.toggleOne}
            onToggleAllFiltered={selection.toggleAllFiltered}
            onEdit={ui.openForm}
            onDelete={contactsData.deleteContact}
            onCycleStatus={contactsData.cycleProspectStatus}
            onToggleBlocked={contactsData.toggleDoNotFollowUp}
            onClearSchedule={scheduleActions.clearContactSchedule}
            onMarkVerified={contactsData.markContactVerified}
            onRelance={(contact) => !readOnly && !contact.ne_pas_relancer && ui.setRelanceContact(contact)}
            onNewGig={(contact) => !readOnly && onCreateGigFromContact && onCreateGigFromContact(contact)}
          />
        </div>
      ) : (
        <div data-tour="contacts-table" className="py-12 px-6 rounded-lg border border-dashed border-stone-300 bg-cordel-card-bg text-center flex flex-col items-center gap-3">
          <span className="text-3xl">📇</span>
          <p className="text-xs font-bold text-stone-700">{t('diffusion.emptyContactsNotice')}</p>
          {!readOnly && (
            <CordelButton type="button" variant="vert" onClick={() => ui.openForm()} className="text-xs">
              {t('diffusion.btnAddFirstContact')}
            </CordelButton>
          )}
        </div>
      )}

      <DiffusionContactsModals
        groupId={groupId}
        associationSettings={ui.effectiveSettings}
        contacts={contactsData.contacts}
        filteredContacts={filteredContacts}
        selectedContacts={selection.selectedContacts}
        gigs={gigs}
        readOnly={readOnly}
        saving={contactsData.saving}
        showFeedback={showFeedback}
        t={t}
        activeModal={ui.activeModal}
        setActiveModal={ui.setActiveModal}
        wavePreset={ui.wavePreset}
        setWavePreset={ui.setWavePreset}
        editingContact={ui.editingContact}
        campaignOverride={ui.campaignOverride}
        setCampaignOverride={ui.setCampaignOverride}
        onSubmitForm={ui.handleSubmitForm}
        onMarkContactsScheduled={scheduleActions.markContactsScheduled}
        onWavePlanCompleted={ui.handleWavePlanCompleted}
        onAutomationSettingsSaved={ui.handleAutomationSettingsSaved}
      />

      {!readOnly && (
        <GigRelanceEmailModal
          isOpen={Boolean(ui.relanceContact)}
          onClose={() => ui.setRelanceContact(null)}
          gig={ui.relanceContact ? buildRelanceGigFromContact(ui.relanceContact, groupId) : null}
          groupId={groupId}
          associationSettings={ui.effectiveSettings}
          onSuccess={() => showFeedback(t('diffusion.crm.relanceSent'), 'success')}
        />
      )}
    </div>
  );
}
