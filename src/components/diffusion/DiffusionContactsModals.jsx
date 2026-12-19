import React from 'react';
import DiffusionContactFormModal from './DiffusionContactFormModal';
import DiffusionContactsImportModal from './DiffusionContactsImportModal';
import DiffusionMboxImportModal from './DiffusionMboxImportModal';
import DiffusionOpenDataModal from './DiffusionOpenDataModal';
import DiffusionBrevoSyncModal from './DiffusionBrevoSyncModal';
import DiffusionBrevoCampaignModal from './DiffusionBrevoCampaignModal';
import DiffusionWaveDraftModal from './DiffusionWaveDraftModal';
import DiffusionAutomationSettingsModal from './DiffusionAutomationSettingsModal';

/**
 * Regroupe les modales opérationnelles du carnet CRM Diffusion (édition, import CSV,
 * annuaires publics, vagues de 60, synchro et campagne Brevo).
 */
export default function DiffusionContactsModals({
  groupId,
  associationSettings,
  contacts,
  filteredContacts,
  selectedContacts = [],
  gigs,
  readOnly,
  saving,
  activeModal,
  setActiveModal,
  wavePreset = null,
  setWavePreset,
  editingContact,
  campaignOverride,
  setCampaignOverride,
  onSubmitForm,
  onMarkContactsScheduled,
  onWavePlanCompleted,
  onAutomationSettingsSaved,
  showFeedback,
  t
}) {
  if (readOnly) return null;
  const close = () => setActiveModal(null);
  const notifyImport = ({ created, updated }) => {
    showFeedback(t('diffusion.crm.importSuccess', { created, updated }), 'success');
  };

  return (
    <>
      {activeModal === 'form' && (
        <DiffusionContactFormModal
          contact={editingContact}
          associationSettings={associationSettings}
          saving={saving}
          onClose={close}
          onSubmit={onSubmitForm}
        />
      )}
      <DiffusionContactsImportModal
        isOpen={activeModal === 'import'}
        onClose={close}
        groupId={groupId}
        existingContacts={contacts}
        onImported={notifyImport}
      />
      <DiffusionMboxImportModal
        isOpen={activeModal === 'mboxImport'}
        onClose={close}
        groupId={groupId}
        associationSettings={associationSettings}
        existingContacts={contacts}
        onImported={notifyImport}
      />
      {activeModal === 'opendata' && (
        <DiffusionOpenDataModal
          onClose={close}
          groupId={groupId}
          existingContacts={contacts}
          onImported={notifyImport}
        />
      )}
      {activeModal === 'wave' && (
        <DiffusionWaveDraftModal
          onClose={() => {
            close();
            if (setWavePreset) setWavePreset(null);
          }}
          groupId={groupId}
          associationSettings={associationSettings}
          initialPreset={wavePreset}
          contacts={filteredContacts}
          selectedContacts={selectedContacts}
          allContacts={contacts}
          gigs={gigs}
          onMarkContactsScheduled={onMarkContactsScheduled}
          onPlanCompleted={onWavePlanCompleted}
          onWaveExported={(count, label) => showFeedback(t('diffusion.crm.waveModalExportedToast', { count, label }), 'success')}
        />
      )}
      {activeModal === 'automationSettings' && (
        <DiffusionAutomationSettingsModal
          isOpen
          onClose={close}
          groupId={groupId}
          associationSettings={associationSettings}
          onSaved={onAutomationSettingsSaved}
        />
      )}
      {activeModal === 'brevoSync' && (
        <DiffusionBrevoSyncModal
          onClose={close}
          groupId={groupId}
          associationSettings={associationSettings}
          contacts={filteredContacts}
          onSynced={(res) => showFeedback(
            t('diffusion.crm.brevoSyncSummaryWithBlocked', {
              synced: res.synced || 0,
              skipped: res.skippedNoEmail || 0,
              blocked: res.skippedBlocked || 0,
              errors: res.errors || 0
            }),
            'success'
          )}
        />
      )}
      {activeModal === 'brevoCampaign' && (
        <DiffusionBrevoCampaignModal
          onClose={() => {
            close();
            setCampaignOverride(null);
          }}
          groupId={groupId}
          associationSettings={associationSettings}
          initialOverride={campaignOverride}
          onDraftCreated={(res) => showFeedback(t('diffusion.crm.campaignDraftCreated', { id: res.campaignId }), 'success')}
        />
      )}
    </>
  );
}
