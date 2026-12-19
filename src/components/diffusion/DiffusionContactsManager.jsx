import React, { useState, useMemo } from 'react';
import CordelButton from '../CordelButton';
import DiffusionContactsToolbar from './DiffusionContactsToolbar';
import DiffusionContactsTable from './DiffusionContactsTable';
import DiffusionContactsModals from './DiffusionContactsModals';
import GigRelanceEmailModal from './GigRelanceEmailModal';
import EmailStatusBanner from './EmailStatusBanner';
import useConfirm from '../../hooks/useConfirm';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { useDiffusionContactsData } from '../../hooks/useDiffusionContactsData';
import { isToRelance } from '../../utils/diffusionUtils.js';
import { sortContactsByRelancePriority, buildRelanceGigFromContact } from '../../utils/diffusionContactUtils';
import {
  buildContactPipelineIndex,
  getCurrentMonthCode,
  matchesQuickProspectFilter,
  resolveContactPipelineState
} from '../../utils/diffusionProspectUtils';
import { exportDiffusionContactsCsv } from '../../utils/diffusionCsvUtils';
import { PROSPECT_QUICK_FILTERS } from './diffusionUiTokens';
import { useTranslation } from '../LanguageContext';

export { isToRelance };

/**
 * Carnet de contacts CRM du Pôle Diffusion : voyants d'état, croisement `gigs_pipeline`,
 * filtres mensuels/rapides, import/export CSV, préparation par vagues (60), synchro et campagnes Brevo.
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
  const {
    contacts,
    loading,
    saving,
    saveContact,
    deleteContact,
    cycleProspectStatus,
    toggleDoNotFollowUp
  } = useDiffusionContactsData({ groupId, readOnly, confirm, showFeedback, t });

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [quickFilter, setQuickFilter] = useState('all');
  const [activeModal, setActiveModal] = useState(null);
  const [campaignOverride, setCampaignOverride] = useState(null);
  const [editingContact, setEditingContact] = useState(null);
  const [relanceContact, setRelanceContact] = useState(null);

  const pipelineIndex = useMemo(() => buildContactPipelineIndex(gigs), [gigs]);
  const currentMonth = useMemo(() => getCurrentMonthCode(), []);

  const quickFilterCounts = useMemo(() => {
    const counts = Object.fromEntries(PROSPECT_QUICK_FILTERS.map((key) => [key, 0]));
    for (const c of contacts) {
      const state = resolveContactPipelineState(c, pipelineIndex);
      for (const key of PROSPECT_QUICK_FILTERS) {
        if (matchesQuickProspectFilter(c, key, { pipelineState: state, currentMonth })) counts[key]++;
      }
    }
    return counts;
  }, [contacts, pipelineIndex, currentMonth]);

  const filteredContacts = useMemo(() => {
    const needle = searchQuery.toLowerCase();
    return sortContactsByRelancePriority(contacts).filter((c) => {
      const matchesSearch = [c.nom_structure, c.nom_contact, c.email, c.ville]
        .some((v) => (v || '').toLowerCase().includes(needle))
        || (c.telephone || '').includes(searchQuery);
      const matchesType = filterType === 'all' || c.type === filterType;
      const state = resolveContactPipelineState(c, pipelineIndex);
      const matchesQuick = matchesQuickProspectFilter(c, quickFilter, { pipelineState: state, currentMonth });
      return matchesSearch && matchesType && matchesQuick;
    });
  }, [contacts, searchQuery, filterType, quickFilter, pipelineIndex, currentMonth]);

  const openForm = (contact = null) => {
    if (readOnly) return;
    setEditingContact(contact);
    setActiveModal('form');
  };

  const handleSubmit = async (form) => {
    if (await saveContact(form, editingContact)) setActiveModal(null);
  };

  const handleExportCsv = () => {
    if (filteredContacts.length === 0) return;
    exportDiffusionContactsCsv(filteredContacts, associationSettings?.nom || groupId, t);
    showFeedback(t('diffusion.crm.exportCsvSuccess', { count: filteredContacts.length }), 'success');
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
        readOnly={readOnly}
        onExportCsv={handleExportCsv}
        onOpenImport={() => setActiveModal('import')}
        onOpenOpenData={() => setActiveModal('opendata')}
        onOpenWaves={() => setActiveModal('wave')}
        onOpenBrevoSync={() => setActiveModal('brevoSync')}
        onOpenBrevoCampaign={() => { setCampaignOverride(null); setActiveModal('brevoCampaign'); }}
        onAddContact={() => openForm()}
      />

      <EmailStatusBanner feedback={feedback} />

      {loading ? (
        <div className="py-12 text-center text-xs uppercase font-bold tracking-widest text-stone-400 animate-pulse">
          ⏳ {t('diffusion.crm.loading')}
        </div>
      ) : filteredContacts.length > 0 ? (
        <div data-tour="contacts-table">
          <DiffusionContactsTable
            contacts={filteredContacts}
            pipelineIndex={pipelineIndex}
            readOnly={readOnly}
            onEdit={openForm}
            onDelete={deleteContact}
            onCycleStatus={cycleProspectStatus}
            onToggleBlocked={toggleDoNotFollowUp}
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
        contacts={contacts}
        filteredContacts={filteredContacts}
        gigs={gigs}
        readOnly={readOnly}
        saving={saving}
        showFeedback={showFeedback}
        t={t}
        activeModal={activeModal}
        setActiveModal={setActiveModal}
        editingContact={editingContact}
        campaignOverride={campaignOverride}
        setCampaignOverride={setCampaignOverride}
        onSubmitForm={handleSubmit}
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
