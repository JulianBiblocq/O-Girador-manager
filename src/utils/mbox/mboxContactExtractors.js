/**
 * Extracteurs métier purs utilisés par `mboxContactAggregator.js` :
 * détection des montants (€ / R$), villes, types de structure, mois cible,
 * téléphone et fonction depuis les signatures et objets de courriels.
 */

import { isWebmailDomain, foldFilterText } from './mboxDiffusionFilter.js';
import { normalizeTarifAmount } from '../diffusionHistoryUtils.js';

export const PHONE_RE = /(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}|\+55\s?\(?\d{2}\)?\s?9?\d{4}[\s.-]?\d{4}|\(\d{2}\)\s?9?\d{4}[\s.-]?\d{4}/;
export const ROLE_LINE_RE = /\b(?:responsable|directeur|directrice|charge[e]?\s+de|programmateur|programmatrice|adjoint|service\s+culturel|evenementiel|animation|coordenador|diretor|secretaria)\b[^,\n]{0,55}/i;

const AMOUNT_EUR_RE = /(\d{1,3}(?:[\s.\u00A0]\d{3})+|\d{2,6})(?:[,.](\d{2}))?\s*(?:€|EUR\b|euros?\b)/gi;
const AMOUNT_BRL_RE = /(?:R\$|BRL)\s*(\d{1,3}(?:[\s.\u00A0]\d{3})+|\d{2,6})(?:[,.](\d{2}))?/gi;
const CITY_MAIRIE_RE = /\b(?:mairie|ville|commune|prefeitura)\s+(?:de\s+|d['’]|du\s+)?([A-ZÀ-Ÿ][a-zà-ÿ'-]+(?:\s+[A-ZÀ-Ÿa-zà-ÿ'-]+){0,2})/;
const CITY_ZIP_RE = /\b\d{5}\s+([A-ZÀ-Ÿ][A-ZÀ-Ÿa-zà-ÿ'-]+(?:\s+[A-ZÀ-Ÿa-zà-ÿ'-]+){0,1})/;
const STRUCT_MAIRIE_RE = /\b((?:Mairie|Ville|Prefeitura)\s+(?:de\s+|d['’])?[A-ZÀ-Ÿ][a-zà-ÿ'-]+(?:\s+[A-ZÀ-Ÿa-zà-ÿ'-]+)?)/;

const MONTH_KEYWORDS = [
  ['01', /\b(?:janvier|janeiro)\b/],
  ['02', /\b(?:fevrier|fevereiro)\b/],
  ['03', /\b(?:mars|marco)\b/],
  ['04', /\b(?:avril|abril)\b/],
  ['05', /\b(?:mai|maio)\b/],
  ['06', /\b(?:juin|junho|fete de la musique)\b/],
  ['07', /\b(?:juillet|julho)\b/],
  ['08', /\b(?:aout|agosto)\b/],
  ['09', /\b(?:septembre|setembro)\b/],
  ['10', /\b(?:octobre|outubro)\b/],
  ['11', /\b(?:novembre|novembro)\b/],
  ['12', /\b(?:decembre|dezembro)\b/]
];

/** Normalise une clé de rapprochement texte (minuscules sans accents). */
export function normMatchKey(raw = '') {
  return foldFilterText(raw).replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Extrait les montants monétaires plausibles (`[50, 200000]`) en EUR et BRL. */
export function extractAmounts(text = '') {
  const results = [];
  const collect = (re, currency) => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      const val = normalizeTarifAmount(`${m[1]}${m[2] ? `,${m[2]}` : ''}`);
      if (typeof val === 'number' && val >= 50 && val <= 200000) {
        results.push({ montant: val, devise: currency });
      }
    }
  };
  collect(AMOUNT_EUR_RE, 'EUR');
  collect(AMOUNT_BRL_RE, 'BRL');
  return results;
}

/** Détecte la ville/commune depuis un domaine institutionnel ou le texte du courriel. */
export function detectCity(text = '', domain = '') {
  const domCity = String(domain || '').match(/^(?:ville|mairie|commune|prefeitura)-([a-z0-9-]+)\./i);
  if (domCity) {
    return domCity[1].split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
  const m1 = String(text || '').match(CITY_MAIRIE_RE);
  if (m1) return m1[1].trim();
  const m2 = String(text || '').match(CITY_ZIP_RE);
  return m2 ? m2[1].trim() : '';
}

/** Déduit le nom probable et le type canonique de la structure organisatrice. */
export function detectStructureInfo(msg, addr, city) {
  const domain = addr?.domain || '';
  const hay = foldFilterText(`${domain} ${msg.subject || ''} ${msg.bodyText || ''}`);
  let type = 'Autre';
  if (/mairie|ville-|commune|prefeitura|agglo|metropole/.test(hay)) type = 'Mairie';
  else if (/carnaval|corso/.test(hay)) type = 'Carnaval';
  else if (/festival/.test(hay)) type = 'Festival';
  else if (/salle|theatre|smac|espace culturel|casa de show/.test(hay)) type = 'Salle';
  else if (/mariage|anniversaire|entreprise|seminaire|prive/.test(hay)) type = 'Prive';

  let name = '';
  const mairieMatch = `${msg.subject || ''} ${msg.bodyText || ''}`.match(STRUCT_MAIRIE_RE);
  if (mairieMatch) name = mairieMatch[1].trim();
  else if (type === 'Mairie' && city) name = `Mairie de ${city}`;
  else if (domain && !isWebmailDomain(domain)) {
    name = domain.split('.')[0].replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  } else {
    name = addr?.name || addr?.email || '';
  }
  return { name, type };
}

/** Détecte un mois cible récurrent (`'01'`..`'12'`) dans un texte FR ou PT-BR. */
export function detectTargetMonth(text = '') {
  const folded = foldFilterText(text);
  const hit = MONTH_KEYWORDS.find(([, re]) => re.test(folded));
  return hit ? hit[0] : '';
}

/** Construit les index de réconciliation prioritaire sur le carnet CRM existant. */
export function buildExistingContactIndexes(existingContacts = []) {
  const byEmail = new Map();
  const byDomain = new Map();
  const byStructCity = new Map();
  const byCityMairie = new Map();
  for (const c of Array.isArray(existingContacts) ? existingContacts : []) {
    const email = String(c?.email || '').trim().toLowerCase();
    if (email) {
      byEmail.set(email, c);
      const dom = email.split('@')[1];
      if (dom && !isWebmailDomain(dom) && !byDomain.has(dom)) byDomain.set(dom, c);
    }
    const scKey = `${normMatchKey(c?.nom_structure)}|${normMatchKey(c?.ville)}`;
    if (c?.nom_structure && !byStructCity.has(scKey)) byStructCity.set(scKey, c);
    if (c?.type === 'Mairie' && c?.ville && !byCityMairie.has(normMatchKey(c.ville))) {
      byCityMairie.set(normMatchKey(c.ville), c);
    }
  }
  return { byEmail, byDomain, byStructCity, byCityMairie };
}

/** Réconcilie un expéditeur/structure avec une fiche CRM existante par ordre de priorité. */
export function matchExistingContact(indexes, addr, structName, city, type) {
  const email = (addr?.email || '').toLowerCase();
  const dom = (addr?.domain || '').toLowerCase();
  if (email && indexes.byEmail.has(email)) return { existing: indexes.byEmail.get(email), matchedBy: 'email' };
  if (dom && !isWebmailDomain(dom) && indexes.byDomain.has(dom)) return { existing: indexes.byDomain.get(dom), matchedBy: 'domain' };
  const scKey = `${normMatchKey(structName)}|${normMatchKey(city)}`;
  if (structName && indexes.byStructCity.has(scKey)) return { existing: indexes.byStructCity.get(scKey), matchedBy: 'structure_city' };
  if (type === 'Mairie' && city && indexes.byCityMairie.has(normMatchKey(city))) return { existing: indexes.byCityMairie.get(normMatchKey(city)), matchedBy: 'city' };
  return { existing: null, matchedBy: '' };
}
