/**
 * Logique pure de planification par tranches et garde `mois_cible` (Pôle Diffusion CRM) :
 * - Partition `readyNow` / `mismatchedByMonth` triée chronologiquement par prochaine occurrence ;
 * - Construction du plan complet de tranches (`defer_to_target_month`, `exclude`, `force_now`) ;
 * - Promotion du statut de prospection uniquement lors de la confirmation d'envoi (`status === 'sent'`).
 */

import {
  normalizeProspectStatus,
  normalizeTargetMonth,
  buildContactPipelineIndex,
  splitEligibleContactsIntoWaves
} from './diffusionProspectUtils.js';
import {
  toLocalDateObj,
  formatDateIso,
  formatIsoWithOffset,
  formatScheduledBadgeDate,
  formatScheduledBadgeTime,
  computeBusinessDaySlots,
  resolveNextOccurrenceOfMonth,
  resolveContactUpdateOnCampaignSent as resolveSentPatch
} from './diffusionScheduleDateUtils.js';

export { formatDateIso, formatIsoWithOffset, formatScheduledBadgeDate, formatScheduledBadgeTime, computeBusinessDaySlots, resolveNextOccurrenceOfMonth };

export const DEFAULT_BATCH_SIZE = 20;
export const MIN_BATCH_SIZE = 1;
export const MAX_BATCH_SIZE = 200;
export const BATCH_SIZE_PRESETS = [20, 30, 40, 60];

/** Sépare les fiches en `readyNow` et `mismatchedByMonth` (triées par prochaine occurrence). */
export function partitionContactsByTargetMonth(contacts = [], plannedMonthMM = '', referenceDate = new Date()) {
  const planned = normalizeTargetMonth(plannedMonthMM);
  const readyNow = [];
  const byMonth = new Map();
  for (const contact of Array.isArray(contacts) ? contacts : []) {
    if (!contact) continue;
    const target = normalizeTargetMonth(contact.mois_cible);
    if (!target || !planned || target === planned) {
      readyNow.push(contact);
    } else {
      if (!byMonth.has(target)) byMonth.set(target, []);
      byMonth.get(target).push(contact);
    }
  }
  const mismatchedByMonth = Array.from(byMonth.entries())
    .map(([month, list]) => ({
      month,
      nextDateIso: resolveNextOccurrenceOfMonth(month, referenceDate),
      contacts: list
    }))
    .sort((a, b) => a.nextDateIso.localeCompare(b.nextDateIso));
  const mismatchedCount = mismatchedByMonth.reduce((sum, g) => sum + g.contacts.length, 0);
  return { readyNow, mismatchedByMonth, mismatchedCount };
}

function normalizeMismatchGroups(mismatchedByMonth, referenceDate) {
  if (Array.isArray(mismatchedByMonth)) return mismatchedByMonth;
  if (!mismatchedByMonth || typeof mismatchedByMonth !== 'object') return [];
  return Object.entries(mismatchedByMonth)
    .map(([month, contacts]) => ({
      month: normalizeTargetMonth(month),
      nextDateIso: resolveNextOccurrenceOfMonth(month, referenceDate),
      contacts: Array.isArray(contacts) ? contacts : []
    }))
    .filter((g) => g.month && g.contacts.length > 0)
    .sort((a, b) => a.nextDateIso.localeCompare(b.nextDateIso));
}

function buildGroupLots(contacts, opts) {
  const split = splitEligibleContactsIntoWaves(contacts, { waveSize: opts.batchSize, pipelineIndex: opts.pipelineIndex });
  const slots = computeBusinessDaySlots(opts.startDate, opts.sendTime, split.waves.length, opts.cadenceMode, opts.referenceNow);
  const lots = split.waves.map((wave, idx) => {
    const slot = slots[idx];
    const ym = (slot?.dateIso || opts.startDate || '').slice(0, 7) || 'lot';
    return {
      lotKey: `${ym}-lot-${idx + 1}`,
      index: idx + 1,
      label: slot?.label || `Lot ${idx + 1}`,
      scheduledDateIso: slot?.scheduledDateIso || '',
      scheduledAtIso: slot?.scheduledAtIso || '',
      targetMonth: opts.targetMonth || (slot?.dateIso || '').slice(5, 7),
      isDeferred: opts.isDeferred,
      contacts: wave.contacts,
      contactIds: wave.contactIds,
      directCount: wave.directCount
    };
  });
  return { lots, split };
}

/** Construit le plan complet des tranches selon `mismatchPolicy` (`defer_to_target_month` | `exclude` | `force_now`). */
export function buildWavePlan({
  readyNow = [],
  mismatchedByMonth = [],
  mismatchPolicy = 'defer_to_target_month',
  batchSize = DEFAULT_BATCH_SIZE,
  startDate = '',
  sendTime = '09:30',
  cadenceMode = 'tue_thu',
  pipelineIndex = null,
  gigs = [],
  referenceNow = new Date()
} = {}) {
  const safeSize = Math.min(MAX_BATCH_SIZE, Math.max(MIN_BATCH_SIZE, Math.floor(Number(batchSize) || DEFAULT_BATCH_SIZE)));
  const index = pipelineIndex || buildContactPipelineIndex(gigs);
  const baseDate = startDate || formatDateIso(toLocalDateObj(referenceNow));
  const mismatchGroups = normalizeMismatchGroups(mismatchedByMonth, referenceNow);
  const primaryInput = mismatchPolicy === 'force_now'
    ? [...readyNow, ...mismatchGroups.flatMap((g) => g.contacts)]
    : readyNow;
  const primary = buildGroupLots(primaryInput, {
    batchSize: safeSize, startDate: baseDate, sendTime, cadenceMode,
    targetMonth: baseDate.slice(5, 7), isDeferred: false, pipelineIndex: index, referenceNow
  });
  const lots = [...primary.lots];
  let { excludedNoEmail, excludedBlocked, excludedBooked } = primary.split;
  let excludedMismatched = 0;

  if (mismatchPolicy === 'defer_to_target_month') {
    for (const group of mismatchGroups) {
      const defStart = group.nextDateIso || resolveNextOccurrenceOfMonth(group.month, referenceNow);
      const def = buildGroupLots(group.contacts, {
        batchSize: safeSize, startDate: defStart, sendTime, cadenceMode,
        targetMonth: group.month, isDeferred: true, pipelineIndex: index, referenceNow
      });
      lots.push(...def.lots);
      excludedNoEmail += def.split.excludedNoEmail;
      excludedBlocked += def.split.excludedBlocked;
      excludedBooked += def.split.excludedBooked;
    }
  } else if (mismatchPolicy === 'exclude') {
    excludedMismatched = mismatchGroups.reduce((sum, g) => sum + g.contacts.length, 0);
  }

  lots.forEach((lot, idx) => { lot.globalIndex = idx + 1; });
  const totalContacts = lots.reduce((sum, l) => sum + l.contacts.length, 0);
  const deferredCount = lots.filter((l) => l.isDeferred).reduce((sum, l) => sum + l.contacts.length, 0);
  return {
    lots,
    totalContacts,
    immediateCount: totalContacts - deferredCount,
    deferredCount,
    excludedNoEmail,
    excludedBlocked,
    excludedBooked,
    excludedMismatched
  };
}

/** Calcule le patch Firestore d'une fiche uniquement lorsque Brevo confirme `status === 'sent'`. */
export function resolveContactUpdateOnCampaignSent(contact = {}, sentDateIso = '') {
  return resolveSentPatch(contact, sentDateIso, normalizeProspectStatus);
}
