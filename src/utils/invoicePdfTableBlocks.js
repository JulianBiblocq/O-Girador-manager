/**
 * Blocs de mise en page du corps des devis et factures PDF :
 * tableau des lignes (calcul en centimes entiers) et bloc des totaux / acompte / solde.
 */

import { toCents, fromCents } from './treasuryMathUtils.js';

/**
 * Dessine le tableau des lignes et calcule le total exact en centimes.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé
 * @param {Array<Object>} lignes Lignes du devis ou de la facture
 * @param {number} startY Ordonnée du haut du tableau
 * @returns {{ yPos: number, totalCents: number }} Ordonnée de fin et total en centimes
 */
export function drawLinesTable(doc, ctx, lignes, startY) {
  const { labels, formatMoney } = ctx;
  doc.setLineWidth(0.2);
  doc.setFillColor(45, 106, 79);
  doc.rect(20, startY, 170, 7, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(labels.colDescription, 23, startY + 5);
  doc.text(labels.colQty, 135, startY + 5, { align: 'right' });
  doc.text(labels.colUnitPrice, 160, startY + 5, { align: 'right' });
  doc.text(labels.colTotal, 187, startY + 5, { align: 'right' });

  let yPos = startY + 7;
  let totalCents = 0;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 30, 30);

  lignes.forEach((item, index) => {
    if (yPos > 240) {
      doc.addPage();
      yPos = 20;
    }
    const quantity = parseFloat(item.quantite) || 1;
    const unitPrice = parseFloat(item.prixUnitaire) || 0;
    const lineCents = toCents(quantity * unitPrice);
    totalCents += lineCents;

    if (index % 2 === 1) {
      doc.setFillColor(248, 248, 246);
      doc.rect(20, yPos, 170, 7, 'F');
    }
    const descriptionLines = doc.splitTextToSize(item.description || labels.defaultLineDesc, 105);
    doc.text(descriptionLines, 23, yPos + 5);
    doc.text(quantity.toString(), 135, yPos + 5, { align: 'right' });
    doc.text(formatMoney(unitPrice), 160, yPos + 5, { align: 'right' });
    doc.text(formatMoney(fromCents(lineCents)), 187, yPos + 5, { align: 'right' });
    yPos += Math.max(7, descriptionLines.length * 4.5);
  });

  doc.setDrawColor(200, 200, 200);
  doc.line(20, yPos, 190, yPos);
  return { yPos, totalCents };
}

/**
 * Dessine le bloc « Total net à payer » avec, si un acompte est défini,
 * les lignes « Acompte (x %) » et « Solde à régler », ainsi que les mentions fiscales.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé
 * @param {Object} invoice Devis ou facture (`acomptePct`, `acompteMontant`, `soldeMontant`)
 * @param {number} totalCents Total des lignes en centimes
 * @param {number} lineEndY Ordonnée de fin du tableau
 * @returns {number} Ordonnée sous le bloc des totaux
 */
export function drawTotalsBlock(doc, ctx, invoice, totalCents, lineEndY) {
  const { labels, formatMoney, structure, taxMention } = ctx;
  const depositCents = toCents(invoice.acompteMontant);
  const hasDeposit = depositCents > 0;
  const hasExplicitBalance = invoice.soldeMontant !== undefined && invoice.soldeMontant !== null && invoice.soldeMontant !== '';
  const balanceCents = hasExplicitBalance ? toCents(invoice.soldeMontant) : totalCents - depositCents;
  const totalY = lineEndY + 6;
  const boxHeight = hasDeposit ? 30 : 16;

  doc.setFillColor(248, 246, 240);
  doc.setDrawColor(200, 190, 175);
  doc.rect(120, totalY, 70, boxHeight, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(24, 23, 22);
  doc.text(labels.totalNetToPay, 123, totalY + 10);
  doc.setTextColor(45, 106, 79);
  doc.text(formatMoney(fromCents(totalCents)), 187, totalY + 10, { align: 'right' });

  if (hasDeposit) {
    const depositPct = Number(invoice.acomptePct) || 0;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60, 60, 60);
    doc.text(labels.depositLabel(depositPct), 123, totalY + 17);
    doc.text(formatMoney(fromCents(depositCents)), 187, totalY + 17, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 23, 22);
    doc.text(labels.balanceLabel, 123, totalY + 25);
    doc.text(formatMoney(fromCents(balanceCents)), 187, totalY + 25, { align: 'right' });
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 100, 100);
  if (taxMention) doc.text(taxMention, 20, totalY + 4);
  if (structure) doc.text(`(${structure})`, 20, totalY + 8);
  return totalY + boxHeight + 4;
}
