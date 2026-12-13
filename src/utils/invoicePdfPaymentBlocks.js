/**
 * Blocs de mise en page du bas des devis et factures PDF :
 * conditions de règlement (coordonnées bancaires, pénalités de retard) et signature de l'émetteur.
 */

/**
 * Dessine le bloc « Conditions de règlement & coordonnées bancaires ».
 * Les pénalités de retard ne sont imprimées que pour les factures (jamais pour un devis).
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé (`iban`, `accountHolder`, `bic`, `latePaymentMention`)
 * @param {Object} invoice Devis ou facture (`notes`)
 * @param {string} issuerName Nom de l'émetteur
 * @param {boolean} isDevis `true` pour un devis
 * @param {number} startY Ordonnée du haut du bloc
 * @returns {number} Ordonnée sous le bloc
 */
export function drawPaymentBlock(doc, ctx, invoice, issuerName, isDevis, startY) {
  const { labels, iban, accountHolder, bic, latePaymentMention } = ctx;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  const bodyLines = [];
  if (iban) {
    bodyLines.push(`${labels.bankRefLabel} ${iban}`);
  } else {
    bodyLines.push(labels.defaultPaymentFallback(issuerName));
  }
  if (accountHolder) bodyLines.push(`${labels.accountHolderLabel} ${accountHolder}`);
  if (bic) bodyLines.push(`${labels.bicLabel} ${bic}`);
  const noteText = invoice.notes ? `${labels.notePrefix} ${invoice.notes}` : labels.defaultPaymentTerms;
  bodyLines.push(...doc.splitTextToSize(noteText, 160));

  doc.setFontSize(7);
  const lateLines = !isDevis && latePaymentMention ? doc.splitTextToSize(latePaymentMention, 160) : [];

  const boxHeight = 13 + bodyLines.length * 4 + (lateLines.length > 0 ? lateLines.length * 3.2 + 2 : 0) + 3;
  let yPos = startY;
  if (yPos + boxHeight > 275) {
    doc.addPage();
    yPos = 20;
  }

  doc.setDrawColor(220, 220, 220);
  doc.setFillColor(252, 251, 248);
  doc.rect(20, yPos, 170, boxHeight, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(24, 23, 22);
  doc.text(labels.paymentTermsTitle, 25, yPos + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(70, 70, 70);
  let cursorY = yPos + 13;
  bodyLines.forEach((line) => {
    doc.text(line, 25, cursorY);
    cursorY += 4;
  });

  if (lateLines.length > 0) {
    doc.setFontSize(7);
    doc.setTextColor(100, 100, 100);
    doc.text(lateLines, 25, cursorY + 2);
  }
  return yPos + boxHeight;
}

/**
 * Dessine le cadre de signature de l'émetteur (signature numérisée si disponible)
 * et, pour un devis, le cadre « Bon pour accord » du client.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé
 * @param {Object} options Paramètres (`issuerName`, `signature` `{dataUrl, format}`, `isDevis`)
 * @param {number} startY Ordonnée du haut du cadre
 */
export function drawSignatureBlock(doc, ctx, options, startY) {
  const { labels } = ctx;
  const { issuerName, signature, isDevis } = options;
  let boxY = startY + 4;
  if (boxY + 30 > 275) {
    doc.addPage();
    boxY = 20;
  }

  doc.setDrawColor(180, 180, 180);
  doc.setFillColor(255, 255, 255);
  doc.rect(20, boxY, 80, 28, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(24, 23, 22);
  doc.text(`${labels.forIssuer} ${issuerName}`, 23, boxY + 6);

  let signatureDrawn = false;
  if (signature) {
    try {
      doc.addImage(signature.dataUrl, signature.format, 23, boxY + 8, 35, 18);
      signatureDrawn = true;
    } catch (err) {
      console.warn('generateInvoicePDF - Erreur insertion signature :', err);
    }
  }
  if (!signatureDrawn) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.text(labels.signatureStamp, 23, boxY + 16);
  }

  if (isDevis) {
    doc.rect(115, boxY, 75, 28, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 23, 22);
    doc.text(labels.clientApproval, 120, boxY + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text(labels.dateLabel, 120, boxY + 13);
    doc.text(labels.clientSignatureLabel, 120, boxY + 20);
  }
}
