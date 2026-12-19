/**
 * Gestionnaire des actions directes sur les PDF signés depuis `GigDetailsModal` :
 * - Téléchargement direct via `getBlob()`
 * - Préparation et ouverture immédiate de la modale d'envoi e-mail avec pièce jointe signée
 * - Avancement non régressif du statut `gigs_pipeline` après envoi (sans jamais rétrograder `6_paye`).
 */

import { useState, useCallback } from 'react';
import { downloadSignedPdfFromPath, readSignedPdfAsBase64 } from '../services/signedPdfStorageService';
import { getGigWorkflowStepIndex } from '../utils/diffusionUtils';
import { formatGigDate } from '../utils/diffusionUtils';

const TARGET_STATUS_BY_DOC_TYPE = {
  devis: '3_devis',
  contrat: '4_contrat',
  facture: '5_facture'
};

/**
 * Construit un objet document minimal compatible avec `GigSendEmailModal`
 * lorsqu'un devis ou une facture signée est envoyé directement depuis `GigDetailsModal`.
 */
function buildBillingFallbackForEmail(item, gig) {
  if (item?.documentData && item.documentData.numero) {
    return {
      ...item.documentData,
      type: item.docType
    };
  }
  return {
    type: item?.docType || 'facture',
    numero: item?.reference || (item?.docType === 'devis' ? gig?.quoteNumber : gig?.invoiceNumber) || '',
    dateEmission: gig?.date || new Date().toISOString().split('T')[0],
    montantTTC: parseFloat(gig?.amount) || 0,
    client: {
      nom: gig?.organizer || '',
      email: gig?.contactEmail || ''
    }
  };
}

export function useGigSignedDocumentActions({
  gig,
  t,
  onStatusChange,
  onOpenSignedContractModal,
  onNotify
}) {
  const [busyDocType, setBusyDocType] = useState('');
  const [signedEmailDraft, setSignedEmailDraft] = useState({
    open: false,
    docType: 'facture',
    pdfBase64: '',
    filename: '',
    signedPdfPath: '',
    billingDoc: null
  });

  const advanceStatusIfEarlier = useCallback(async (docType) => {
    if (!gig?.id || !onStatusChange) return;
    const targetStatus = TARGET_STATUS_BY_DOC_TYPE[docType];
    if (!targetStatus) return;
    const currentIdx = getGigWorkflowStepIndex(gig.status);
    const targetIdx = getGigWorkflowStepIndex(targetStatus);
    if (currentIdx < targetIdx) {
      await onStatusChange(gig.id, targetStatus);
    }
  }, [gig?.id, gig?.status, onStatusChange]);

  const handleDownloadSigned = useCallback(async (item) => {
    if (!item?.signedPdfPath) return;
    setBusyDocType(item.docType);
    try {
      await downloadSignedPdfFromPath(item.signedPdfPath, item.defaultFilename);
    } catch (err) {
      if (onNotify) onNotify(err?.message || t('signaturesVault.downloadSignedError'), 'error');
    } finally {
      setBusyDocType('');
    }
  }, [onNotify, t]);

  const handleSendSignedEmail = useCallback(async (item) => {
    if (!item?.signedPdfPath) return;
    setBusyDocType(item.docType);
    try {
      const pdfBase64 = await readSignedPdfAsBase64(item.signedPdfPath);
      if (item.docType === 'contrat') {
        if (onOpenSignedContractModal) {
          onOpenSignedContractModal({
            pdfBase64,
            filename: item.defaultFilename,
            signedPdfPath: item.signedPdfPath
          });
        }
        return;
      }
      setSignedEmailDraft({
        open: true,
        docType: item.docType,
        pdfBase64,
        filename: item.defaultFilename,
        signedPdfPath: item.signedPdfPath,
        billingDoc: buildBillingFallbackForEmail(item, gig)
      });
    } catch (err) {
      if (onNotify) onNotify(err?.message || t('signaturesVault.downloadSignedError'), 'error');
    } finally {
      setBusyDocType('');
    }
  }, [gig, onNotify, onOpenSignedContractModal, t]);

  const handleSignedEmailSent = useCallback(async () => {
    const docType = signedEmailDraft.docType;
    const num = signedEmailDraft.billingDoc?.numero || '';
    if (onNotify) {
      const toastMsg = docType === 'devis'
        ? t('diffusion.pipeline.quoteGenerated', { number: num || formatGigDate(gig?.date) })
        : t('diffusion.details.invoiceSentToast', { num });
      onNotify(toastMsg, 'success');
    }
    await advanceStatusIfEarlier(docType);
  }, [signedEmailDraft, onNotify, t, gig?.date, advanceStatusIfEarlier]);

  return {
    busyDocType,
    signedEmailDraft,
    closeSignedEmailDraft: () => setSignedEmailDraft((prev) => ({ ...prev, open: false })),
    handleDownloadSigned,
    handleSendSignedEmail,
    handleSignedEmailSent,
    advanceStatusIfEarlier
  };
}
