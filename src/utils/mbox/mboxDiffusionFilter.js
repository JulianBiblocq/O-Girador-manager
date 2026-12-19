/**
 * Filtrage intelligent bilingue (FR / PT-BR) des messages `.mbox` pour le Pôle Diffusion :
 * exclusion du bruit système/bancaire/fournisseurs/interne et qualification
 * `deja_joue` vs `deja_echange`.
 */

export const WEBMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'orange.fr', 'wanadoo.fr', 'yahoo.fr', 'yahoo.com',
  'yahoo.com.br', 'hotmail.fr', 'hotmail.com', 'outlook.fr', 'outlook.com', 'live.fr',
  'live.com', 'free.fr', 'sfr.fr', 'laposte.net', 'proton.me', 'protonmail.com',
  'icloud.com', 'me.com', 'uol.com.br', 'bol.com.br', 'terra.com.br'
]);

const SYSTEM_LOCAL_RE = /(?:^|[._+-])(?:no[-_]?reply|ne[-_]?pas[-_]?repondre|nao[-_]?responda|mailer-daemon|postmaster|bounce|notifications?|alertes?|automatique)(?:$|[._+-])/i;
const NOISE_DOMAIN_RE = /(?:^|\.)(?:chorus-pro\.gouv\.fr|service-public\.fr|impots\.gouv\.fr|urssaf\.fr|ameli\.fr|google\.com|googleapis\.com|facebookmail\.com|linkedin\.com|twitter\.com|instagram\.com|stripe\.com|paypal\.com|helloasso\.com|laposte\.fr|chronopost\.fr|colissimo\.fr|dhl\.com|ups\.com|fedex\.com|mondialrelay\.fr|amazon\.|cdiscount\.|boulanger\.|credit-agricole\.|banquepopulaire\.|bnp\.|bnpparibas\.|societegenerale\.|labanquepostale\.|cic\.fr|lcl\.fr|maif\.fr|macif\.fr|axa\.fr|allianz\.fr|ovh\.com|ovhcloud\.com|infomaniak\.com|gandi\.net|dropbox\.com|brevo\.com|sendinblue\.com|mailchimp\.com|canva\.com)$/i;
const CULTURAL_DOMAIN_RE = /(?:mairie|ville-|commune|agglo|metropole|cc-|departement|region|culture|festival|carnaval|prefeitura|secretaria|spectacle|theatre|scenemusique|animation|\.gouv\.fr)/i;

