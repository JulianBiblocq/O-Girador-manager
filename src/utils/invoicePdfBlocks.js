/**
 * Blocs de mise en page du haut de page des devis et factures PDF :
 * en-tête émetteur, cartouche numéro / dates et bloc destinataire.
 */

import { formatPdfDate } from './invoicePdfI18n.js';

/** Couleur d'accent Cordel (rouge terre cuite) utilisée pour les titres. */
const CORDEL_RED = [139, 42, 26];

/**
 * Dessine l'en-tête de l'émetteur (association) à gauche du document.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé (`resolveInvoicePdfContext`)
 * @param {Object} issuer Coordonnées de l'émetteur (`name`, `address`, `email`, `phone`)
 * @param {number} startY Ordonnée de départ
 * @returns {number} Nouvelle ordonnée sous l'en-tête
 */
export function drawIssuerHeader(doc, ctx, issuer, startY) {
  const { labels, structure, legalId, licenceSpectacle } = ctx;
  let yPos = startY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...CORDEL_RED);
  doc.text(issuer.name.toUpperCase(), 20, yPos);

  if (structure) {
    yPos += 5;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(structure, 20, yPos);
  }

  yPos += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(60, 60, 60);

  const detailLines = [];
  if (issuer.address) detailLines.push(...doc.splitTextToSize(issuer.address, 85));
  if (legalId) detailLines.push(`${labels.legalIdLabel} : ${legalId}`);
  if (licenceSpectacle) detailLines.push(...doc.splitTextToSize(`${labels.licenceLabel} ${licenceSpectacle}`, 85));
  if (issuer.email) detailLines.push(`${labels.emailLabel} ${issuer.email}`);
  if (issuer.phone) detailLines.push(`${labels.phoneLabel} ${issuer.phone}`);

  detailLines.forEach((line) => {
    doc.text(line, 20, yPos);
    yPos += 4.2;
  });
  return yPos;
}

/**
 * Dessine le cartouche de droite : type de document, numéro, date d'émission et échéance.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé
 * @param {Object} invoice Devis ou facture
 * @param {boolean} isDevis `true` pour un devis (libellé de validité au lieu d'échéance)
 */
export function drawDocumentCartouche(doc, ctx, invoice, isDevis) {
  const { labels, dateLocale } = ctx;
  const boxX = 115;
  const textX = 120;
  const dueDate = formatPdfDate(invoice.dateEcheance, dateLocale);
  const rawIssueDate = typeof invoice.dateEmission === 'string' ? invoice.dateEmission : '';
  const issueDate = formatPdfDate(invoice.dateEmission, dateLocale) || rawIssueDate || new Date().toLocaleDateString(dateLocale);

  doc.setFillColor(248, 246, 240);
  doc.setDrawColor(200, 190, 175);
  doc.rect(boxX, 20, 75, dueDate ? 32 : 26, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...CORDEL_RED);
  doc.text(isDevis ? labels.quote : labels.invoice, textX, 29);

  doc.setFontSize(10);
  doc.setTextColor(24, 23, 22);
  doc.text(`${labels.numberPrefix} ${invoice.numero || '0001'}`, textX, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`${labels.issueDate} ${issueDate}`, textX, 42);
  if (dueDate) {
    doc.text(`${isDevis ? labels.quoteValidityLabel : labels.dueDateLabel} ${dueDate}`, textX, 48);
  }
}

/**
 * Dessine le bloc destinataire (client) avec adresse, e-mail et SIRET / CNPJ client.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé
 * @param {Object} client Données du client
 * @param {number} yPos Ordonnée du haut du bloc
 * @returns {number} Hauteur occupée par le bloc
 */
export function drawClientBlock(doc, ctx, client, yPos) {
  const { labels } = ctx;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const addressLines = client.adresse ? doc.splitTextToSize(client.adresse, 68) : [];
  const siret = String(client.siret || '').trim();
  const extraRows = (client.email ? 1 : 0) + (siret ? 1 : 0);
  const boxHeight = Math.max(30, 17 + addressLines.length * 3.8 + extraRows * 4 + 3);

  doc.setFillColor(255, 255, 255);
  doc.rect(115, yPos, 75, boxHeight, 'F');
  doc.setDrawColor(...CORDEL_RED);
  doc.setLineWidth(0.5);
  doc.line(115, yPos, 115, yPos + boxHeight);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...CORDEL_RED);
  doc.text(labels.recipient, 120, yPos + 6);

  doc.setFontSize(10);
  doc.setTextColor(24, 23, 22);
  doc.text(client.nom || labels.unspecifiedClient, 120, yPos + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(60, 60, 60);
  let cursorY = yPos + 17;
  if (addressLines.length > 0) {
    doc.text(addressLines, 120, cursorY);
    cursorY += addressLines.length * 3.8;
  }
  if (client.email) {
    doc.text(`${labels.emailLabel} ${client.email}`, 120, cursorY);
    cursorY += 4;
  }
  if (siret) {
    doc.text(`${labels.clientSiretLabel} ${siret}`, 120, cursorY);
  }
  return boxHeight;
}
