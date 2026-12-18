import { jsPDF } from 'jspdf';
import { loadImageAsBase64 } from './pdfImageLoader.js';
import { resolveContractPdfContext } from './contractPdfI18n.js';
import { formatPdfDate } from './invoicePdfI18n.js';
import { parseAmountFloat } from './treasuryMathUtils.js';
import { CONTRACT_BLANK, drawProviderHeader, drawClientHeader, drawArticle, drawSignatureArea } from './contractPdfBlocks.js';

// Compatibilité : l'ancien chargeur d'image restait exporté depuis ce module
export { loadImageAsBase64 };

/**
 * Retourne la première valeur textuelle non vide (sans espaces superflus) ou la valeur de remplacement.
 */
const firstText = (values, fallback = '') => values.map((value) => String(value || '').trim()).find(Boolean) || fallback;

/**
 * Génère un Contrat de Prestation Scénique & Artistique 100% Dynamique (SaaS / Marque Blanche),
 * bilingue FR / PT-BR, avec incrustation de la signature numérisée du représentant légal.
 *
 * @param {Object} gigData Données du dossier de prestation / événement
 * @param {Object} associationSettings Paramètres globaux de l'association
 * @param {Object} [options={}] Options optionnelles (`lang`, `locale`, `currency`)
 * @returns {Promise<jsPDF>} Le document jsPDF généré
 */
export async function generateContractPDF(gigData = {}, associationSettings = {}, options = {}) {
  const doc = new jsPDF();
  const ctx = resolveContractPdfContext(associationSettings, options);
  const { labels, formatMoney, dateLocale, structure, taxMention, legalId } = ctx;

  const provider = {
    name: firstText([associationSettings.nom, associationSettings.associationName, associationSettings.legalName], CONTRACT_BLANK),
    address: firstText([associationSettings.adresseSiegeSocial, associationSettings.adresse, associationSettings.publicContactAddress], CONTRACT_BLANK),
    legalId: legalId || CONTRACT_BLANK,
    email: firstText([associationSettings.emailOfficiel, associationSettings.email, associationSettings.publicContactEmail], CONTRACT_BLANK),
    phone: firstText([associationSettings.telephone, associationSettings.phone, associationSettings.publicContactPhone], CONTRACT_BLANK)
  };
  const client = {
    name: firstText([gigData.organizer, gigData.client?.nom], CONTRACT_BLANK),
    place: firstText([gigData.location, gigData.client?.adresse], CONTRACT_BLANK),
    email: firstText([gigData.contactEmail, gigData.client?.email], CONTRACT_BLANK),
    phone: firstText([gigData.contactPhone, gigData.client?.phone], CONTRACT_BLANK),
    siret: firstText([gigData.clientSiret, gigData.client?.siret])
  };
  const representative = [ctx.representativeName, ctx.representativeRole].filter(Boolean).join(', ');
  const clause = firstText([associationSettings.clauseSpecifique, associationSettings.legalClause]);
  const contractNumber = firstText([gigData.contractNumber]);

  // Signature numérisée uniquement si explicitement fournie par le signataire connecté (zéro lecture globale)
  const signature = options.signatureImage || null;

  const headerEndY = drawProviderHeader(doc, ctx, provider);
  drawClientHeader(doc, ctx, client);

  // Titre du document et numéro de contrat
  let yPos = Math.max(headerEndY + 10, 72);
  doc.setDrawColor(139, 42, 26);
  doc.setLineWidth(1);
  doc.line(20, yPos, 190, yPos);

  yPos += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(24, 23, 22);
  doc.text(labels.contractTitle, 105, yPos, { align: 'center' });
  if (contractNumber) {
    yPos += 7;
    doc.setFontSize(11);
    doc.text(labels.contractNumber(contractNumber), 105, yPos, { align: 'center' });
  }

  // Préambule : les parties
  yPos += 12;
  doc.setFontSize(10);
  doc.text(labels.parties, 20, yPos);
  yPos += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 40);
  const partyTexts = [
    labels.providerParty({ name: provider.name, structure, legalId: provider.legalId, address: provider.address, representative }),
    labels.clientParty({ name: client.name, siret: client.siret })
  ];
  partyTexts.forEach((partyText) => {
    const partyLines = doc.splitTextToSize(partyText, 170);
    doc.text(partyLines, 20, yPos);
    yPos += partyLines.length * 4.5 + 3;
  });
  yPos += 3;

  // Articles : objet, conditions financières, clause spécifique éventuelle
  const articles = [
    {
      title: labels.article1Title,
      text: labels.article1Text({
        eventName: firstText([gigData.eventName, gigData.titre], labels.defaultEventName),
        eventDate: formatPdfDate(gigData.date, dateLocale) || CONTRACT_BLANK,
        place: client.place
      })
    },
    {
      title: labels.article2Title,
      text: labels.article2Text({ amount: formatMoney(parseAmountFloat(gigData.amount)), taxMention })
    }
  ];
  if (clause) articles.push({ title: labels.article3Title, text: clause });
  articles.forEach((article) => {
    yPos = drawArticle(doc, article, yPos);
  });

  drawSignatureArea(doc, ctx, { providerName: provider.name, representative, clientName: client.name, signature }, yPos);

  // Mention fine de validation électronique si contrat signé personnellement
  if (options.signatureStampLine) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(95, 95, 95);
    doc.text(options.signatureStampLine, 105, 279, { align: 'center' });
  }

  // Pied de page : mentions légales conditionnelles
  const footerParts = [`${labels.footerGeneratedBy} ${provider.name}`];
  if (structure) footerParts.push(structure);
  footerParts.push(`${labels.legalIdLabel} : ${provider.legalId}`);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
  doc.text(footerParts.join(' - '), 105, 285, { align: 'center' });

  return doc;
}

/**
 * Déclenche le téléchargement direct du Contrat PDF généré avec signatures numérisées.
 */
export async function downloadContractPDF(gigData = {}, associationSettings = {}, options = {}) {
  const doc = await generateContractPDF(gigData, associationSettings, options);
  const filename = `Contrat_${(gigData.eventName || 'prestation').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  doc.save(filename);
}