const SUPPLIER_NOISE_RE = /\b(?:votre commande|commande chez|poste de secours|ssiap|bon de livraison|colis expedie|suivi de colis|assurance rc|contrat d'assurance|location camion|location sono|reçu de paiement|releve bancaire|extrait de compte|fatura cartao|seu pedido|rastreamento)\b/i;

const PLAYED_SIGNAL_RE = /\b(?:contrat|devis\s+signe|convention|bon\s+de\s+commande|facture\s+(?:de\s+)?prestation|feuille\s+de\s+route|guso|cachet\s+regle|solde\s+regle|cession|contrato|nota\s+fiscal|cache\s+pago|ordem\s+de\s+servico|assinado|assinada)\b/i;
const PLAYED_ATTACHMENT_RE = /(?:contrat|contract|convention|devis[_ -]?signe|bdc|bon[_ -]?de[_ -]?commande|facture|feuille[_ -]?de[_ -]?route|guso|contrato|recibo|assinad)/i;
const EXCHANGED_SIGNAL_RE = /\b(?:devis|prestation|option|programmation|programme|carnaval|festival|fete\s+de\s+la\s+musique|deambulation|animation|concert|spectacle|indisponib|tarif|budget|cachet|orchestre|groupe|batuque|baque|orcamento|proposta|apresentacao|evento|agenda|disponibilidade|prefeitura|mairie|culturel)\b/i;

/** Normalise une chaîne pour la détection lexicale (minuscules sans accents). */
export function foldFilterText(raw = '') {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Indique si un domaine appartient à un webmail grand public. */
export function isWebmailDomain(domain = '') {
  return WEBMAIL_DOMAINS.has(String(domain || '').trim().toLowerCase());
}

/**
 * Résout dynamiquement les adresses et domaines internes de l'association
 * depuis `associationSettings` et la liste complémentaire saisie par l'utilisateur.
 */
export function resolveAssociationIdentity(associationSettings = {}, extraInternalEmails = []) {
  const internalEmails = new Set();
  const internalDomains = new Set();

  const rawExtras = Array.isArray(extraInternalEmails)
    ? extraInternalEmails
    : String(extraInternalEmails || '').split(/[,;\n\r]+/);

  const candidates = [
    associationSettings?.email,
    associationSettings?.emailReplyTo,
    associationSettings?.contactEmail,
    associationSettings?.diffusionReplyTo,
    ...rawExtras
  ];

  for (const item of candidates) {
    const clean = String(item || '').trim().toLowerCase();
    if (!clean) continue;
    if (clean.includes('@')) {
      internalEmails.add(clean);
      const dom = clean.split('@')[1];
      if (dom && !isWebmailDomain(dom)) internalDomains.add(dom);
    } else if (clean.includes('.') && !isWebmailDomain(clean)) {
      internalDomains.add(clean.replace(/^@/, ''));
    }
  }

  const customDom = String(associationSettings?.customEmailDomain || '').trim().toLowerCase().replace(/^@/, '');
  if (customDom && !isWebmailDomain(customDom)) {
    internalDomains.add(customDom);
  }

  return { internalEmails, internalDomains };
}

function isInternalAddress(addr, identity) {
  if (!addr?.email) return false;
  if (identity.internalEmails.has(addr.email)) return true;
  return Boolean(addr.domain && identity.internalDomains.has(addr.domain) && !isWebmailDomain(addr.domain));
}

function buildKnownCrmSets(existingContacts = []) {
  const emails = new Set();
  const domains = new Set();
  for (const c of Array.isArray(existingContacts) ? existingContacts : []) {
    const email = String(c?.email || '').trim().toLowerCase();
    if (email) {
      emails.add(email);
      const dom = email.split('@')[1];
      if (dom && !isWebmailDomain(dom)) domains.add(dom);
    }
  }
  return { emails, domains };
}

function isAutomatedNoise(addr, knownSets, msg) {
  const email = addr.email || '';
  const domain = addr.domain || '';
  const local = email.split('@')[0] || '';
  if (email === 'sc-noreply@google.com' || SYSTEM_LOCAL_RE.test(local)) return true;
  if (knownSets.emails.has(email) || (!isWebmailDomain(domain) && knownSets.domains.has(domain))) {
    return false;
  }
  if (NOISE_DOMAIN_RE.test(domain)) return true;
  const isBulk = Boolean(msg.listUnsubscribe) || /auto-generated|auto-replied/i.test(msg.autoSubmitted || '');
  if (isBulk && !CULTURAL_DOMAIN_RE.test(domain)) return true;
  return false;
}

/** Qualifie un message `.mbox` parsé : conservation/exclusion + statut `deja_joue | deja_echange`. */
export function classifyDiffusionMessage(msg, { associationIdentity, existingContacts = [] } = {}) {
  const identity = associationIdentity || { internalEmails: new Set(), internalDomains: new Set() };
  const knownSets = buildKnownCrmSets(existingContacts);
  const fromList = msg?.from || [];
  const toCcList = [...(msg?.to || []), ...(msg?.cc || [])];
  const allParticipants = [...fromList, ...toCcList];
  const externalContacts = [];
  const seen = new Set();

  for (const addr of allParticipants) {
    if (!addr?.email || seen.has(addr.email) || isInternalAddress(addr, identity)) continue;
    seen.add(addr.email);
    externalContacts.push(addr);
  }

  if (externalContacts.length === 0) {
    return { keep: false, reason: 'internal_only', relation: 'aucun', externalContacts: [] };
  }

  const fromIsInternal = fromList.some((a) => isInternalAddress(a, identity));
  const direction = fromIsInternal ? 'outbound' : 'inbound';
  const primaryExternal = direction === 'inbound'
    ? (fromList.find((a) => !isInternalAddress(a, identity)) || externalContacts[0])
    : externalContacts[0];

  if (isAutomatedNoise(primaryExternal, knownSets, msg)) {
    return { keep: false, reason: 'automated_noise', relation: 'aucun', externalContacts };
  }

  const foldedSubjectAndBody = foldFilterText(`${msg.subject || ''}\n${msg.bodyText || ''}`);
  const foldedAttachments = (msg.attachments || []).map((a) => foldFilterText(a));
  const matchedAttachments = (msg.attachments || []).filter((a) => PLAYED_ATTACHMENT_RE.test(foldFilterText(a)));
  const hasContractAttachment = matchedAttachments.length > 0;

  if (SUPPLIER_NOISE_RE.test(foldedSubjectAndBody) && !PLAYED_SIGNAL_RE.test(foldedSubjectAndBody)) {
    return { keep: false, reason: 'supplier_noise', relation: 'aucun', externalContacts };
  }

  const isKnownCrm = externalContacts.some(
    (a) => knownSets.emails.has(a.email) || (!isWebmailDomain(a.domain) && knownSets.domains.has(a.domain))
  );
  const isPlayed = PLAYED_SIGNAL_RE.test(foldedSubjectAndBody) || foldedAttachments.some((a) => PLAYED_ATTACHMENT_RE.test(a));
  const isExchanged = isPlayed || EXCHANGED_SIGNAL_RE.test(foldedSubjectAndBody) || isKnownCrm;

  if (!isExchanged) {
    return { keep: false, reason: 'no_diffusion_signal', relation: 'aucun', externalContacts };
  }

  return {
    keep: true,
    reason: isPlayed ? 'played_signal' : (isKnownCrm ? 'known_crm_contact' : 'exchanged_signal'),
    relation: isPlayed ? 'deja_joue' : 'deja_echange',
    direction,
    primaryExternal,
    externalContacts,
    hasContractAttachment,
    matchedAttachments
  };
}
