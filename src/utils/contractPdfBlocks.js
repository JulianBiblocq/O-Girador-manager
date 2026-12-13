/**
 * Blocs de mise en page du contrat de prestation PDF :
 * en-tête prestataire, encart organisateur, articles et zone de signatures.
 */

/** Valeur de remplacement imprimée pour toute donnée manquante. */
export const CONTRACT_BLANK = '__________________';

/** Couleur d'accent Cordel (rouge terre cuite). */
const CORDEL_RED = [139, 42, 26];

/**
 * Dessine l'en-tête du prestataire (association) à gauche.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé (`resolveContractPdfContext`)
 * @param {Object} provider Coordonnées (`name`, `address`, `legalId`, `email`, `phone`)
 * @returns {number} Ordonnée sous l'en-tête
 */
export function drawProviderHeader(doc, ctx, provider) {
  const { labels, structure, licenceSpectacle } = ctx;
  let yPos = 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...CORDEL_RED);
  doc.text(provider.name.toUpperCase(), 20, yPos);

  if (structure) {
    yPos += 5;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(structure, 20, yPos);
  }

  yPos += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(60, 60, 60);

  const detailLines = [
    ...doc.splitTextToSize(`${labels.headquarters} : ${provider.address}`, 85),
    `${labels.legalIdLabel} : ${provider.legalId}`
  ];
  if (licenceSpectacle) detailLines.push(...doc.splitTextToSize(`${labels.licenceLabel} ${licenceSpectacle}`, 85));
  detailLines.push(`${labels.emailLabel} : ${provider.email}`);
  detailLines.push(`${labels.phoneLabel} : ${provider.phone}`);

  detailLines.forEach((line) => {
    doc.text(line, 20, yPos);
    yPos += 4.2;
  });
  return yPos;
}

/**
 * Dessine l'encart de l'organisateur (client) à droite de l'en-tête.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé
 * @param {Object} client Coordonnées (`name`, `place`, `email`, `phone`, `siret`)
 */
export function drawClientHeader(doc, ctx, client) {
  const { labels } = ctx;
  const boxX = 115;

  doc.setFillColor(248, 246, 240);
  doc.setDrawColor(200, 190, 175);
  doc.rect(boxX - 5, 20, 80, 46, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(24, 23, 22);
  doc.text(labels.organizerTitle, boxX, 27);
  doc.text(client.name, boxX, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 70, 70);
  const rows = [];
  if (client.place !== CONTRACT_BLANK) rows.push(...doc.splitTextToSize(`${labels.placeLabel} : ${client.place}`, 72));
  rows.push(`${labels.emailLabel} : ${client.email}`);
  rows.push(`${labels.phoneLabel} : ${client.phone}`);
  if (client.siret) rows.push(`${labels.clientSiretLabel} : ${client.siret}`);

  let rowY = 40;
  rows.forEach((row) => {
    doc.text(row, boxX, rowY);
    rowY += 4;
  });
}

/**
 * Dessine un article (titre rouge Cordel + texte sur 170 mm) avec saut de page automatique.
 *
 * @param {Object} doc Document jsPDF
 * @param {{ title: string, text: string }} article Contenu de l'article
 * @param {number} startY Ordonnée de départ
 * @returns {number} Ordonnée sous l'article
 */
export function drawArticle(doc, article, startY) {
  const textLines = doc.splitTextToSize(article.text, 170);
  let yPos = startY;
  if (yPos + 6 + textLines.length * 4.5 > 275) {
    doc.addPage();
    yPos = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...CORDEL_RED);
  doc.text(article.title, 20, yPos);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 40);
  doc.text(textLines, 20, yPos + 6);
  return yPos + 6 + textLines.length * 4.5 + 6;
}

/**
 * Dessine la zone de signatures : cadre prestataire (représentant légal et signature numérisée)
 * et cadre organisateur.
 *
 * @param {Object} doc Document jsPDF
 * @param {Object} ctx Contexte localisé
 * @param {Object} parties `providerName`, `representative`, `clientName`, `signature` `{dataUrl, format}`
 * @param {number} startY Ordonnée de départ (hors saut de page)
 */
export function drawSignatureArea(doc, ctx, parties, startY) {
  const { labels } = ctx;
  let sigY = Math.max(startY + 8, 215);
  if (sigY + 45 > 280) {
    doc.addPage();
    sigY = 25;
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 80);
  doc.text(labels.madeAt, 20, sigY);

  sigY += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(24, 23, 22);

  doc.rect(20, sigY, 80, 36);
  doc.text(doc.splitTextToSize(`${labels.forProvider} ${parties.providerName}`, 74)[0], 23, sigY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(labels.approval, 23, sigY + 11);

  let imageY = sigY + 14;
  if (parties.representative) {
    const representativeLines = doc.splitTextToSize(`${labels.legalRepresentative} ${parties.representative}`, 74);
    doc.text(representativeLines.slice(0, 2), 23, sigY + 15);
    imageY = sigY + 15 + Math.min(representativeLines.length, 2) * 3.6;
  }

  let signatureDrawn = false;
  if (parties.signature) {
    try {
      doc.addImage(parties.signature.dataUrl, parties.signature.format, 23, imageY, 38, Math.min(18, sigY + 35 - imageY));
      signatureDrawn = true;
    } catch (err) {
      console.warn("generateContractPDF - Impossible d'insérer l'image de la signature :", err);
    }
  }
  if (!signatureDrawn) doc.text(labels.signatureStamp, 23, imageY + 4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.rect(110, sigY, 80, 36);
  doc.text(doc.splitTextToSize(`${labels.forOrganizer} ${parties.clientName}`, 74)[0], 113, sigY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(labels.approval, 113, sigY + 11);
  doc.text(labels.signatureStamp, 113, sigY + 18);
}
