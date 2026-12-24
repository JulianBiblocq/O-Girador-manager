import React, { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { useGigsPipeline } from '../../hooks/useGigsPipeline';
import { GIG_STATUSES } from '../../config/gigStatuses';
import DiffusionContactsManager from './DiffusionContactsManager';
import GigsPipelineBoardView from './GigsPipelineBoardView';
import GigsPipelineKpiStrip from './GigsPipelineKpiStrip';
import GigsPipelineTabsBar from './GigsPipelineTabsBar';
import GigsPipelineFilterBar from './GigsPipelineFilterBar';
import GigsPipelineModals from './GigsPipelineModals';
import EmailStatusBanner from './EmailStatusBanner';
import useConfirm from '../../hooks/useConfirm';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { useGigConfirmNotifyPrompt } from '../../hooks/useGigConfirmNotifyPrompt';
import { matchesGigStatus } from '../../utils/diffusionUtils.js';
import { buildGigPrefillFromContact } from '../../utils/diffusionContactUtils';
import {
  DEFAULT_GIG_SEASON_FILTER,
  resolveAssociationSeasonStartMonth,
  buildGigSeasonFilterOptions,
  filterGigsBySeason,
  resolveSeasonFilterAfterSave
} from '../../utils/gigSeasonFilterUtils';
import { useTranslation } from '../LanguageContext';

export { matchesGigStatus, GIG_STATUSES };

/**
 * Gestionnaire principal du Pôle Diffusion (Suivi des Prestations / Engagements & Carnet d'adresses CRM).
 * Occupe 100 % de la largeur disponible sur Desktop.
 */
export default function GigsPipelineManager({
  groupId,
  associationSettings: propAssocSettings = {},
  onOpenAgendaEvent,
  currentTab = null,
  onChangeTab = null,
  initialTab = 'pipeline',
  hasAccessDiffusion,
  readOnly = false
}) {
  const { t, locale } = useTranslation();
  const { confirm } = useConfirm();
  const { feedback, showFeedback } = useFeedbackBanner(5000);
  const confirmPrompt = useGigConfirmNotifyPrompt({ groupId, locale });
  const isReadOnly = Boolean(readOnly || hasAccessDiffusion === false);
  const isContactsView = !isReadOnly && (currentTab === 'diffusion-contacts' || (!currentTab && initialTab === 'contacts'));
  const { gigs, loading, error, saving, createGig, updateGig, updateGigStatus, deleteGig } = useGigsPipeline(groupId);

  const [associationSettings, setAssociationSettings] = useState(
    groupId ? { id: groupId, groupId, ...propAssocSettings } : propAssocSettings
  );

  // Synchronisation en temps réel des paramètres de l'association (avec id & groupId hydratés)
  useEffect(() => {
    if (!groupId) return undefined;
    const unsub = onSnapshot(doc(db, 'associations', groupId), (docSnap) => {
      if (docSnap.exists()) {
        setAssociationSettings({ id: docSnap.id, groupId: docSnap.id, ...docSnap.data() });
      }
    }, (err) => console.warn('GigsPipelineManager - Erreur lecture paramètres association :', err));
    return () => unsub();
  }, [groupId]);

  const [viewMode, setViewMode] = useState('kanban');
  const [filterStatus, setFilterStatus] = useState('all');
  const [seasonFilter, setSeasonFilter] = useState(DEFAULT_GIG_SEASON_FILTER);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGig, setEditingGig] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedGig, setSelectedGig] = useState(null);
  const activeGig = gigs.find((g) => g.id === selectedGig?.id) || selectedGig;
  const [isOptionModalOpen, setIsOptionModalOpen] = useState(false);
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);

  const seasonStartMonth = resolveAssociationSeasonStartMonth(associationSettings);
  const seasonOptions = buildGigSeasonFilterOptions(gigs, seasonStartMonth);
  const seasonFilteredGigs = filterGigsBySeason(gigs, seasonFilter, seasonStartMonth);
  const filteredGigs = seasonFilteredGigs.filter((gig) => filterStatus === 'all' || matchesGigStatus(gig.status, filterStatus));

  // Modales (actions d'écriture neutralisées en lecture seule)
  const openGigForm = (gig) => {
    if (isReadOnly) return;
    setEditingGig(gig);
    setIsFormOpen(true);
  };

  // Création d'une prestation pré-remplie depuis une fiche contact du carnet CRM
  const handleCreateGigFromContact = (contact) => {
    if (onChangeTab) onChangeTab('gigs-pipeline');
    openGigForm(buildGigPrefillFromContact(contact, t('diffusion.crm.gigNotePrefix')));
  };

  const handleOpenDetails = (gig) => {
    setSelectedGig(gig);
    setIsDetailsOpen(true);
  };

  const handleFormSubmit = async (formData) => {
    if (isReadOnly) return;
    try {
      if (editingGig?.id) {
        const executeUpdate = async (notifyOpts = {}) => {
          await updateGig(editingGig.id, formData, notifyOpts);
          showFeedback(t('diffusion.pipeline.gigUpdated'), 'success');
          setSeasonFilter((prev) => resolveSeasonFilterAfterSave(formData.date, prev, seasonStartMonth));
          setIsFormOpen(false);
        };
        const prompted = await confirmPrompt.checkAndPromptConfirm({ gig: editingGig, nextStatus: formData.status, onProceed: executeUpdate });
        if (!prompted) await executeUpdate();
      } else {
        await createGig(formData);
        showFeedback(t('diffusion.pipeline.gigCreated'), 'success');
        setSeasonFilter((prev) => resolveSeasonFilterAfterSave(formData.date, prev, seasonStartMonth));
        setIsFormOpen(false);
      }
    } catch (err) {
      showFeedback(err.message || t('diffusion.pipeline.saveError'), 'error');
    }
  };

  const handleDelete = async (gigId, eventName) => {
    if (isReadOnly) return;
    const isOk = await confirm(t('diffusion.pipeline.confirmDelete', { name: eventName }));
    if (!isOk) return;
    try {
      await deleteGig(gigId);
    } catch (err) {
      showFeedback(err.message || t('diffusion.pipeline.deleteError'), 'error');
    }
  };

  const handleStatusChange = async (gigId, newStatus) => {
    const executeStatus = async (notifyOpts = {}) => {
      await updateGigStatus(gigId, newStatus, notifyOpts);
      setSelectedGig((prev) => (prev ? { ...prev, status: newStatus } : null));
    };
    try {
      const targetGig = gigs.find((g) => g.id === gigId) || activeGig;
      const prompted = await confirmPrompt.checkAndPromptConfirm({ gig: targetGig, nextStatus: newStatus, onProceed: executeStatus });
      if (!prompted) await executeStatus();
    } catch (err) {
      showFeedback(err.message || t('diffusion.pipeline.statusError'), 'error');
    }
  };

  return (
    <div className="flex flex-col gap-5 text-left select-none w-full max-w-none">
      <EmailStatusBanner feedback={feedback} />

      {isContactsView ? (
        <DiffusionContactsManager
          groupId={groupId}
          associationSettings={associationSettings}
          gigs={gigs}
          readOnly={isReadOnly}
          onCreateGigFromContact={handleCreateGigFromContact}
        />
      ) : (
        <>
          <GigsPipelineTabsBar
            isReadOnly={isReadOnly}
            onCreate={() => openGigForm(null)}
            t={t}
          />

          <GigsPipelineKpiStrip gigs={seasonFilteredGigs} t={t} associationSettings={associationSettings} />

          <GigsPipelineFilterBar
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            filterStatus={filterStatus}
            onChangeFilter={setFilterStatus}
            seasonFilter={seasonFilter}
            onChangeSeasonFilter={setSeasonFilter}
            seasonOptions={seasonOptions}
            t={t}
          />

          <div data-tour="gigs-kanban-board" className="w-full">
            <GigsPipelineBoardView
              gigs={seasonFilteredGigs}
              filteredGigs={filteredGigs}
              loading={loading}
              error={error}
              saving={saving}
              viewMode={viewMode}
              filterStatus={filterStatus}
              associationSettings={associationSettings}
              readOnly={isReadOnly}
              onOpenDetails={handleOpenDetails}
              onOpenEdit={isReadOnly ? undefined : openGigForm}
              onDelete={isReadOnly ? undefined : handleDelete}
            />
          </div>
        </>
      )}

      <GigsPipelineModals
        groupId={groupId}
        associationSettings={associationSettings}
        isReadOnly={isReadOnly}
        saving={saving}
        t={t}
        isFormOpen={isFormOpen}
        setIsFormOpen={setIsFormOpen}
        editingGig={editingGig}
        onFormSubmit={handleFormSubmit}
        isDetailsOpen={isDetailsOpen}
        setIsDetailsOpen={setIsDetailsOpen}
        activeGig={activeGig}
        setSelectedGig={setSelectedGig}
        onStatusChange={handleStatusChange}
        onDeleteGig={deleteGig}
        onEditGig={openGigForm}
        onUpdateGig={updateGig}
        isOptionModalOpen={isOptionModalOpen}
        setIsOptionModalOpen={setIsOptionModalOpen}
        isQuoteModalOpen={isQuoteModalOpen}
        setIsQuoteModalOpen={setIsQuoteModalOpen}
        onOpenAgendaEvent={onOpenAgendaEvent}
        showFeedback={showFeedback}
        confirmPrompt={confirmPrompt}
      />
    </div>
  );
}
