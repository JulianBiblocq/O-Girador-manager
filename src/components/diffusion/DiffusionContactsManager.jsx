import React, { useState } from 'react';
import CordelButton from '../CordelButton';
import DiffusionContactsToolbar from './DiffusionContactsToolbar';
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
import { isToRelance } from '../../utils/diffusionUtils.js';
import { buildRelanceGigFromContact } from '../../utils/diffusionContactUtils';
import { exportDiffusionContactsCsv } from '../../utils/diffusionCsvUtils';
import { useTranslation } from '../LanguageContext';

export { isToRelance };

/**
 * Carnet de contacts CRM du Pôle Diffusion : sélection manuelle, voyants d'état,
 * planification par tranches, garde `mois_cible`, suivi Brevo et croisement `gigs_pipeline`.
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
  const [activeModal, setActiveModal] = useState(null);
  const [campaignOverride, setCampaignOverride] = useState(null);
  const [editingContact, setEditingContact] = useState(null);
  const [relanceContact, setRelanceContact] = useState(null);

  const { pipelineIndex, quickFilterCounts, filteredContacts, hasPendingCampaigns } = useDiffusionFilteredContacts({
    contacts: contactsData.contacts,
    gigs,
    searchQuery,
    filterType,
    quickFilter
  });
  const selection = useDiffusionSelection(contactsData.contacts, filteredContacts);

  const openForm = (contact = null) => {
    if (readOnly) return;
    setEditingContact(contact);
    setActiveModal('form');
  };

  const handleSubmit = async (form) => {
    if (await contactsData.saveContact(form, editingContact)) setActiveModal(null);
  };

  const handleExportCsv = () => {
    if (filteredContacts.length === 0) return;
    exportDiffusionContactsCsv(filteredContacts, associationSettings?.nom || groupId, t);
    showFeedback(t('diffusion.crm.exportCsvSuccess', { count: filteredContacts.length }), 'success');
  };

  const handleBulkAction = async (actionKey) => {
    const ok = await scheduleActions.applyBulkAction(Array.from(selection.selectedIds), actionKey);
    if (ok) selection.clearSelection();
    return ok;
  };

  const handleWavePlanCompleted = (res) => {
    selection.clearSelection();
    const toastKey = res?.mode === 'schedule' ? 'waveScheduleSuccessToast' : 'waveDraftsSuccessToast';
    showFeedback(t(`diffusion.crm.${toastKey}`, { lots: res?.lotsCount || 0, total: res?.totalContacts || 0 }), 'success');
  };

  return (
    <div className="flex flex-col gap-4 text-left select-none">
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
        hasPendingCampaigns={hasPendingCampaigns}
        refreshingCampaigns={scheduleActions.refreshingCampaigns}
        readOnly={readOnly}
        onExportCsv={handleExportCsv}
        onOpenImport={() => setActiveModal('import')}
        onOpenOpenData={() => setActiveModal('opendata')}
        onOpenWaves={() => setActiveModal('wave')}
        onOpenBrevoSync={() => setActiveModal('brevoSync')}
        onOpenBrevoCampaign={() => { setCampaignOverride(null); setActiveModal('brevoCampaign'); }}
        onRefreshCampaignStatuses={() => scheduleActions.refreshCampaignStatuses(contactsData.contacts)}
        onClearSelection={selection.clearSelection}
        onApplyBulkAction={handleBulkAction}
        onAddContact={() => openForm()}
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
            onEdit={openForm}
            onDelete={contactsData.deleteContact}
            onCycleStatus={contactsData.cycleProspectStatus}
            onToggleBlocked={contactsData.toggleDoNotFollowUp}
            onClearSchedule={scheduleActions.clearContactSchedule}
            onRelance={(contact) => !readOnly && !contact.ne_pas_relancer && setRelanceContact(contact)}
            onNewGig={(contact) => !readOnly && onCreateGigFromContact && onCreateGigFromContact(contact)}
          />
        </div>
      ) : (
        <div data-tour="contacts-table" className="py-12 px-6 rounded-lg border border-dashed border-stone-300 bg-cordel-card-bg text-center flex flex-col items-center gap-3">
          <span className="text-3xl">📇</span>
          <p className="text-xs font-bold text-stone-700">{t('diffusion.emptyContactsNotice')}</p>
          {!readOnly && (
            <CordelButton type="button" variant="vert" onClick={() => openForm()} className="text-xs">
              {t('diffusion.btnAddFirstContact')}
            </CordelButton>
          )}
        </div>
      )}

      <DiffusionContactsModals
        groupId={groupId}
        associationSettings={associationSettings}
        contacts={contactsData.contacts}
        filteredContacts={filteredContacts}
        selectedContacts={selection.selectedContacts}
        gigs={gigs}
        readOnly={readOnly}
        saving={contactsData.saving}
        showFeedback={showFeedback}
        t={t}
        activeModal={activeModal}
        setActiveModal={setActiveModal}
        editingContact={editingContact}
        campaignOverride={campaignOverride}
        setCampaignOverride={setCampaignOverride}
        onSubmitForm={handleSubmit}
        onMarkContactsScheduled={scheduleActions.markContactsScheduled}
        onWavePlanCompleted={handleWavePlanCompleted}
      />

      {!readOnly && (
        <GigRelanceEmailModal
          isOpen={Boolean(relanceContact)}
          onClose={() => setRelanceContact(null)}
          gig={relanceContact ? buildRelanceGigFromContact(relanceContact, groupId) : null}
          groupId={groupId}
          associationSettings={associationSettings}
          onSuccess={() => showFeedback(t('diffusion.crm.relanceSent'), 'success')}
        />
      )}
    </div>
  );
}
