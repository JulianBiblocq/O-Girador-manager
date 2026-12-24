import React from 'react';
import GigFormModal from './GigFormModal';
import GigDetailsModal from './GigDetailsModal';
import GigEventCreateModal from './GigEventCreateModal';
import GigQuoteGeneratorModal from './GigQuoteGeneratorModal';
import PrestationConfirmModal from '../agenda/PrestationConfirmModal';

/**
 * Regroupe les modales opérationnelles du pipeline Diffusion afin de garder
 * `GigsPipelineManager.jsx` léger et lisible (protocole anti-monolithe).
 */
export default function GigsPipelineModals({
  groupId,
  associationSettings,
  isReadOnly,
  saving,
  t,
  isFormOpen,
  setIsFormOpen,
  editingGig,
  onFormSubmit,
  isDetailsOpen,
  setIsDetailsOpen,
  activeGig,
  setSelectedGig,
  onStatusChange,
  onDeleteGig,
  onEditGig,
  onUpdateGig,
  isOptionModalOpen,
  setIsOptionModalOpen,
  isQuoteModalOpen,
  setIsQuoteModalOpen,
  onOpenAgendaEvent,
  showFeedback,
  confirmPrompt = null
}) {
  const reopenDetailsIfActive = () => {
    if (activeGig) setIsDetailsOpen(true);
  };

  return (
    <>
      {!isReadOnly && (
        <GigFormModal
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          onSubmit={onFormSubmit}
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
        onStatusChange={isReadOnly ? undefined : onStatusChange}
        onDeleteGig={isReadOnly ? undefined : async (gigId) => {
          await onDeleteGig(gigId);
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
          onEditGig(gigToEdit);
        }}
        onUpdateGig={isReadOnly ? undefined : onUpdateGig}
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
            associationSettings={associationSettings}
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

          {confirmPrompt && (
            <PrestationConfirmModal
              isOpen={Boolean(confirmPrompt.pendingConfirm)}
              event={confirmPrompt.pendingConfirm?.event || null}
              submitting={confirmPrompt.submittingConfirm}
              onClose={confirmPrompt.cancelPending}
              onConfirm={confirmPrompt.confirmPending}
              t={t}
            />
          )}
        </>
      )}
    </>
  );
}
