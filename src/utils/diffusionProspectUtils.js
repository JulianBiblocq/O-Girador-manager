/**
 * Helpers purs de prospection pour le Pôle Diffusion CRM :
 * - Cycle à 4 états du voyant `statut_prospection` et avancement automatique ;
 * - Croisement en mémoire avec `gigs_pipeline` (sans lecture Firestore) ;
 * - Filtres rapides et découpe déterministe en vagues (lots de 60 par défaut).
 */

import { normalizeGigStatus, isToRelance, toGigDateMs } from './diffusionUtils.js';
import {
  PROSPECT_STATUSES,
  DEFAULT_SCHEDULE_FIELDS,
  normalizeProspectStatus,
  normalizeTargetMonth,
  normalizeBooleanFlag,
  normalizeScheduledSendStatus,
  normalizeScheduledSendModel,
  isContactScheduled,
  matchesRelationQuickFilter
} from './diffusionProspectNormalizers.js';

export * from './diffusionBrevoNormalizers.js';
export * from './diffusionHistoryUtils.js';
export { PROSPECT_STATUSES, DEFAULT_SCHEDULE_FIELDS, normalizeProspectStatus, normalizeTargetMonth, normalizeBooleanFlag, normalizeScheduledSendStatus, normalizeScheduledSendModel, isContactScheduled };
export const DEFAULT_WAVE_SIZE = 60;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONFIRMED_GIG_STATUSES = new Set(['4_contrat', '5_facture', '6_paye']);
const IN_PROGRESS_GIG_STATUSES = new Set(['1_demande', '2_option', '3_devis']);

/** Retourne l'état suivant du cycle au clic du voyant (4 états stricts). */
export function getNextProspectStatus(current) {
  const normalized = normalizeProspectStatus(current);
  const idx = PROSPECT_STATUSES.indexOf(normalized);
  return PROSPECT_STATUSES[(idx + 1) % PROSPECT_STATUSES.length];
}

/** Fait avancer automatiquement le statut lors d'un envoi de relance (`null` si déjà avancé). */
export function advanceProspectStatusOnSend(current) {
  const normalized = normalizeProspectStatus(current);
  if (normalized === 'non_contacte') return 'contact_1';
  if (normalized === 'contact_1') return 'relance_2';
  return null;
}

/** Retourne le mois courant au format canonique `'01'`..`'12'`. */
export function getCurrentMonthCode(referenceDate = new Date()) {
  return String(referenceDate.getMonth() + 1).padStart(2, '0');
}

/** Indexe en mémoire les dossiers `gigs_pipeline` actifs (hors `7_annule`) par `contactId` et `email`. */
export function buildContactPipelineIndex(gigs = []) {
  const byContactId = new Map();
  const byEmail = new Map();
  const push = (map, key, gig) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(gig);
  };
  for (const gig of Array.isArray(gigs) ? gigs : []) {
    if (!gig) continue;
    if (normalizeGigStatus(gig.status) === '7_annule') continue;
    push(byContactId, String(gig.contactId || '').trim(), gig);
    push(byEmail, String(gig.contactEmail || '').trim().toLowerCase(), gig);
  }
  return { byContactId, byEmail };
}

/** Croise une fiche contact avec les dossiers `gigs_pipeline` actifs et déduit son état dérivé. */
export function resolveContactPipelineState(contact = {}, gigsOrIndex = null) {
  if (!gigsOrIndex) return { status: null, confirmedCount: 0, inProgressCount: 0, totalActiveCount: 0 };
  const index = Array.isArray(gigsOrIndex) ? buildContactPipelineIndex(gigsOrIndex) : gigsOrIndex;
  const idKey = String(contact?.id || '').trim();
  const mailKey = String(contact?.email || '').trim().toLowerCase();
  const candidates = [
    ...(idKey ? (index.byContactId?.get(idKey) || []) : []),
    ...(mailKey ? (index.byEmail?.get(mailKey) || []) : [])
  ];
  const seen = new Set();
  let confirmedCount = 0;
  let inProgressCount = 0;
  for (const gig of candidates) {
    const dedupKey = gig.id || gig;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    const status = normalizeGigStatus(gig.status);
    if (CONFIRMED_GIG_STATUSES.has(status)) confirmedCount++;
    else if (IN_PROGRESS_GIG_STATUSES.has(status)) inProgressCount++;
  }
  const status = confirmedCount > 0 ? 'deja_programme' : (inProgressCount > 0 ? 'dossier_en_cours' : null);
  return { status, confirmedCount, inProgressCount, totalActiveCount: confirmedCount + inProgressCount };
}

