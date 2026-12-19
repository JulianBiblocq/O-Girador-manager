/**
 * Agrégateur chronologique des messages `.mbox` retenus par structure organisatrice :
 * réconciliation CRM prioritaire (e-mail, domaine institutionnel hors webmail, structure|ville),
 * tri multi-interlocuteurs et déclenchement automatique de `a_verifier`.
 */

import { isWebmailDomain } from './mboxDiffusionFilter.js';
import {
  PHONE_RE,
  ROLE_LINE_RE,
  normMatchKey,
  extractAmounts,
  detectCity,
  detectStructureInfo,
  detectTargetMonth,
  buildExistingContactIndexes,
  matchExistingContact
} from './mboxContactExtractors.js';
import {
  extractHistoryYear,
  normalizeHistoricalInterlocutors,
  normalizeHistoricalPrestations,
  computeLastTarif
} from '../diffusionHistoryUtils.js';

const GENERIC_LOCAL_RE = /^(?:accueil|mairie|contact|culture|secretariat|info|animations?|evenementiel|communication|prefeitura)(?:[._-]|$)/i;
const TWO_YEARS_MS = 2 * 365.25 * 24 * 3600 * 1000;

/** Indique si une adresse correspond à une boîte générique de structure. */
export function isGenericEmail(email = '') {
  return GENERIC_LOCAL_RE.test(String(email || '').trim().split('@')[0] || '');
}

function upsertInterlocutor(map, addr, textAll, year, dateMs) {
  const email = addr.email.toLowerCase();
  const phone = (textAll.match(PHONE_RE) || [''])[0].trim();
  const role = (textAll.match(ROLE_LINE_RE) || [''])[0].trim();
  const prev = map.get(email);
  if (!prev) {
    map.set(email, {
      id: `mbox_${normMatchKey(email).replace(/\s+/g, '_')}`,
      nom: addr.name || '',
      role,
      email: addr.email,
      telephone: phone,
      annee: year,
      dateMs: dateMs || 0,
      notes: ''
    });
    return;
  }
  if (!prev.nom && addr.name) prev.nom = addr.name;
  if (!prev.role && role) prev.role = role;
  if (!prev.telephone && phone) prev.telephone = phone;
}

