/**
 * Hook mutualisé des actions de signature officielle pour les modales Diffusion
 * (Devis, Facture, Contrat) : demande au titulaire (`Cas 1`), auto-signature (`Cas 2`)
 * et réutilisation d'un PDF déjà signé via `getBlob()`.
 */

import { useCallback } from 'react';
import { auth } from '../firebase';
import {
  executeRequestThirdPartySignature,
  executeSelfSignedPdfAction
} from '../utils/diffusionSignatureWorkflow';
import { readSignedPdfAsBase64 } from '../services/signedPdfStorageService';

/**
 * Fournit les gestionnaires `handleRequestSignature`, `handleSelfSign` et `handleUseExistingSigned`
 * prêts à brancher directement sur `<DocumentSignatureActionsBar />`.
 */
export function useDocumentSignatureFlow({
  groupId,
  docType,
  sourceCollection,
  associationSettings,
  locale = 'fr',
  t,
  setBusy,
  onFeedback,
  prepareDocument,
  onSignedReady
}) {
  const handleRequestSignature = useCallback(async ({ targetRole, targetHolderUid, targetHolderName }) => {
    setBusy(true);
    try {
      const prepared = await prepareDocument({ mode: 'request' });
      await executeRequestThirdPartySignature({
        groupId,
        targetRole,
        targetHolderUid,
        targetHolderName,
        docType,
        sourceCollection,
        sourceDocId: prepared.sourceDocId,
        docSummary: prepared.docSummary,
        pdfPayload: prepared.pdfPayload,
        requestedByUid: auth?.currentUser?.uid || '',
        requestedByName: auth?.currentUser?.displayName || auth?.currentUser?.email || 'Membre',
        t
      });
      if (onFeedback) {
        onFeedback(t('signaturesVault.requestSentSuccess', { signer: targetHolderName }), 'success');
      }
    } catch (err) {
      if (onFeedback) onFeedback(err?.message || t('signaturesVault.requestError'), 'error');
    } finally {
      setBusy(false);
    }
  }, [groupId, docType, sourceCollection, t, setBusy, onFeedback, prepareDocument]);

  const handleSelfSign = useCallback(async ({ targetRole, holderUid, holderName }) => {
    setBusy(true);
    try {
      const prepared = await prepareDocument({ mode: 'self_sign' });
      const signed = await executeSelfSignedPdfAction({
        groupId,
        targetRole,
        holderUid,
        holderName,
        docType,
        sourceCollection,
        sourceDocId: prepared.sourceDocId,
        docSummary: prepared.docSummary,
        pdfPayload: prepared.pdfPayload,
        associationSettings,
        locale,
        t
      });
      if (onSignedReady) onSignedReady({ ...signed, payload: prepared.pdfPayload });
    } catch (err) {
      if (onFeedback) onFeedback(err?.message || t('signaturesVault.signError'), 'error');
    } finally {
      setBusy(false);
    }
  }, [groupId, docType, sourceCollection, associationSettings, locale, t, setBusy, onFeedback, prepareDocument, onSignedReady]);

  const handleUseExistingSigned = useCallback(async (signedPath) => {
    setBusy(true);
    try {
      const prepared = await prepareDocument({ mode: 'existing' });
      const pdfBase64 = await readSignedPdfAsBase64(signedPath);
      if (onSignedReady) {
        onSignedReady({
          pdfBase64,
          signedPdfPath: signedPath,
          filename: prepared.signedFilename,
          payload: prepared.pdfPayload,
          pdfDoc: null
        });
      }
    } catch (err) {
      if (onFeedback) onFeedback(err?.message || t('signaturesVault.downloadSignedError'), 'error');
    } finally {
      setBusy(false);
    }
  }, [setBusy, onFeedback, prepareDocument, onSignedReady, t]);

  return {
    handleRequestSignature,
    handleSelfSign,
    handleUseExistingSigned
  };
}