/** Évalue l'appartenance d'une fiche contact à l'un des filtres rapides CRM. */
export function matchesQuickProspectFilter(
  contact = {},
  filterKey = 'all',
  { pipelineState = null, currentMonth = getCurrentMonthCode(), gigs = null } = {}
) {
  if (!filterKey || filterKey === 'all') return true;
  const blocked = contact.ne_pas_relancer === true;
  if (filterKey === 'blocked') return blocked;
  if (filterKey === 'direct_only') return contact.relation_directe === true;
  if (filterKey === 'scheduled') return isContactScheduled(contact);
  if (filterKey === 'interested_n1') return normalizeProspectStatus(contact.statut_prospection) === 'interesse_n1';
  const relanceDue = isToRelance(contact.date_prochaine_relance);
  if (filterKey === 'relances_dues') return relanceDue && !blocked;
  const state = pipelineState || resolveContactPipelineState(contact, gigs);
  const relMatch = matchesRelationQuickFilter(contact, filterKey, state);
  if (relMatch !== null) return relMatch;
  if (filterKey === 'due_this_month') {
    return (normalizeTargetMonth(contact.mois_cible) === currentMonth || relanceDue)
      && !blocked
      && state.status !== 'deja_programme';
  }
  return true;
}

function compareWavePriority(a, b) {
  const directDiff = (b.relation_directe === true ? 1 : 0) - (a.relation_directe === true ? 1 : 0);
  if (directDiff !== 0) return directDiff;
  const aDue = isToRelance(a.date_prochaine_relance);
  const bDue = isToRelance(b.date_prochaine_relance);
  if (aDue !== bDue) return aDue ? -1 : 1;
  if (aDue && bDue) {
    const diff = toGigDateMs(a.date_prochaine_relance) - toGigDateMs(b.date_prochaine_relance);
    if (diff !== 0) return diff;
  }
  const labelDiff = String(a.nom_structure || a.nom_contact || '')
    .localeCompare(String(b.nom_structure || b.nom_contact || ''));
  return labelDiff !== 0 ? labelDiff : String(a.id || '').localeCompare(String(b.id || ''));
}

/** Découpe de manière déterministe les contacts éligibles en vagues de `waveSize` (défaut `60`). */
export function splitEligibleContactsIntoWaves(
  contacts = [],
  { waveSize = DEFAULT_WAVE_SIZE, gigs = [], pipelineIndex = null } = {}
) {
  const index = pipelineIndex || buildContactPipelineIndex(gigs);
  const list = Array.isArray(contacts) ? contacts : [];
  const eligible = [];
  let excludedNoEmail = 0;
  let excludedBlocked = 0;
  let excludedBooked = 0;
  for (const contact of list) {
    if (!contact) continue;
    const email = String(contact.email || '').trim();
    if (!email || !EMAIL_RE.test(email)) {
      excludedNoEmail++;
      continue;
    }
    if (contact.ne_pas_relancer === true) {
      excludedBlocked++;
      continue;
    }
    if (resolveContactPipelineState(contact, index).status === 'deja_programme') {
      excludedBooked++;
      continue;
    }
    eligible.push(contact);
  }
  eligible.sort(compareWavePriority);
  const size = Math.max(1, Number(waveSize) || DEFAULT_WAVE_SIZE);
  const waves = [];
  for (let i = 0; i < eligible.length; i += size) {
    const slice = eligible.slice(i, i + size);
    waves.push({
      index: waves.length + 1,
      startIndex: i + 1,
      endIndex: i + slice.length,
      count: slice.length,
      contacts: slice,
      contactIds: slice.map((c) => c.id).filter(Boolean),
      directCount: slice.filter((c) => c.relation_directe === true).length
    });
  }
  return { waves, eligibleContacts: eligible, totalInput: list.length, excludedNoEmail, excludedBlocked, excludedBooked };
}
