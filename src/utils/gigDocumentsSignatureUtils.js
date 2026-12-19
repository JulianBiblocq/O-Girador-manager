/**
 * Résolveur pur de l'état des signatures officielles des 3 pièces d'un dossier Diffusion :
 * - Devis : isolé sur `invoices/{gig.quoteId}`
 * - Contrat : isolé sur `gigs_pipeline/{gig.id}` (protégé contre tout ancien résidu devis/facture)
 * - Facture : isolé sur `invoices/{gig.invoiceId}`
 */

const FILE_PREFIX_BY_TYPE = {
  devis: 'Devis',
  contrat: 'Contrat',
  facture: 'Facture'
};

function requestTimestampSec(req) {
  return Number(req?.signedAt?.seconds || req?.reviewedAt?.seconds || req?.createdAt?.seconds || 0);
}

export function buildSignedDocFilename(docType, reference) {
  const prefix = FILE_PREFIX_BY_TYPE[docType] || 'Document';
  const cleanRef = String(reference || 'officiel').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${prefix}_${cleanRef}_signe.pdf`;
}

function pickLatestMatchingRequest(signatureRequests, docType, { docId, gigId, reference }) {
  const matches = (signatureRequests || []).filter((req) => {
    if (!req || req.docType !== docType) return false;
    if (docId && req.sourceDocId === docId) return true;
    if (docType === 'contrat' && gigId && req.sourceDocId === gigId) return true;
    if (gigId && (req.pdfPayload?.gigId === gigId || req.pdfPayload?.id === gigId)) return true;
    if (reference && req.docSummary?.reference === reference) return true;
    return false;
  });
  matches.sort((a, b) => requestTimestampSec(b) - requestTimestampSec(a));
  return matches[0] || null;
}

function buildPieceState({ docType, sourceCollection, docId, reference, sourceDoc, fallbackReq }) {
  const refLabel = reference || sourceDoc?.numero || fallbackReq?.docSummary?.reference || '';
  const hasDocStatus = Boolean(sourceDoc?.signatureStatus || sourceDoc?.signedPdfPath);
  const sigStatus = hasDocStatus
    ? (sourceDoc.signatureStatus || (sourceDoc.signedPdfPath ? 'signed' : ''))
    : (fallbackReq?.status || '');

  return {
    docType,
    sourceCollection,
    docId: docId || sourceDoc?.id || fallbackReq?.sourceDocId || '',
    reference: refLabel,
    signatureStatus: sigStatus,
    signedPdfPath: sourceDoc?.signedPdfPath || fallbackReq?.signedPdfPath || '',
    signedByName: sourceDoc?.signedByName || fallbackReq?.signedByName || '',
    signedAt: sourceDoc?.signedAt || fallbackReq?.signedAt || null,
    signatureRole: sourceDoc?.signatureRole || fallbackReq?.targetRole || '',
    signatureComment: sourceDoc?.signatureComment || fallbackReq?.comment || '',
    signatureRequestId: sourceDoc?.signatureRequestId || fallbackReq?.id || '',
    documentData: sourceDoc || fallbackReq?.pdfPayload || null,
    defaultFilename: buildSignedDocFilename(docType, refLabel)
  };
}

/**
 * Résout proprement les 3 pièces signables d'un dossier sans aucune collision entre Devis, Contrat et Facture.
 */
export function resolveGigDocumentsSignatures({ gig = null, quoteDoc = null, invoiceDoc = null, signatureRequests = [] } = {}) {
  const reqList = Array.isArray(signatureRequests) ? signatureRequests : [];
  const gigId = gig?.id || '';

  const quoteReq = pickLatestMatchingRequest(reqList, 'devis', {
    docId: gig?.quoteId || '',
    gigId,
    reference: gig?.quoteNumber || ''
  });
  const invoiceReq = pickLatestMatchingRequest(reqList, 'facture', {
    docId: gig?.invoiceId || '',
    gigId,
    reference: gig?.invoiceNumber || ''
  });
  const contractReq = pickLatestMatchingRequest(reqList, 'contrat', {
    docId: gigId,
    gigId,
    reference: gig?.contractNumber || ''
  });

  // Protection contre un éventuel ancien résidu devis/facture stocké sur les champs plats de `gigs_pipeline`
  const gigReqMatch = gig?.signatureRequestId
    ? reqList.find((req) => req?.id === gig.signatureRequestId)
    : null;
  const isLegacyNonContractOnGig = Boolean(gigReqMatch && gigReqMatch.docType && gigReqMatch.docType !== 'contrat');
  const contractSource = isLegacyNonContractOnGig ? null : gig;

  return {
    devis: buildPieceState({
      docType: 'devis',
      sourceCollection: 'invoices',
      docId: gig?.quoteId || '',
      reference: gig?.quoteNumber || '',
      sourceDoc: quoteDoc,
      fallbackReq: quoteReq
    }),
    contrat: buildPieceState({
      docType: 'contrat',
      sourceCollection: 'gigs_pipeline',
      docId: gigId,
      reference: gig?.contractNumber || '',
      sourceDoc: contractSource,
      fallbackReq: contractReq
    }),
    facture: buildPieceState({
      docType: 'facture',
      sourceCollection: 'invoices',
      docId: gig?.invoiceId || '',
      reference: gig?.invoiceNumber || '',
      sourceDoc: invoiceDoc,
      fallbackReq: invoiceReq
    })
  };
}
