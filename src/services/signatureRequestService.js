/**
 * Création, enregistrement auto-signé et abonnement temps réel des demandes
 * de signature (`associations/{groupId}/signature_requests/{requestId}`).
 */

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase.js';
import {
  uploadSignedPdfBlob,
  syncSourceDocumentSignature,
  readSignedPdfBlob,
  downloadSignedPdfFromPath,
  readSignedPdfAsBase64
} from './signedPdfStorageService.js';
import { approveAndSignRequest, requestChangesOnSignature } from './signatureRequestActionsService.js';
import { formatSignerRoleLabel } from '../utils/officialSigners.js';
import { NOTIFICATION_TYPES, dispatchInAppAndPushNotification } from '../utils/inAppNotificationService.js';

export {
  approveAndSignRequest,
  requestChangesOnSignature,
  readSignedPdfBlob,
  downloadSignedPdfFromPath,
  readSignedPdfAsBase64
};

/** Normalise le résumé d'un document soumis à signature. */
function normalizeDocSummary(docSummary = {}) {
  return {
    title: docSummary.title || '',
    reference: docSummary.reference || '',
    recipientName: docSummary.recipientName || '',
    amount: docSummary.amount ?? null
  };
}

/** Crée une demande de signature destinée au titulaire (`Cas 1` — rédacteur tiers) et notifie le signataire. */
export async function createSignatureRequest({
  groupId,
  targetRole,
  targetHolderUid,
  targetHolderName = '',
  docType = 'facture',
  sourceCollection = '',
  sourceDocId = '',
  docSummary = {},
  pdfPayload = {},
  requestedByUid = '',
  requestedByName = '',
  t = null
}) {
  if (!groupId || !targetRole || !targetHolderUid) {
    throw new Error('Paramètres de demande de signature incomplets.');
  }

  const reqRef = collection(db, 'associations', groupId, 'signature_requests');
  const summary = normalizeDocSummary(docSummary);
  const created = await addDoc(reqRef, {
    groupId,
    targetRole,
    targetHolderUid,
    targetHolderName,
    docType,
    sourceCollection: sourceCollection || null,
    sourceDocId: sourceDocId || null,
    docSummary: summary,
    pdfPayload,
    requestedByUid,
    requestedByName: requestedByName || 'Membre',
    status: 'attente_signature',
    comment: '',
    createdAt: serverTimestamp(),
    signedAt: null,
    signedPdfPath: null
  });

  await syncSourceDocumentSignature(sourceCollection, sourceDocId, {
    signatureStatus: 'attente_signature',
    signatureRequestId: created.id,
    signatureRole: targetRole
  });

  const roleLabel = formatSignerRoleLabel(targetRole, t);
  const docLabel = summary.title || summary.reference || docType;
  await dispatchInAppAndPushNotification({
    recipientId: targetHolderUid,
    groupId,
    type: NOTIFICATION_TYPES.SIGNATURE_REQUEST,
    title: typeof t === 'function'
      ? t('signaturesVault.requestNotifTitle', { role: roleLabel })
      : `Signature demandée (${roleLabel})`,
    message: typeof t === 'function'
      ? t('signaturesVault.requestNotifBody', { requester: requestedByName || 'Un membre', doc: docLabel })
      : `${requestedByName || 'Un membre'} vous demande de valider et signer : ${docLabel}.`,
    targetUrl: `/profil?signatureRequestId=${created.id}`,
    icon: '✍️'
  });

  return { id: created.id };
}

/** Enregistre un document signé directement par le titulaire (`Cas 2`) pour son journal personnel. */
export async function recordSelfSignedDocument({
  groupId,
  targetRole,
  holderUid,
  holderName,
  holderTitle,
  docType = 'facture',
  sourceCollection = '',
  sourceDocId = '',
  docSummary = {},
  pdfPayload = {},
  pdfBlob
}) {
  const reqRef = collection(db, 'associations', groupId, 'signature_requests');
  const created = await addDoc(reqRef, {
    groupId,
    targetRole,
    targetHolderUid: holderUid,
    targetHolderName: holderName,
    docType,
    sourceCollection: sourceCollection || null,
    sourceDocId: sourceDocId || null,
    docSummary: normalizeDocSummary(docSummary),
    pdfPayload,
    requestedByUid: holderUid,
    requestedByName: holderName,
    status: 'signed',
    comment: '',
    createdAt: serverTimestamp(),
    signedAt: serverTimestamp(),
    signedByUid: holderUid,
    signedByName: holderName,
    signedByTitle: holderTitle,
    signedPdfPath: null
  });

  let signedPdfPath = null;
  if (pdfBlob) {
    signedPdfPath = await uploadSignedPdfBlob(groupId, created.id, pdfBlob);
    await updateDoc(doc(db, 'associations', groupId, 'signature_requests', created.id), { signedPdfPath });
  }

  await syncSourceDocumentSignature(sourceCollection, sourceDocId, {
    signatureStatus: 'signed',
    signatureRequestId: created.id,
    signatureRole: targetRole,
    signedPdfPath,
    signedByName: holderName,
    signedAt: serverTimestamp()
  });

  return { id: created.id, signedPdfPath };
}

/** Écoute en temps réel les demandes en attente ou l'historique des signatures d'un titulaire. */
export function subscribeHolderSignatureRequests(groupId, holderUid, { status = null, onData, onError }) {
  if (!groupId || !holderUid) {
    if (onData) onData([]);
    return () => {};
  }
  const colRef = collection(db, 'associations', groupId, 'signature_requests');
  const constraints = [where('targetHolderUid', '==', holderUid)];
  if (status) constraints.push(where('status', '==', status));

  return onSnapshot(
    query(colRef, ...constraints),
    (snap) => {
      const list = [];
      snap.forEach((docSnap) => list.push({ id: docSnap.id, ...docSnap.data() }));
      list.sort((a, b) => (b.signedAt?.seconds || b.createdAt?.seconds || 0) - (a.signedAt?.seconds || a.createdAt?.seconds || 0));
      if (onData) onData(list);
    },
    (err) => {
      console.warn('subscribeHolderSignatureRequests - Erreur écoute :', err);
      if (onError) onError(err);
    }
  );
}
