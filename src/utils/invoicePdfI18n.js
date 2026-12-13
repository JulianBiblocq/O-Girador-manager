/**
 * Dictionnaire bilingue FR / PT-BR et résolution des mentions légales conditionnelles
 * pour le générateur PDF de devis et factures (`invoicePdfGenerator.js`).
 */

import { resolveCurrencyCode, formatCurrencyAmount, toIsoDateString } from './treasuryMathUtils.js';

const PDF_LABELS = {
  fr: {
    quote: 'DEVIS',
    invoice: 'FACTURE',
    numberPrefix: 'N°',
    issueDate: "Date d'émission :",
    recipient: 'DESTINATAIRE :',
    unspecifiedClient: 'Client non spécifié',
    emailLabel: 'Email :',
    phoneLabel: 'Tél :',
    colDescription: 'DESCRIPTION / PRESTATION',
    colQty: 'QTÉ',
    colUnitPrice: 'P.U. NET',
    colTotal: 'TOTAL',
    defaultLineDesc: 'Prestation artistique',
    totalNetToPay: 'TOTAL NET À PAYER :',
    paymentTermsTitle: 'CONDITIONS DE RÈGLEMENT & COORDONNÉES BANCAIRES :',
    bankRefLabel: 'RIB / IBAN :',
    defaultPaymentFallback: (name) => `Règlement par virement bancaire ou chèque à l'ordre de "${name}".`,
    notePrefix: 'Note :',
    defaultPaymentTerms: 'Paiement à réception de facture. Aucun escompte accordé pour paiement anticipé.',
    forIssuer: "POUR L'ÉMETTEUR :",
    signatureStamp: 'Signature & Cachet Officiel',
    clientApproval: 'BON POUR ACCORD (CLIENT)',
    dateLabel: 'Date :',
    clientSignatureLabel: 'Signature & Cachet du client :',
    footerEditedBy: 'Document édité par',
    legalIdLabel: 'SIRET / RNA',
    defaultStructureFr: 'Association Loi 1901',
    defaultVatFr: 'TVA non applicable, art. 261-7-1° du CGI',
    clientSiretLabel: 'SIRET client :',
    dueDateLabel: 'Échéance :',
    quoteValidityLabel: "Valable jusqu'au :",
    depositLabel: (pct) => (pct > 0 ? `Acompte (${pct} %)` : 'Acompte'),
    balanceLabel: 'Solde à régler :',
    accountHolderLabel: 'Titulaire du compte :',
    bicLabel: 'BIC :',
    licenceLabel: "Licence d'entrepreneur de spectacles n°",
    defaultLateFees: "En cas de retard de paiement : pénalités de retard exigibles dès le lendemain de l'échéance (taux égal à 3 fois le taux d'intérêt légal) et indemnité forfaitaire de 40 € pour frais de recouvrement (art. L441-10 du Code de commerce)."
  },
  pt: {
    quote: 'ORÇAMENTO',
    invoice: 'FATURA',
    numberPrefix: 'N.º',
    issueDate: 'Data de emissão:',
    recipient: 'DESTINATÁRIO:',
    unspecifiedClient: 'Cliente não especificado',
    emailLabel: 'E-mail:',
    phoneLabel: 'Tel.:',
    colDescription: 'DESCRIÇÃO / SERVIÇO',
    colQty: 'QTD.',
    colUnitPrice: 'PREÇO UNIT.',
    colTotal: 'TOTAL',
    defaultLineDesc: 'Apresentação artística',
    totalNetToPay: 'TOTAL LÍQUIDO A PAGAR:',
    paymentTermsTitle: 'CONDIÇÕES DE PAGAMENTO E DADOS BANCÁRIOS:',
    bankRefLabel: 'Dados bancários / PIX / IBAN:',
    defaultPaymentFallback: (name) => `Pagamento por transferência bancária ou PIX em nome de "${name}".`,
    notePrefix: 'Observação:',
    defaultPaymentTerms: 'Pagamento no recebimento da fatura.',
    forIssuer: 'PELO EMITENTE:',
    signatureStamp: 'Assinatura e Carimbo Oficial',
    clientApproval: 'DE ACORDO (CLIENTE)',
    dateLabel: 'Data:',
    clientSignatureLabel: 'Assinatura do cliente:',
    footerEditedBy: 'Documento emitido por',
    legalIdLabel: 'CNPJ / Registro',
    defaultStructureFr: '',
    defaultVatFr: '',
    clientSiretLabel: 'CNPJ do cliente:',
    dueDateLabel: 'Vencimento:',
    quoteValidityLabel: 'Válido até:',
    depositLabel: (pct) => (pct > 0 ? `Sinal (${pct}%)` : 'Sinal'),
    balanceLabel: 'Saldo a pagar:',
    accountHolderLabel: 'Titular da conta:',
    bicLabel: 'BIC / SWIFT:',
    licenceLabel: 'Licença de espetáculos nº',
    defaultLateFees: ''
  }
};

