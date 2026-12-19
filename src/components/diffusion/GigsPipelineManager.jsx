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
  initialTab = 'pipeline',
  hasAccessDiffusion,
  readOnly = false
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { feedback, showFeedback } = useFeedbackBanner(5000);
  const isReadOnly = Boolean(readOnly || hasAccessDiffusion === false);
  const [activeTab, setActiveTab] = useState(isReadOnly ? 'pipeline' : initialTab);

  useEffect(() => {
    setActiveTab(isReadOnly ? 'pipeline' : (initialTab || 'pipeline'));
  }, [initialTab, isReadOnly]);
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
    setActiveTab('pipeline');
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
        await updateGig(editingGig.id, formData);
        showFeedback(t('diffusion.pipeline.gigUpdated'), 'success');
      } else {
        await createGig(formData);
        showFeedback(t('diffusion.pipeline.gigCreated'), 'success');
      }
      setSeasonFilter((prev) => resolveSeasonFilterAfterSave(formData.date, prev, seasonStartMonth));
      setIsFormOpen(false);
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
    try {
      await updateGigStatus(gigId, newStatus);
      setSelectedGig((prev) => (prev ? { ...prev, status: newStatus } : null));
    } catch (err) {
      showFeedback(err.message || t('diffusion.pipeline.statusError'), 'error');
    }
  };

  return (
    <div className="flex flex-col gap-5 text-left select-none w-full max-w-none">
      <GigsPipelineTabsBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        isReadOnly={isReadOnly}
        onCreate={() => openGigForm(null)}
        t={t}
      />

      <EmailStatusBanner feedback={feedback} />

      {!isReadOnly && activeTab === 'contacts' ? (
        <DiffusionContactsManager
          groupId={groupId}
          associationSettings={associationSettings}
          gigs={gigs}
          readOnly={isReadOnly}
          onCreateGigFromContact={handleCreateGigFromContact}
        />
      ) : (
        <>
          <div className="w-full text-xs text-encre-noire dark:text-cordel-bg-light opacity-85 border border-dashed border-cordel-master-dark/30 p-3.5 rounded-[6px_4px_8px_5px] bg-cordel-card-bg leading-relaxed">
            🤝 {t('diffusion.bannerDesc')}
          </div>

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
      />
    </div>
  );
}
