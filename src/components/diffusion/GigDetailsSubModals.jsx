import React from 'react';
import GigSendContractModal from './GigSendContractModal';
import GigInvoiceGeneratorModal from './GigInvoiceGeneratorModal';
import GigSendEmailModal from './GigSendEmailModal';
import GigRelanceEmailModal from './GigRelanceEmailModal';
import GigPaymentConfirmModal from './GigPaymentConfirmModal';

/**
 * Regroupe les sous-modales d'action déclenchées depuis `GigDetailsModal`
 * (Contrat, Facture, E-mail PDF signé et Relance) pour maintenir `GigDetailsModal` léger.
 */
export default function GigDetailsSubModals({
  gig,
  groupId,
  associationSettings,
  isSendContractModalOpen,
  onCloseContractModal,
  contractSignedAttachment,
  isInvoiceGeneratorOpen,
  onCloseInvoiceModal,
  isRelanceModalOpen,
  onCloseRelanceModal,
  payment = null,
  signedActions,
  showFeedback,
  t
}) {
  return (
    <>
      <GigSendContractModal
        isOpen={isSendContractModalOpen}
        onClose={onCloseContractModal}
        gig={gig}
        groupId={groupId}
        associationSettings={associationSettings}
        initialSignedAttachment={contractSignedAttachment}
        onSendSuccess={() => {
          showFeedback(t('diffusion.details.contractSentToast'), 'success');
          signedActions.advanceStatusIfEarlier('contrat');
        }}
      />
      <GigInvoiceGeneratorModal
        isOpen={isInvoiceGeneratorOpen}
        onClose={onCloseInvoiceModal}
        gig={gig}
        groupId={groupId}
        associationSettings={associationSettings}
        onSuccess={(invoiceNum) => {
          showFeedback(t('diffusion.details.invoiceSentToast', { num: invoiceNum }), 'success');
          signedActions.advanceStatusIfEarlier('facture');
        }}
      />
      <GigSendEmailModal
        isOpen={signedActions.signedEmailDraft.open}
        onClose={signedActions.closeSignedEmailDraft}
        gig={gig}
        groupId={groupId}
        invoicePayload={signedActions.signedEmailDraft.billingDoc}
        associationSettings={associationSettings}
        pdfBase64={signedActions.signedEmailDraft.pdfBase64}
        pdfFilename={signedActions.signedEmailDraft.filename}
        signedPdfPath={signedActions.signedEmailDraft.signedPdfPath}
        onSendSuccess={signedActions.handleSignedEmailSent}
      />
      <GigRelanceEmailModal
        isOpen={isRelanceModalOpen}
        onClose={onCloseRelanceModal}
        gig={gig}
        groupId={groupId}
        associationSettings={associationSettings}
        onSuccess={() => showFeedback(t('diffusion.details.relanceSentToast'), 'success')}
      />
      {payment && (
        <GigPaymentConfirmModal
          isOpen={payment.paymentModal.open}
          onClose={payment.closePaymentModal}
          gig={gig}
          paymentKind={payment.paymentModal.paymentKind}
          amount={payment.paymentModal.amount}
          associationSettings={associationSettings}
          submitting={payment.markingPaid}
          onConfirm={payment.confirmPayment}
        />
      )}
    </>
  );
}
