import { jsPDF } from 'jspdf';
import { resolveInvoicePdfContext } from './invoicePdfI18n.js';
import { drawIssuerHeader, drawDocumentCartouche, drawClientBlock } from './invoicePdfBlocks.js';
import { drawLinesTable, drawTotalsBlock } from './invoicePdfTableBlocks.js';
import { drawPaymentBlock, drawSignatureBlock } from './invoicePdfPaymentBlocks.js';

/**
 * Génère le document PDF (Devis ou Facture) bilingue (FR/PT-BR) et multi-devises (EUR/BRL)
 * avec mentions légales conditionnelles et incrustation de la signature numérisée.
 *
 * @param {Object} invoice Objet Devis / Facture contenant les lignes et infos clients
 * @param {Object} associationSettings Paramètres globaux de l'association (Firestore)
 * @param {Object} [options={}] Options optionnelles (`lang`, `locale`, `currency`)
 * @returns {Promise<jsPDF>} Document jsPDF généré
 */
export async function generateInvoicePDF(invoice = {}, associationSettings = {}, options = {}) {
  const doc = new jsPDF();
  const ctx = resolveInvoicePdfContext(associationSettings, options);
  const isDevis = invoice.type === 'devis';

  const issuer = {
    name: associationSettings.nom || associationSettings.associationName || 'O GIRADOR',
    address: associationSettings.adresseSiegeSocial || associationSettings.adresse || associationSettings.publicContactAddress || '',
    email: associationSettings.emailOfficiel || associationSettings.email || associationSettings.publicContactEmail || '',
    phone: associationSettings.telephone || associationSettings.phone || associationSettings.publicContactPhone || ''
  };

  // Signature numérisée uniquement si explicitement fournie par le signataire connecté (zéro lecture globale)
  const signature = options.signatureImage || null;

  const lignes = Array.isArray(invoice.lignes) ? invoice.lignes : [];

  // Haut de page : émetteur, cartouche du document, destinataire
  const issuerEndY = drawIssuerHeader(doc, ctx, issuer, 20);
  drawDocumentCartouche(doc, ctx, invoice, isDevis);
  let yPos = Math.max(issuerEndY + 5, 58);
  const clientBoxHeight = drawClientBlock(doc, ctx, invoice.client || {}, yPos);
  yPos += clientBoxHeight + 6;

  // Corps : lignes, totaux (acompte / solde), règlement, signature
  const table = drawLinesTable(doc, ctx, lignes, yPos);
  yPos = drawTotalsBlock(doc, ctx, invoice, table.totalCents, table.yPos);
  yPos = drawPaymentBlock(doc, ctx, invoice, issuer.name, isDevis, yPos);
  drawSignatureBlock(doc, ctx, { issuerName: issuer.name, signature, isDevis }, yPos);

  // Mention fine de validation électronique si document signé personnellement
  if (options.signatureStampLine) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(95, 95, 95);
    doc.text(options.signatureStampLine, 105, 279, { align: 'center' });
  }

  // Pied de page conditionnel (sans champs français figés hors contexte FR/EUR)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
  doc.text(ctx.footerLine, 105, 285, { align: 'center' });

  return doc;
}

/**
 * Déclenche le téléchargement du PDF Devis / Facture généré avec signature numérisée.
 */
export async function downloadInvoicePDF(invoice, associationSettings = {}, options = {}) {
  const doc = await generateInvoicePDF(invoice, associationSettings, options);
  const filename = `${invoice.numero || invoice.type || 'document'}_${(invoice.client?.nom || 'client').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  doc.save(filename);
}
