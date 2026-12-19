/**
 * Orchestrateur du circuit de signature dans les modales Diffusion (Devis, Facture, Contrat) :
 * - Enregistrement idempotent de la pièce comptable (`invoices` + `gigs_pipeline`)
 * - Cas 1 (rédacteur tiers) : création `signature_requests` + statut `attente_signature` + notification
 * - Cas 2 (titulaire connecté) : lecture à la volée via `getBlob()`, PDF signé + journal personnel
 */

import { collection, addDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { allocateNextBillingNumber } from './billingSequenceService.js';
import { loadHolderPrivateSignatureImage } from '../services/signatureVaultService.js';
import { createSignatureRequest, recordSelfSignedDocument } from '../services/signatureRequestService.js';
import { renderSignatureDocumentPdf, buildSignedPdfFilename } from './signaturePdfRenderer.js';
import { formatSignerRoleLabel } from './officialSigners.js';
import { buildGigBillingSyncPatch } from './gigPipelinePassAUtils.js';
import { syncGigToLinkedEvent } from '../services/gigAgendaSyncService.js';
import { syncConfirmedGigToContactHistory } from '../services/gigContactHistorySyncService.js';

export { buildGigBillingSyncPatch };

/** Enregistre ou met à jour un Devis / une Facture dans `invoices` et synchronise `gigs_pipeline`. */
export async function saveBillingDocumentAndSyncGig({
  db,
  docType,
  effectiveGroupId,
  gig,
  meta,
  clientForm,
  normalized,
  totals,
  allocatedNumero,
  savedInvoiceDocId,
  statut = 'envoye',
  signatureStatus = null
}) {
  let finalNumero = allocatedNumero;
  if (!finalNumero) {
    const alloc = await allocateNextBillingNumber(db, {
      groupId: effectiveGroupId,
      type: docType,
      year: Number(String(meta.dateEmission || '').slice(0, 4)) || new Date().getFullYear()
    });
    finalNumero = alloc.numero;
  }

  const billingData = {
    type: docType,
    numero: finalNumero,
    gigId: gig.id,
    dateEmission: meta.dateEmission,
    dateEcheance: meta.dateEcheance,
    client: { ...clientForm },
    lignes: normalized,
    montantHT: totals.totalHT,
    montantTTC: totals.totalTTC,
    acomptePct: Number(meta.acomptePct) || 0,
    acompteMontant: totals.acompteMontant,
    soldeMontant: totals.soldeMontant,
    notes: meta.notes
  };

  const invoiceDocData = {
    groupId: effectiveGroupId,
    type: docType,
    numero: finalNumero,
    gigId: gig.id,
    client: billingData.client,
    dateEmission: billingData.dateEmission,
    dateEcheance: billingData.dateEcheance,
    statut,
    ...(signatureStatus ? { signatureStatus } : {}),
    montantHT: billingData.montantHT,
    montantTTC: billingData.montantTTC,
    acomptePct: billingData.acomptePct,
    acompteMontant: billingData.acompteMontant,
    soldeMontant: billingData.soldeMontant,
    lignes: billingData.lignes,
    notes: billingData.notes,
    updatedAt: serverTimestamp()
  };

  let docId = savedInvoiceDocId;
  if (docId) {
    await updateDoc(doc(db, 'invoices', docId), invoiceDocData);
  } else {
    docId = (await addDoc(collection(db, 'invoices'), { ...invoiceDocData, createdAt: serverTimestamp() })).id;
  }
  billingData.id = docId;

  const gigPatch = buildGigBillingSyncPatch({
    docType,
    docId,
    finalNumero,
    totals,
    billingData,
    currentStatus: gig?.status
  });
  await updateDoc(doc(db, 'gigs_pipeline', gig.id), { ...gigPatch, updatedAt: serverTimestamp() });

  // Lorsqu'une facture est validée (même sans envoi e-mail), synchroniser Agenda et historique CRM
  if (docType === 'facture') {
    const mergedGig = { ...gig, ...gigPatch, id: gig.id, groupId: effectiveGroupId || gig.groupId };
    await syncGigToLinkedEvent(db, { gig: mergedGig, groupId: effectiveGroupId });
    await syncConfirmedGigToContactHistory(db, { gig: mergedGig, groupId: effectiveGroupId });
  }

  return { docId, finalNumero, payload: billingData };
}

/** Cas 2 : le titulaire appose directement sa signature privée après confirmation et journalise l'acte. */
export async function executeSelfSignedPdfAction({
  groupId,
  targetRole,
  holderUid,
  holderName,
  docType,
  sourceCollection,
  sourceDocId,
  docSummary,
  pdfPayload,
  associationSettings,
  locale = 'fr',
  t = null
}) {
  const privateSig = await loadHolderPrivateSignatureImage({ groupId, roleKey: targetRole, holderUid });
  if (!privateSig?.image) {
    throw new Error(
      typeof t === 'function'
        ? t('signaturesVault.errorMissingPrivateImage')
        : 'Impossible de charger votre signature privée. Vérifiez votre coffre-fort dans Mon Profil.'
    );
  }

  const effectiveName = holderName || privateSig.holderName || 'Dirigeant';
  const effectiveTitle = privateSig.holderTitle || formatSignerRoleLabel(targetRole, t);
  const pdfDoc = await renderSignatureDocumentPdf({
    docType,
    pdfPayload,
    associationSettings,
    signatureImage: privateSig.image,
    signerName: effectiveName,
    signerTitle: effectiveTitle,
    signedAt: new Date(),
    locale
  });

  const pdfBlob = pdfDoc.output('blob');
  const pdfBase64 = pdfDoc.output('base64');
  const { id, signedPdfPath } = await recordSelfSignedDocument({
    groupId,
    targetRole,
    holderUid,
    holderName: effectiveName,
    holderTitle: effectiveTitle,
    docType,
    sourceCollection,
    sourceDocId,
    docSummary,
    pdfPayload,
    pdfBlob
  });

  return {
    requestId: id,
    signedPdfPath,
    pdfDoc,
    pdfBase64,
    filename: buildSignedPdfFilename(docType, docSummary)
  };
}

/** Cas 1 : un rédacteur tiers sollicite la signature officielle du titulaire par notification. */
export async function executeRequestThirdPartySignature(params) {
  return createSignatureRequest(params);
}
