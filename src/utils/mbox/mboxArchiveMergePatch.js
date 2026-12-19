/**
 * Utilitaires purs de fusion non destructive entre un candidat d'archive mail
 * (`.mbox` ou `.json` enrichi) et une fiche existante du carnet CRM Diffusion.
 */

import {
  DEFAULT_SCHEDULE_FIELDS,
  DEFAULT_FOLLOWUP_AND_BREVO_FIELDS,
  DEFAULT_HISTORY_FIELDS
} from '../diffusionProspectNormalizers.js';
import {
  computeLastTarif,
  extractHistoryYear,
  foldHistoryKey,
  mergeHistoryYears,
  normalizeContactHistoryFields,
  normalizeHistoricalInterlocutors,
  normalizeHistoricalPrestations,
  promoteRelationHistory
} from '../diffusionHistoryUtils.js';
import { isGenericEmail } from './mboxContactAggregator.js';

function mergeInterlocutors(existingList = [], incomingList = [], extraEntries = []) {
  const seen = new Set();
  const merged = [];
  for (const item of [...extraEntries, ...(existingList || []), ...(incomingList || [])]) {
    if (!item || (!item.nom && !item.email && !item.telephone)) continue;
    const key = item.email
      ? `e:${String(item.email).trim().toLowerCase()}`
      : `n:${foldHistoryKey(item.nom)}|${foldHistoryKey(item.telephone)}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return normalizeHistoricalInterlocutors(merged);
}

function mergePrestations(existingList = [], incomingList = [], defaultCurrency = 'EUR') {
  const byKey = new Map();
  for (const raw of [...(existingList || []), ...(incomingList || [])]) {
    if (!raw || (!raw.annee && !raw.evenement && raw.montant === null)) continue;
    const key = `${extractHistoryYear(raw.annee)}|${foldHistoryKey(raw.evenement || '')}`;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, { ...raw });
      continue;
    }
    const nextMontant = (prev.montant === null || prev.montant === undefined) ? raw.montant : prev.montant;
    const notes = [...new Set([prev.notes, raw.notes].filter(Boolean))].join(' · ');
    byKey.set(key, { ...prev, montant: nextMontant, devise: prev.devise || raw.devise || defaultCurrency, notes });
  }
  return normalizeHistoricalPrestations(Array.from(byKey.values()), defaultCurrency);
}

function mergeNotes(prevNotes = '', nextNotes = '') {
  const a = String(prevNotes || '').trim();
  const b = String(nextNotes || '').trim();
  if (!b || a.includes(b)) return a;
  return a ? `${a}\n${b}` : b;
}

/** Construit un patch de mise à jour non destructif depuis un candidat d'archive vers une fiche CRM. */
export function buildArchiveMergedContactUpdate(existing = {}, incoming = {}, { defaultCurrency = 'EUR', lang = 'fr' } = {}) {
  const isPt = String(lang || 'fr').toLowerCase().startsWith('pt');
  const patch = {};
  const exMail = String(existing.email || '').trim();
  const inMail = String(incoming.email || '').trim();
  const exName = String(existing.nom_contact || '').trim();
  const inName = String(incoming.nom_contact || '').trim();
  const exDate = String(existing.date_dernier_contact || '').trim();
  const inDate = String(incoming.date_dernier_contact || '').trim();
  const extraHistorical = [];
  const reasons = [existing.motif_verification, incoming.motif_verification]
    .map((r) => String(r || '').trim()).filter(Boolean);

  const hasDiffContact = Boolean(
    (exMail && inMail && exMail.toLowerCase() !== inMail.toLowerCase())
    || (!exMail && exName && inName && foldHistoryKey(exName) !== foldHistoryKey(inName))
  );

  if (hasDiffContact) {
    const incomingWins = (!exDate && Boolean(inDate))
      || (Boolean(inDate && exDate) && inDate > exDate)
      || (isGenericEmail(exMail) && inMail && !isGenericEmail(inMail));
    if (incomingWins) {
      extraHistorical.push({
        id: `prev_${extractHistoryYear(exDate) || 'crm'}`,
        nom: exName,
        role: '',
        email: exMail,
        telephone: String(existing.telephone || '').trim(),
        annee: extractHistoryYear(exDate),
        notes: isGenericEmail(exMail) ? (isPt ? 'Endereço genérico anterior' : 'Adresse générique précédente') : ''
      });
      if (inName) patch.nom_contact = inName;
      if (inMail) patch.email = inMail;
      if (incoming.telephone) patch.telephone = String(incoming.telephone).trim();
    } else {
      extraHistorical.push({
        id: `arch_${extractHistoryYear(inDate) || 'mbox'}`,
        nom: inName,
        role: '',
        email: inMail,
        telephone: String(incoming.telephone || '').trim(),
        annee: extractHistoryYear(inDate),
        notes: isPt ? 'Contato encontrado nos arquivos' : 'Contact détecté dans les archives'
      });
    }
    reasons.push(isPt ? 'Interlocutor divergente da ficha existente' : 'Interlocuteur différent de la fiche existante');
    patch.a_verifier = true;
  } else {
    if (!exName && inName) patch.nom_contact = inName;
    if (!exMail && inMail) patch.email = inMail;
    if (!String(existing.telephone || '').trim() && incoming.telephone) patch.telephone = String(incoming.telephone).trim();
  }

  for (const field of ['nom_structure', 'ville', 'mois_cible']) {
    if (!String(existing[field] || '').trim() && String(incoming[field] || '').trim()) patch[field] = String(incoming[field]).trim();
  }
  if ((!existing.type || existing.type === 'Autre') && incoming.type && incoming.type !== 'Autre') patch.type = incoming.type;
  if (inDate && (!exDate || inDate > exDate)) patch.date_dernier_contact = inDate;
  if (incoming.relation_directe === true && existing.relation_directe !== true) patch.relation_directe = true;

  const promotedRel = promoteRelationHistory(existing.historique_relation, incoming.historique_relation);
  if (promotedRel !== (existing.historique_relation || 'aucun')) patch.historique_relation = promotedRel;

  const mergedYears = mergeHistoryYears(existing.annees_historique, incoming.annees_historique);
  if (mergedYears) patch.annees_historique = mergedYears;

  patch.interlocuteurs_historiques = mergeInterlocutors(existing.interlocuteurs_historiques, incoming.interlocuteurs_historiques, extraHistorical);
  patch.prestations_historiques = mergePrestations(existing.prestations_historiques, incoming.prestations_historiques, defaultCurrency);
  patch.dernier_tarif_pratique = computeLastTarif(patch.prestations_historiques, existing.dernier_tarif_pratique);

  const mergedNotes = mergeNotes(existing.notes, incoming.notes);
  if (mergedNotes && mergedNotes !== String(existing.notes || '').trim()) patch.notes = mergedNotes;
  if (existing.a_verifier === true || incoming.a_verifier === true || patch.a_verifier === true) {
    patch.a_verifier = true;
    patch.motif_verification = [...new Set(reasons)].join(' · ');
  }
  return patch;
}

/** Assemble un nouveau document `contacts_diffusion` complet et normalisé depuis une archive. */
export function buildArchiveNewContactDoc(incoming = {}, defaultCurrency = 'EUR') {
  return {
    ...DEFAULT_SCHEDULE_FIELDS,
    ...DEFAULT_FOLLOWUP_AND_BREVO_FIELDS,
    ...DEFAULT_HISTORY_FIELDS,
    nom_structure: String(incoming.nom_structure || incoming.nom_contact || '').trim(),
    nom_contact: String(incoming.nom_contact || '').trim(),
    type: incoming.type || 'Autre',
    email: String(incoming.email || '').trim(),
    telephone: String(incoming.telephone || '').trim(),
    ville: String(incoming.ville || '').trim(),
    date_dernier_contact: String(incoming.date_dernier_contact || '').trim(),
    date_prochaine_relance: '',
    mois_cible: String(incoming.mois_cible || '').trim(),
    relation_directe: Boolean(incoming.relation_directe),
    notes: String(incoming.notes || '').trim(),
    ...normalizeContactHistoryFields(incoming, defaultCurrency)
  };
}