function buildGroupCandidate(g, { defaultCurrency, nowMs, isPt }) {
  const sorted = [...g.items].sort((a, b) => (b.msg.dateMs || 0) - (a.msg.dateMs || 0));
  const latest = sorted[0];
  const interlocutorMap = new Map();
  const years = new Set();
  const prestations = [];
  const threadsSummary = [];
  let bestRelation = 'aucun';
  let targetMonth = '';
  let hasPdfWithoutAmount = false;

  for (const { msg, classification, addr, textAll } of sorted) {
    const year = msg.year || extractHistoryYear(msg.dateIso);
    if (year) years.add(year);
    if (classification.relation === 'deja_joue') bestRelation = 'deja_joue';
    else if (bestRelation === 'aucun' && classification.relation === 'deja_echange') bestRelation = 'deja_echange';
    if (!targetMonth) targetMonth = detectTargetMonth(textAll);
    upsertInterlocutor(interlocutorMap, addr, textAll, year, msg.dateMs);

    const amounts = extractAmounts(textAll);
    if (classification.relation === 'deja_joue' && (amounts.length > 0 || classification.hasContractAttachment)) {
      if (!amounts.length) hasPdfWithoutAmount = true;
      prestations.push({
        id: `mbox_p_${year || 'x'}_${prestations.length}`,
        annee: year,
        evenement: msg.subject || g.name,
        montant: amounts.length ? amounts[0].montant : null,
        devise: amounts.length ? amounts[0].devise : defaultCurrency,
        notes: (classification.matchedAttachments || []).join(', ')
      });
    }
    threadsSummary.push({
      date: msg.dateIso || '',
      direction: classification.direction,
      from: msg.from.map((a) => `${a.name ? `${a.name} ` : ''}<${a.email}>`).join(', '),
      subject: msg.subject || '',
      excerpt: (msg.bodyText || '').slice(0, 420),
      attachments: msg.attachments || [],
      amountsDetected: amounts
    });
  }

  const interlocutors = Array.from(interlocutorMap.values()).sort((a, b) => b.dateMs - a.dateMs);
  const primary = interlocutors[0];
  const normPrestations = normalizeHistoricalPrestations(prestations, defaultCurrency);
  const reasons = [];
  if (interlocutors.length > 1) reasons.push(isPt ? 'Vários interlocutores detectados' : 'Plusieurs interlocuteurs détectés');
  if (g.existing?.email && isGenericEmail(g.existing.email) && primary.email.toLowerCase() !== g.existing.email.toLowerCase() && !isGenericEmail(primary.email)) {
    reasons.push(isPt ? 'E-mail direto diferente do genérico' : 'Courriel direct différent de l’adresse générique');
  }
  if (latest.msg.dateMs > 0 && nowMs - latest.msg.dateMs > TWO_YEARS_MS) reasons.push(isPt ? 'Última troca com mais de 2 anos' : 'Dernier échange de plus de 2 ans');
  if (hasPdfWithoutAmount) reasons.push(isPt ? 'Valor ausente no texto (ver anexo)' : 'Montant absent du texte (voir pièce jointe)');

  return {
    candidateKey: g.key,
    action: g.existing ? 'update' : 'create',
    existingId: g.existing?.id || null,
    existingContact: g.existing || null,
    matchedBy: g.matchedBy,
    messageCount: sorted.length,
    latestDateIso: latest.msg.dateIso || '',
    contact: {
      nom_structure: g.existing?.nom_structure || g.name,
      nom_contact: primary.nom,
      type: g.existing?.type || g.type,
      email: primary.email,
      telephone: primary.telephone,
      ville: g.existing?.ville || g.city,
      date_dernier_contact: latest.msg.dateIso || '',
      mois_cible: targetMonth,
      relation_directe: bestRelation === 'deja_joue',
      historique_relation: bestRelation,
      annees_historique: [...years].sort().join(', '),
      a_verifier: reasons.length > 0,
      motif_verification: reasons.join(' · '),
      interlocuteurs_historiques: normalizeHistoricalInterlocutors(interlocutors.slice(1).map(({ dateMs: _d, ...rest }) => rest)),
      prestations_historiques: normPrestations,
      dernier_tarif_pratique: computeLastTarif(normPrestations)
    },
    threadsSummary: threadsSummary.slice(0, 12)
  };
}

/** Agrège les messages qualifiés par structure organisatrice et trie les interlocuteurs par date. */
export function aggregateDiffusionMboxMessages(
  qualifiedItems = [],
  existingContacts = [],
  { defaultCurrency = 'EUR', nowMs = Date.now(), lang = 'fr' } = {}
) {
  const isPt = String(lang || 'fr').toLowerCase().startsWith('pt');
  const indexes = buildExistingContactIndexes(existingContacts);
  const groups = new Map();

  for (const item of Array.isArray(qualifiedItems) ? qualifiedItems : []) {
    const { msg, classification } = item || {};
    if (!msg || !classification?.keep || !classification.primaryExternal) continue;
    const addr = classification.primaryExternal;
    const textAll = `${msg.subject || ''}\n${msg.bodyText || ''}`;
    const city = detectCity(textAll, addr.domain);
    const { name: structName, type } = detectStructureInfo(msg, addr, city);
    const { existing, matchedBy } = matchExistingContact(indexes, addr, structName, city, type);
    const key = existing?.id
      ? `existing:${existing.id}`
      : (addr.domain && !isWebmailDomain(addr.domain) ? `domain:${addr.domain}` : `struct:${normMatchKey(structName)}|${normMatchKey(city)}`);
    if (!groups.has(key)) groups.set(key, { key, existing, matchedBy, name: structName, type, city, items: [] });
    const g = groups.get(key);
    if (!g.city && city) g.city = city;
    if (g.type === 'Autre' && type !== 'Autre') g.type = type;
    if (existing && !g.existing) { g.existing = existing; g.matchedBy = matchedBy; }
    g.items.push({ msg, classification, addr, textAll });
  }
  return Array.from(groups.values()).map((g) => buildGroupCandidate(g, { defaultCurrency, nowMs, isPt }));
}
