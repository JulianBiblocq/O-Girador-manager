import React, { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { useGigsPipeline } from '../../hooks/useGigsPipeline';
import { GIG_STATUSES } from '../../config/gigStatuses';
import GigFormModal from './GigFormModal';
import GigDetailsModal from './GigDetailsModal';
import GigEventCreateModal from './GigEventCreateModal';
import GigQuoteGeneratorModal from './GigQuoteGeneratorModal';
import DiffusionContactsManager from './DiffusionContactsManager';
import GigsPipelineBoardView from './GigsPipelineBoardView';
import GigsPipelineKpiStrip from './GigsPipelineKpiStrip';
import GigsPipelineTabsBar from './GigsPipelineTabsBar';
import GigsPipelineFilterBar from './GigsPipelineFilterBar';
import EmailStatusBanner from './EmailStatusBanner';
import useConfirm from '../../hooks/useConfirm';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { matchesGigStatus } from '../../utils/diffusionUtils.js';
import { buildGigPrefillFromContact } from '../../utils/diffusionContactUtils';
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
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGig, setEditingGig] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedGig, setSelectedGig] = useState(null);
  const activeGig = gigs.find((g) => g.id === selectedGig?.id) || selectedGig;
  const [isOptionModalOpen, setIsOptionModalOpen] = useState(false);
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);

  // Filtrage des dossiers avec tolérance des variantes de statut
  const filteredGigs = gigs.filter((gig) => filterStatus === 'all' || matchesGigStatus(gig.status, filterStatus));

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

  const reopenDetailsIfActive = () => {
    if (activeGig) setIsDetailsOpen(true);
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

          <GigsPipelineKpiStrip gigs={gigs} t={t} />

          <GigsPipelineFilterBar
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            filterStatus={filterStatus}
            onChangeFilter={setFilterStatus}
            t={t}
          />

          <div data-tour="gigs-kanban-board" className="w-full">
            <GigsPipelineBoardView
              gigs={gigs}
              filteredGigs={filteredGigs}
              loading={loading}
              error={error}
              saving={saving}
              viewMode={viewMode}
              filterStatus={filterStatus}
              readOnly={isReadOnly}
              onOpenDetails={handleOpenDetails}
              onOpenEdit={isReadOnly ? undefined : openGigForm}
              onDelete={isReadOnly ? undefined : handleDelete}
            />
          </div>
        </>
      )}

      {!isReadOnly && (
        <GigFormModal
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          onSubmit={handleFormSubmit}
          initialData={editingGig}
          saving={saving}
          groupId={groupId}
          associationSettings={associationSettings}
        />
      )}

      <GigDetailsModal
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        gig={activeGig}
        groupId={groupId}
        associationSettings={associationSettings}
        readOnly={isReadOnly}
        onStatusChange={isReadOnly ? undefined : handleStatusChange}
        onDeleteGig={isReadOnly ? undefined : async (gigId) => {
          await deleteGig(gigId);
          setIsDetailsOpen(false);
        }}
        onOpenAgendaOptionModal={isReadOnly ? undefined : (gig) => {
          setSelectedGig(gig);
          setIsOptionModalOpen(true);
        }}
        onOpenQuoteGeneratorModal={isReadOnly ? undefined : (gig) => {
          setSelectedGig(gig);
          setIsQuoteModalOpen(true);
        }}
        onEditGig={isReadOnly ? undefined : (gigToEdit) => {
          setIsDetailsOpen(false);
          openGigForm(gigToEdit);
        }}
        onUpdateGig={isReadOnly ? undefined : updateGig}
        saving={saving}
      />

      {!isReadOnly && (
        <>
          <GigEventCreateModal
            isOpen={isOptionModalOpen}
            onClose={() => {
              setIsOptionModalOpen(false);
              reopenDetailsIfActive();
            }}
            gig={activeGig}
            groupId={groupId}
            onOpenAgendaEvent={onOpenAgendaEvent}
            onSuccess={() => {
              showFeedback(t('diffusion.pipeline.eventCreated'), 'success');
              reopenDetailsIfActive();
            }}
          />

          <GigQuoteGeneratorModal
            isOpen={isQuoteModalOpen}
            onClose={() => {
              setIsQuoteModalOpen(false);
              reopenDetailsIfActive();
            }}
            gig={activeGig}
            groupId={groupId}
            associationSettings={associationSettings}
            onSuccess={(devisNum) => {
              showFeedback(t('diffusion.pipeline.quoteGenerated', { number: devisNum }), 'success');
              reopenDetailsIfActive();
            }}
          />
        </>
      )}
    </div>
  );
}
