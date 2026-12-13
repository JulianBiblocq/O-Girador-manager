/**
 * Dictionnaire bilingue FR / PT-BR et résolution du contexte (langue, devise, mentions légales)
 * pour le générateur PDF de contrat de prestation (`contractPdfGenerator.js`).
 */

import { resolveInvoicePdfLanguage } from './invoicePdfI18n.js';
import { resolveCurrencyCode, formatCurrencyAmount } from './treasuryMathUtils.js';

const CONTRACT_LABELS = {
  fr: {
    contractTitle: 'CONTRAT DE PRESTATION SCÉNIQUE & ARTISTIQUE',
    contractNumber: (number) => `CONTRAT N° ${number}`,
    headquarters: 'Siège social',
    legalIdLabel: 'SIRET / RNA',
    emailLabel: 'Email',
    phoneLabel: 'Tél',
    licenceLabel: "Licence d'entrepreneur de spectacles n°",
    organizerTitle: "L'ORGANISATEUR (CLIENT) :",
    placeLabel: 'Lieu',
    clientSiretLabel: 'SIRET client',
    parties: 'ENTRE LES SOUSSIGNÉS :',
    providerParty: ({ name, structure, legalId, address, representative }) =>
      `1. D'une part, l'organisme "${name}"${structure ? ` (${structure})` : ''}, SIRET/RNA N° ${legalId}, dont le siège social est situé à ${address}${representative ? `, représenté par ${representative}` : ''}, ci-après dénommé "Le Prestataire".`,
    clientParty: ({ name, siret }) =>
      `2. D'autre part, la structure "${name}"${siret ? `, SIRET N° ${siret}` : ''}, représentée par son responsable habilité, ci-après dénommée "L'Organisateur".`,
    article1Title: 'ARTICLE 1 : OBJET DE LA PRESTATION',
    article1Text: ({ eventName, eventDate, place }) =>
      `Le Prestataire s'engage à assurer la prestation artistique intitulée "${eventName}" prévue le ${eventDate} à l'adresse suivante : ${place}.`,
    article2Title: 'ARTICLE 2 : CONDITIONS FINANCIÈRES & RÈGLEMENT',
    article2Text: ({ amount, taxMention }) =>
      `En contrepartie de la prestation fournie, L'Organisateur s'engage à verser au Prestataire le montant total convenu de ${amount} Net${taxMention ? ` (${taxMention})` : ''}. Le règlement s'effectuera par virement bancaire ou chèque à réception de la facture.`,
    article3Title: 'ARTICLE 3 : CLAUSE SPÉCIFIQUE & CONSIGNES PARTICULIÈRES',
    defaultEventName: 'Prestation artistique',
    madeAt: 'Fait à __________________________, le __________________________ en deux exemplaires originaux.',
    forProvider: 'Pour Le Prestataire :',
    forOrganizer: "Pour L'Organisateur :",
    legalRepresentative: 'Représentant légal :',
    approval: 'Mention "Lu et approuvé - Bon pour accord"',
    signatureStamp: 'Signature & Cachet :',
    footerGeneratedBy: 'Document légal généré par',
    defaultStructure: 'Association Loi 1901',
    defaultTaxMention: 'Exonération de TVA pour les organismes à but non lucratif'
  },
  pt: {
    contractTitle: 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS ARTÍSTICOS E CÊNICOS',
    contractNumber: (number) => `CONTRATO N.º ${number}`,
    headquarters: 'Sede',
    legalIdLabel: 'CNPJ / Registro',
    emailLabel: 'E-mail',
    phoneLabel: 'Tel.',
    licenceLabel: 'Licença de espetáculos nº',
    organizerTitle: 'O CONTRATANTE (CLIENTE):',
    placeLabel: 'Local',
    clientSiretLabel: 'CNPJ do cliente',
    parties: 'ENTRE AS PARTES:',
    providerParty: ({ name, structure, legalId, address, representative }) =>
      `1. De um lado, a organização "${name}"${structure ? ` (${structure})` : ''}, CNPJ/Registro nº ${legalId}, com sede em ${address}${representative ? `, representada por ${representative}` : ''}, doravante denominada "A Contratada".`,
    clientParty: ({ name, siret }) =>
      `2. De outro lado, a estrutura "${name}"${siret ? `, CNPJ nº ${siret}` : ''}, representada por seu responsável habilitado, doravante denominada "O Contratante".`,
    article1Title: 'CLÁUSULA 1: OBJETO DA PRESTAÇÃO',
    article1Text: ({ eventName, eventDate, place }) =>
      `A Contratada se compromete a realizar a apresentação artística intitulada "${eventName}" prevista para ${eventDate} no seguinte endereço: ${place}.`,
    article2Title: 'CLÁUSULA 2: CONDIÇÕES FINANCEIRAS E PAGAMENTO',
    article2Text: ({ amount, taxMention }) =>
      `Em contrapartida pela prestação realizada, O Contratante se compromete a pagar à Contratada o valor total acordado de ${amount} líquido${taxMention ? ` (${taxMention})` : ''}. O pagamento será feito por transferência bancária ou PIX no recebimento da fatura.`,
    article3Title: 'CLÁUSULA 3: CLÁUSULA ESPECÍFICA E INSTRUÇÕES PARTICULARES',
    defaultEventName: 'Apresentação artística',
    madeAt: 'Local e data: __________________________, __________________________, em duas vias de igual teor.',
    forProvider: 'Pela Contratada:',
    forOrganizer: 'Pelo Contratante:',
    legalRepresentative: 'Representante legal:',
    approval: 'Menção "Lido e de acordo"',
    signatureStamp: 'Assinatura e Carimbo:',
    footerGeneratedBy: 'Documento gerado por',
    defaultStructure: '',
    defaultTaxMention: ''
  }
};

