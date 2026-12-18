/**
 * Moteur unifié de rendu PDF (aperçu non signé et document final signé)
 * pour Devis, Factures, Contrats et Attestations officielles.
 * Ne lit jamais automatiquement aucune URL de signature globale :
 * seule une image explicitement transmise par le signataire connecté est apposée.
 */

import { jsPDF } from 'jspdf';
import { generateInvoicePDF } from './invoicePdfGenerator.js';
import { generateContractPDF } from './contractPdfGenerator.js';

/** Formate la mention légale fine de bas de page apposée lors de la validation électronique. */
export function buildElectronicSignatureFooter({ signerName, signerTitle, signedAt = new Date(), locale = 'fr' }) {
  const dateObj = signedAt?.toDate ? signedAt.toDate() : new Date(signedAt);
  const safeDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const isPt = String(locale || 'fr').toLowerCase().startsWith('pt');
  const bcp47 = isPt ? 'pt-BR' : 'fr-FR';
  const dateStr = safeDate.toLocaleDateString(bcp47, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timeStr = safeDate.toLocaleTimeString(bcp47, { hour: '2-digit', minute: '2-digit' });
  const safeName = String(signerName || '').trim() || (isPt ? 'Dirigente' : 'Dirigeant');
  const safeTitle = String(signerTitle || '').trim() || (isPt ? 'Diretoria' : 'Bureau');

  if (isPt) {
    return `Validado e assinado eletronicamente por ${safeName}, ${safeTitle}, em ${dateStr} às ${timeStr}`;
  }
  return `Validé et signé électroniquement par ${safeName}, ${safeTitle}, le ${dateStr} à ${timeStr}`;
}

/** Génère un PDF d'attestation / reçu officiel générique (avec signature optionnelle explicite). */
function generateOfficialAttestationPdf(payload = {}, associationSettings = {}, options = {}) {
  const doc = new jsPDF();
  const isPt = String(options.locale || associationSettings.defaultLanguage || 'fr').toLowerCase().startsWith('pt');
  const assocName = associationSettings.nom || associationSettings.associationName || 'O GIRADOR';
  const assocAddr = associationSettings.adresseSiegeSocial || associationSettings.adresse || '';
  const title = payload.title || (isPt ? 'ATESTADO / RECIBO OFICIAL' : 'ATTESTATION / REÇU OFFICIEL');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(139, 42, 26);
  doc.text(String(title).toUpperCase(), 105, 28, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(50, 50, 50);
  doc.text(assocName, 105, 36, { align: 'center' });
  if (assocAddr) {
    doc.setFontSize(8.5);
    doc.text(assocAddr, 105, 42, { align: 'center' });
  }

  doc.setDrawColor(139, 42, 26);
  doc.line(20, 48, 190, 48);

  let yPos = 60;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(24, 23, 22);
  if (payload.reference) {
    doc.text(`${isPt ? 'Referência' : 'Référence'} : ${payload.reference}`, 20, yPos);
    yPos += 7;
  }
  if (payload.recipientName) {
    doc.text(`${isPt ? 'Destinatário' : 'Bénéficiaire'} : ${payload.recipientName}`, 20, yPos);
    yPos += 7;
  }
  if (payload.amount !== undefined && payload.amount !== null && payload.amount !== '') {
    doc.text(`${isPt ? 'Valor' : 'Montant'} : ${payload.amount}`, 20, yPos);
    yPos += 7;
  }

  yPos += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const body = payload.bodyText || payload.notes || (isPt
    ? `A associação ${assocName} confirma os dados registrados neste documento oficial.`
    : `L'association ${assocName} atteste de l'exactitude des éléments consignés sur ce document officiel.`);
  const lines = doc.splitTextToSize(String(body), 170);
  doc.text(lines, 20, yPos);
  yPos += lines.length * 5 + 16;

  doc.setDrawColor(180, 180, 180);
  doc.rect(20, yPos, 85, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`${isPt ? 'Pela associação' : 'Pour'} ${assocName}`, 24, yPos + 7);

  if (options.signatureImage?.dataUrl && options.signatureImage?.format) {
    try {
      doc.addImage(options.signatureImage.dataUrl, options.signatureImage.format, 24, yPos + 10, 38, 18);
    } catch (err) {
      console.warn('generateOfficialAttestationPdf - Insertion signature impossible :', err);
    }
  } else {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.text(isPt ? 'Assinatura / Carimbo' : 'Cachet / Signature', 24, yPos + 19);
  }

  if (options.signatureStampLine) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 90, 90);
    doc.text(options.signatureStampLine, 105, 279, { align: 'center' });
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
  doc.text(assocName, 105, 285, { align: 'center' });
  return doc;
}

/**
 * Génère le document `jsPDF` correspondant à un `docType` (`devis` | `facture` | `contrat` | `attestation`).
 * Si `signatureImage` est omis, produit un document strictement sans signature.
 */
export async function renderSignatureDocumentPdf({
  docType = 'facture',
  pdfPayload = {},
  associationSettings = {},
  signatureImage = null,
  signerName = '',
  signerTitle = '',
  signedAt = null,
  locale = 'fr'
}) {
  const signatureStampLine = signatureImage
    ? buildElectronicSignatureFooter({ signerName, signerTitle, signedAt: signedAt || new Date(), locale })
    : '';

  const renderOptions = {
    lang: locale,
    signatureImage: signatureImage || null,
    signatureStampLine
  };

  if (docType === 'contrat') {
    return generateContractPDF(pdfPayload, associationSettings, renderOptions);
  }
  if (docType === 'attestation') {
    return generateOfficialAttestationPdf(pdfPayload, associationSettings, { ...renderOptions, locale });
  }
  return generateInvoicePDF(
    { ...pdfPayload, type: docType === 'devis' ? 'devis' : 'facture' },
    associationSettings,
    renderOptions
  );
}

/** Construit un nom de fichier PDF propre à partir du type et de la référence. */
export function buildSignedPdfFilename(docType = 'document', docSummary = {}) {
  const prefixMap = { devis: 'Devis', facture: 'Facture', contrat: 'Contrat', attestation: 'Attestation' };
  const prefix = prefixMap[docType] || 'Document';
  const ref = String(docSummary?.reference || docSummary?.title || 'officiel').replace(/[^a-zA-Z0-9_-]/g, '_');
  const recipient = String(docSummary?.recipientName || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  return [prefix, ref, recipient].filter(Boolean).join('_').slice(0, 90) + '_signe.pdf';
}