/**
 * Formate une date (Timestamp Firestore, `{ seconds }`, `Date`, chaîne ISO) pour un PDF sans jamais
 * produire « Invalid Date ».
 *
 * @param {*} value Date brute
 * @param {string} [dateLocale='fr-FR'] Locale d'affichage (`fr-FR` ou `pt-BR`)
 * @returns {string} Date `JJ/MM/AAAA` localisée ou chaîne vide si illisible
 */
export function formatPdfDate(value, dateLocale = 'fr-FR') {
  let date = null;
  if (value instanceof Date) {
    date = value;
  } else if (value && typeof value.toDate === 'function') {
    date = value.toDate();
  } else if (value && typeof value.seconds === 'number') {
    date = new Date(value.seconds * 1000);
  } else {
    const [year, month, day] = toIsoDateString(value).split('-').map(Number);
    date = year ? new Date(year, month - 1, day) : null;
  }
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(dateLocale, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * Résout la langue active (`fr` | `pt`) pour l'édition PDF à partir des options ou du navigateur.
 *
 * @param {Object} [options={}] Options éventuelles (`lang` ou `locale`)
 * @param {Object} [associationSettings={}] Paramètres de l'association
 * @returns {'fr'|'pt'} Code langue normalisé
 */
export function resolveInvoicePdfLanguage(options = {}, associationSettings = {}) {
  const explicit = options.lang || options.locale || associationSettings?.lang || associationSettings?.locale || '';
  if (explicit) {
    return String(explicit).toLowerCase().startsWith('pt') ? 'pt' : 'fr';
  }
  if (typeof document !== 'undefined' && document.documentElement?.lang) {
    return document.documentElement.lang.toLowerCase().startsWith('pt') ? 'pt' : 'fr';
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('preferredLanguage') || '';
      if (saved.toLowerCase().startsWith('pt')) return 'pt';
    }
  } catch {
    // Ignore en environnement sans localStorage
  }
  return 'fr';
}

/**
 * Prépare le contexte complet (libellés, devise, mentions légales conditionnelles) pour le PDF.
 * Les mentions françaises Loi 1901 / CGI ne sont jamais imposées hors contexte FR/EUR ou si surchargées.
 *
 * @param {Object} associationSettings Paramètres d'association
 * @param {Object} [options={}] Options (`lang`, `locale`, `currency`)
 * @returns {Object} Contexte localisé prêt pour `generateInvoicePDF`
 */
export function resolveInvoicePdfContext(associationSettings = {}, options = {}) {
  const lang = resolveInvoicePdfLanguage(options, associationSettings);
  const labels = PDF_LABELS[lang] || PDF_LABELS.fr;
  const currency = resolveCurrencyCode(options.currency ? { currency: options.currency } : associationSettings);
  const isFrenchEurContext = lang === 'fr' && currency === 'EUR';

  const legalId = associationSettings.siret || associationSettings.rna || associationSettings.cnpj || '';
  const structure =
    associationSettings.structureJuridique ||
    associationSettings.legalForm ||
    (isFrenchEurContext ? labels.defaultStructureFr : '');
  const taxMention =
    associationSettings.legalMentions ||
    associationSettings.mentionTVA ||
    (isFrenchEurContext ? labels.defaultVatFr : '');

  // Les espaces insécables fines (U+202F / U+00A0) des locales ne sont pas encodables par la police PDF standard
  const formatMoney = (amount) => formatCurrencyAmount(amount, { currency, locale: lang }).replace(/[\u202f\u00a0]/g, ' ');
  const dateLocale = lang === 'pt' ? 'pt-BR' : 'fr-FR';

  const footerParts = [`${labels.footerEditedBy} ${associationSettings.nom || associationSettings.associationName || 'O GIRADOR'}`];
  if (structure) footerParts.push(structure);
  if (legalId) footerParts.push(`${labels.legalIdLabel} : ${legalId}`);

  return {
    lang,
    labels,
    currency,
    dateLocale,
    legalId,
    structure,
    taxMention,
    formatMoney,
    licenceSpectacle: String(associationSettings.licenceSpectacle || '').trim(),
    accountHolder: String(associationSettings.titulaireCompte || '').trim(),
    bic: String(associationSettings.bic || '').trim(),
    iban: String(associationSettings.ribIban || associationSettings.iban || '').trim(),
    latePaymentMention: associationSettings.latePaymentMention || associationSettings.legalLateFees || (isFrenchEurContext ? labels.defaultLateFees : ''),
    footerLine: footerParts.join(' - ')
  };
}
