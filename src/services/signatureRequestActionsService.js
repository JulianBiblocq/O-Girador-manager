/**
 * Actions du signataire sur une demande de signature (`approveAndSignRequest`,
 * `requestChangesOnSignature`) : apposition à la volée, téléversement protégé et notifications.
 */

import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase.js';
import { loadHolderPrivateSignatureImage } from './signatureVaultService.js';
import { uploadSignedPdfBlob, syncSourceDocumentSignature } from './signedPdfStorageService.js';
import { renderSignatureDocumentPdf, buildSignedPdfFilename } from '../utils/signaturePdfRenderer.js';
import { formatSignerRoleLabel } from '../utils/officialSigners.js';
import { NOTIFICATION_TYPES, dispatchInAppAndPushNotification } from '../utils/inAppNotificationService.js';

/** Résout la destination de retour vers le demandeur selon la collection d'origine. */
function resolveRequesterTargetUrl(request) {
  const isDiffusion = request.sourceCollection === 'gigs_pipeline' || request.sourceCollection === 'invoices';
  return isDiffusion ? '/diffusion' : `/profil?signatureRequestId=${request.id}`;
}

/**
 * Valide une demande, charge l'image privée du titulaire connecté via `getBlob()`,
 * génère le PDF signé avec mention électronique, téléverse sous `signed_documents` et notifie le demandeur.
 */
export async function approveAndSignRequest({
  groupId,
  request,
  holderUid,
  holderName,
  holderTitle = '',
  associationSettings = {},
  locale = 'fr',
  t = null
}) {
  const privateSig = await loadHolderPrivateSignatureImage({
    groupId,
    roleKey: request.targetRole,
    holderUid
  });
  if (!privateSig?.image) {
    throw new Error(
      typeof t === 'function'
        ? t('signaturesVault.errorMissingPrivateImage')
        : 'Impossible de charger votre signature privée. Vérifiez votre coffre-fort dans Mon Profil.'
    );
  }

  const effectiveName = holderName || privateSig.holderName || 'Dirigeant';
  const effectiveTitle = holderTitle || privateSig.holderTitle || formatSignerRoleLabel(request.targetRole, t);
  const signedPdfDoc = await renderSignatureDocumentPdf({
    docType: request.docType,
    pdfPayload: request.pdfPayload || {},
    associationSettings,
    signatureImage: privateSig.image,
    signerName: effectiveName,
    signerTitle: effectiveTitle,
    signedAt: new Date(),
    locale
  });

  const pdfBlob = signedPdfDoc.output('blob');
  const signedPdfPath = await uploadSignedPdfBlob(groupId, request.id, pdfBlob);

  await updateDoc(doc(db, 'associations', groupId, 'signature_requests', request.id), {
    status: 'signed',
    signedAt: serverTimestamp(),
    signedByUid: holderUid,
    signedByName: effectiveName,
    signedByTitle: effectiveTitle,
    signedPdfPath,
    comment: ''
  });

  await syncSourceDocumentSignature(request.sourceCollection, request.sourceDocId, {
    signatureStatus: 'signed',
    signatureRequestId: request.id,
    signatureRole: request.targetRole,
    signedPdfPath,
    signedByName: effectiveName,
    signedAt: serverTimestamp()
  });

  if (request.requestedByUid && request.requestedByUid !== holderUid) {
    const docLabel = request.docSummary?.title || request.docSummary?.reference || request.docType;
    const firstName = effectiveName.split(' ')[0] || effectiveName;
    await dispatchInAppAndPushNotification({
      recipientId: request.requestedByUid,
      groupId,
      type: NOTIFICATION_TYPES.SIGNATURE_SIGNED,
      title: typeof t === 'function' ? t('signaturesVault.signedNotifTitle') : 'Document officiel signé',
      message: typeof t === 'function'
        ? t('signaturesVault.signedNotifBody', { doc: docLabel, signer: firstName })
        : `✅ Votre document ${labelOrFallback(docLabel)} a été signé par ${firstName} et est prêt.`,
      targetUrl: resolveRequesterTargetUrl(request),
      icon: '✅'
    });
  }

  return {
    signedPdfPath,
    pdfBlob,
    filename: buildSignedPdfFilename(request.docType, request.docSummary)
  };
}

/** Retourne le libellé nettoyé d'un document. */
function labelOrFallback(val) {
  return String(val || 'officiel').trim();
}

/** Refuse temporairement une demande avec commentaire obligatoire et notifie le demandeur. */
export async function requestChangesOnSignature({
  groupId,
  request,
  holderUid,
  holderName,
  comment,
  t = null
}) {
  const cleanComment = String(comment || '').trim();
  if (!cleanComment) {
    throw new Error(
      typeof t === 'function'
        ? t('signaturesVault.errorCommentRequired')
        : 'Veuillez indiquer le motif de correction.'
    );
  }

  await updateDoc(doc(db, 'associations', groupId, 'signature_requests', request.id), {
    status: 'changes_requested',
    comment: cleanComment,
    reviewedAt: serverTimestamp(),
    reviewedByUid: holderUid,
    reviewedByName: holderName || 'Dirigeant'
  });

  await syncSourceDocumentSignature(request.sourceCollection, request.sourceDocId, {
    signatureStatus: 'changes_requested',
    signatureRequestId: request.id,
    signatureComment: cleanComment
  });

  if (request.requestedByUid && request.requestedByUid !== holderUid) {
    const docLabel = request.docSummary?.title || request.docSummary?.reference || request.docType;
    await dispatchInAppAndPushNotification({
      recipientId: request.requestedByUid,
      groupId,
      type: NOTIFICATION_TYPES.SIGNATURE_CHANGES,
      title: typeof t === 'function'
        ? t('signaturesVault.changesNotifTitle')
        : 'Correction demandée avant signature',
      message: typeof t === 'function'
        ? t('signaturesVault.changesNotifBody', { doc: docLabel, reason: cleanComment })
        : `📝 Correction demandée sur « ${docLabel} » : ${cleanComment}`,
      targetUrl: resolveRequesterTargetUrl(request),
      icon: '📝'
    });
  }
}
