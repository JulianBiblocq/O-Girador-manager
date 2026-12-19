/**
 * Passerelle Export / Réimport `.json` pour analyse externe des archives `.mbox` :
 * génération du condensé léger et validation stricte du JSON enrichi avant fusion.
 */

import { normalizeDiffusionContactType } from '../diffusionCsvParser.js';
import { normalizeContactHistoryFields, normalizeHistoryYears } from '../diffusionHistoryUtils.js';
import { normalizeProspectStatus, normalizeTargetMonth } from '../diffusionProspectNormalizers.js';
import { isWebmailDomain, foldFilterText } from './mboxDiffusionFilter.js';
import { RETURN_SCHEMA_SPEC, buildExternalAnalysisPrompt } from './mboxDigestPrompt.js';

export { buildExternalAnalysisPrompt };

/** Construit la structure JSON légère du condensé pour analyse externe. */
export function buildMboxDigestData(aggregatedCandidates = [], existingContacts = [], groupMeta = {}) {
  const existingSummary = (Array.isArray(existingContacts) ? existingContacts : []).map((c) => ({
    id: c.id || null,
    nom_structure: c.nom_structure || '',
    nom_contact: c.nom_contact || '',
    email: c.email || '',
    ville: c.ville || '',
    type: c.type || 'Autre',
    historique_relation: c.historique_relation || 'aucun'
  }));
  const groupedThreads = (Array.isArray(aggregatedCandidates) ? aggregatedCandidates : []).map((cand) => ({
    candidateKey: cand.candidateKey,
    action: cand.action,
    existingId: cand.existingId || null,
    nom_structure: cand.contact?.nom_structure || '',
    ville: cand.contact?.ville || '',
    type: cand.contact?.type || 'Autre',
    messageCount: cand.messageCount || 0,
    latestDateIso: cand.latestDateIso || '',
    detectedContact: cand.contact,
    threads: cand.threadsSummary || []
  }));
  return {
    format: 'o-girador-mbox-digest-v1',
    exportedAt: new Date().toISOString(),
    group: {
      groupId: groupMeta.groupId || '',
      name: groupMeta.name || '',
      currency: groupMeta.currency || 'EUR'
    },
    existingContacts: existingSummary,
    groupedThreads,
    expectedReturnSchema: RETURN_SCHEMA_SPEC
  };
}

/** Exporte et télécharge le condensé `.json` pour analyse externe. */
export function exportMboxDigestJson(aggregatedCandidates = [], existingContacts = [], groupMeta = {}) {
  const data = buildMboxDigestData(aggregatedCandidates, existingContacts, groupMeta);
  const jsonText = JSON.stringify(data, null, 2);
  const safeGroup = String(groupMeta.name || groupMeta.groupId || 'diffusion')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_');
  const filename = `Condense_Archives_${safeGroup}_${new Date().toISOString().slice(0, 10)}.json`;

  if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
  return { filename, jsonText, data };
}

function normMatch(raw = '') {
  return foldFilterText(raw).replace(/[^a-z0-9]+/g, ' ').trim();
}

function reconcileWithExisting(contact, existingContacts = []) {
  const email = String(contact.email || '').trim().toLowerCase();
  const domain = email.split('@')[1] || '';
  const scKey = `${normMatch(contact.nom_structure)}|${normMatch(contact.ville)}`;

  for (const existing of existingContacts) {
    if (email && String(existing.email || '').trim().toLowerCase() === email) return { existing, matchedBy: 'email' };
  }
  if (domain && !isWebmailDomain(domain)) {
    for (const existing of existingContacts) {
      const exDom = String(existing.email || '').trim().toLowerCase().split('@')[1] || '';
      if (exDom === domain) return { existing, matchedBy: 'domain' };
    }
  }
  for (const existing of existingContacts) {
    if (contact.nom_structure && `${normMatch(existing.nom_structure)}|${normMatch(existing.ville)}` === scKey) {
      return { existing, matchedBy: 'structure_city' };
    }
  }
  return { existing: null, matchedBy: '' };
}

/** Valide, normalise et réconcilie un JSON enrichi en externe avant aperçu et fusion. */
export function parseEnrichedArchiveJson(jsonText = '', existingContacts = [], defaultCurrency = 'EUR') {
  const clean = String(jsonText || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed;
  try {
    parsed = JSON.parse(clean);
  } catch {
    return { candidates: [], errors: ['invalid_json'], totalCount: 0 };
  }
  const rawList = Array.isArray(parsed)
    ? parsed
    : (Array.isArray(parsed?.contacts) ? parsed.contacts : (Array.isArray(parsed?.structures) ? parsed.structures : null));
  if (!rawList) return { candidates: [], errors: ['missing_contacts_array'], totalCount: 0 };

  const candidates = [];
  const errors = [];
  rawList.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') { errors.push(`row_${idx + 1}_invalid`); return; }
    const structure = String(raw.nom_structure || '').trim();
    const person = String(raw.nom_contact || '').trim();
    if (!structure && !person) { errors.push(`row_${idx + 1}_missing_name`); return; }
    const history = normalizeContactHistoryFields(raw, defaultCurrency);
    const contact = {
      nom_structure: structure || person,
      nom_contact: person,
      type: normalizeDiffusionContactType(raw.type),
      email: String(raw.email || '').trim(),
      telephone: String(raw.telephone || '').trim(),
      ville: String(raw.ville || '').trim(),
      date_dernier_contact: String(raw.date_dernier_contact || '').trim(),
      mois_cible: normalizeTargetMonth(raw.mois_cible),
      statut_prospection: normalizeProspectStatus(raw.statut_prospection, { allowEmpty: true }),
      relation_directe: raw.relation_directe === true || history.historique_relation === 'deja_joue',
      notes: String(raw.notes || '').trim(),
      ...history,
      annees_historique: normalizeHistoryYears(history.annees_historique)
    };
    const { existing, matchedBy } = reconcileWithExisting(contact, existingContacts);
    candidates.push({
      candidateKey: existing?.id ? `existing:${existing.id}` : `json:${idx}_${normMatch(contact.nom_structure || contact.email)}`,
      action: existing ? 'update' : 'create',
      existingId: existing?.id || null,
      existingContact: existing || null,
      matchedBy,
      messageCount: 1,
      latestDateIso: contact.date_dernier_contact || '',
      contact,
      threadsSummary: []
    });
  });
  return { candidates, errors, totalCount: rawList.length };
}
