import React, { useState } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import GigSummaryCard from './GigSummaryCard';
import GigNotesPanel from './GigNotesPanel';
import GigSendContractModal from './GigSendContractModal';
import GigInvoiceGeneratorModal from './GigInvoiceGeneratorModal';
import GigRelanceEmailModal from './GigRelanceEmailModal';
import GigWorkflowStepper from './GigWorkflowStepper';
import GigWorkflowActionsBar from './GigWorkflowActionsBar';
import EmailStatusBanner from './EmailStatusBanner';
import useConfirm from '../../hooks/useConfirm';
import { useGigPayment } from '../../hooks/useGigPayment';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { useTranslation } from '../LanguageContext';

export default function GigDetailsModal({
  isOpen,
  onClose,
  gig,
  groupId,
  associationSettings = {},
  onStatusChange,
  onDeleteGig,
  onOpenAgendaOptionModal,
  onOpenQuoteGeneratorModal,
  onEditGig,
  onUpdateGig,
  saving = false,
  readOnly = false
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { feedback, showFeedback } = useFeedbackBanner(4500);
  const [isSendContractModalOpen, setIsSendContractModalOpen] = useState(false);
  const [isInvoiceGeneratorOpen, setIsInvoiceGeneratorOpen] = useState(false);
  const [isRelanceModalOpen, setIsRelanceModalOpen] = useState(false);
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const effectiveGroupId = String(groupId || gig?.groupId || associationSettings?.groupId || associationSettings?.id || '').trim();

  const payment = useGigPayment({
    gig,
    groupId: effectiveGroupId,
    associationSettings,
    confirm,
    t,
    notify: showFeedback,
    onStatusChange
  });

  if (!isOpen || !gig) return null;

  const handleOpenQuote = () => {
    if (readOnly) return;
    onClose();
    if (onOpenQuoteGeneratorModal) onOpenQuoteGeneratorModal(gig);
  };

  const handleCreateOption = () => {
    if (readOnly) return;
    onClose();
    if (onOpenAgendaOptionModal) onOpenAgendaOptionModal(gig);
  };

  const handleDeleteConfirm = async () => {
    if (readOnly || !onDeleteGig) return;
    if (!(await confirm(t('diffusion.details.confirmDelete')))) return;
    try {
      await onDeleteGig(gig.id, gig.eventName);
      onClose();
    } catch (err) {
      showFeedback(err.message || t('diffusion.details.deleteError'), 'error');
    }
  };

  const handleSaveNotes = async (notes) => {
    if (readOnly || !onUpdateGig) throw new Error(t('diffusion.details.notesError'));
    await onUpdateGig(gig.id, { notes });
  };

  return (
    <>
      <DiffusionModalShell
        icon="🎷"
        title={t('diffusion.details.title', { event: gig.eventName })}
        maxWidth="max-w-2xl"
        onClose={onClose}
        closeDisabled={isEditingNotes}
        footerStart={!readOnly && onDeleteGig ? (
          <CordelButton type="button" variant="rouge" onClick={handleDeleteConfirm} disabled={saving} className="text-xs font-bold">
            {t('diffusion.details.deleteButton')}
          </CordelButton>
        ) : (
          <span className="text-[10px] font-black uppercase text-[var(--color-cordel-ocre)]">{t('diffusion.readOnlyMode')}</span>
        )}
        footerEnd={(
          <>
            {!readOnly && onEditGig && (
              <CordelButton type="button" variant="ocre" onClick={() => onEditGig(gig)} disabled={saving} className="text-xs font-bold">
                {t('diffusion.details.editButton')}
              </CordelButton>
            )}
            <CordelButton type="button" variant="default" onClick={onClose} className="text-xs">
              {t('diffusion.common.close')}
            </CordelButton>
          </>
        )}
      >
        <EmailStatusBanner feedback={feedback} />
        <GigSummaryCard gig={gig} associationSettings={associationSettings} />
        <GigNotesPanel
          gig={gig}
          readOnly={readOnly}
          saving={saving}
          onSaveNotes={handleSaveNotes}
          onRelance={() => setIsRelanceModalOpen(true)}
          onEditingChange={setIsEditingNotes}
          onNotify={showFeedback}
        />
        <GigWorkflowStepper status={gig.status} />
        {!readOnly && (
          <GigWorkflowActionsBar
            gig={gig}
            associationSettings={associationSettings}
            saving={saving}
            markingPaid={payment.markingPaid}
            isPaid={payment.isPaid}
            hasInvoice={payment.hasInvoice}
            hasUnpaidAcompte={payment.hasUnpaidAcompte}
            onOpenQuote={handleOpenQuote}
            onCreateOption={handleCreateOption}
            onOpenContract={() => setIsSendContractModalOpen(true)}
            onOpenInvoice={() => setIsInvoiceGeneratorOpen(true)}
            onMarkAsPaid={payment.handleMarkAsPaid}
          />
        )}
      </DiffusionModalShell>

      {!readOnly && (
        <>
          <GigSendContractModal
            isOpen={isSendContractModalOpen}
            onClose={() => setIsSendContractModalOpen(false)}
            gig={gig}
            groupId={effectiveGroupId}
            associationSettings={associationSettings}
            onSendSuccess={() => {
              showFeedback(t('diffusion.details.contractSentToast'), 'success');
              if (onStatusChange) onStatusChange(gig.id, '4_contrat_envoye');
            }}
          />
          <GigInvoiceGeneratorModal
            isOpen={isInvoiceGeneratorOpen}
            onClose={() => setIsInvoiceGeneratorOpen(false)}
            gig={gig}
            groupId={effectiveGroupId}
            associationSettings={associationSettings}
            onSuccess={(invoiceNum) => {
              showFeedback(t('diffusion.details.invoiceSentToast', { num: invoiceNum }), 'success');
              if (onStatusChange) onStatusChange(gig.id, '5_facture_emise');
            }}
          />
          <GigRelanceEmailModal
            isOpen={isRelanceModalOpen}
            onClose={() => setIsRelanceModalOpen(false)}
            gig={gig}
            groupId={effectiveGroupId}
            associationSettings={associationSettings}
            onSuccess={() => showFeedback(t('diffusion.details.relanceSentToast'), 'success')}
          />
        </>
      )}
    </>
  );
}