/**
 * Prépare le contexte complet du contrat PDF : libellés, devise, formats et mentions légales.
 * Les mentions françaises (Loi 1901, exonération de TVA) ne s'appliquent qu'en contexte FR + EUR
 * et sont remplacées par les réglages de l'association lorsqu'ils existent.
 *
 * @param {Object} associationSettings Paramètres de l'association
 * @param {Object} [options={}] Options (`lang`, `locale`, `currency`)
 * @returns {Object} Contexte localisé pour `generateContractPDF`
 */
export function resolveContractPdfContext(associationSettings = {}, options = {}) {
  const lang = resolveInvoicePdfLanguage(options, associationSettings);
  const labels = CONTRACT_LABELS[lang] || CONTRACT_LABELS.fr;
  const currency = resolveCurrencyCode(options.currency ? { currency: options.currency } : associationSettings);
  const isFrenchEurContext = lang === 'fr' && currency === 'EUR';
  const clean = (value) => String(value || '').trim();

  return {
    lang,
    labels,
    currency,
    dateLocale: lang === 'pt' ? 'pt-BR' : 'fr-FR',
    // Espaces insécables fines (U+202F / U+00A0) remplacés : non encodables par la police PDF standard
    formatMoney: (amount) => formatCurrencyAmount(amount, { currency, locale: lang }).replace(/[\u202f\u00a0]/g, ' '),
    structure: clean(associationSettings.structureJuridique || associationSettings.legalForm) || (isFrenchEurContext ? labels.defaultStructure : ''),
    taxMention: clean(associationSettings.legalMentions || associationSettings.mentionTVA) || (isFrenchEurContext ? labels.defaultTaxMention : ''),
    legalId: clean(associationSettings.siret || associationSettings.rna || associationSettings.cnpj),
    licenceSpectacle: clean(associationSettings.licenceSpectacle),
    representativeName: clean(associationSettings.representantLegalNom),
    representativeRole: clean(associationSettings.representantLegalFonction)
  };
}
