/**
 * Logique pure de relances configurables et d'alerte de cumul quotidien pour le Pôle Diffusion CRM
 * (symétrique avec `functions/diffusion/diffusionFollowUpCalc.js`).
 */

import {
  normalizeProspectStatus,
  isContactScheduled,
  buildContactPipelineIndex,
  resolveContactPipelineState
} from './diffusionProspectUtils.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})/;

export const MIN_FOLLOWUP_DELAY_DAYS = 1;
export const MAX_FOLLOWUP_DELAY_DAYS = 180;
export const MIN_DAILY_QUOTA_WARN = 10;
export const MAX_DAILY_QUOTA_WARN = 2000;

export const DEFAULT_DIFFUSION_AUTOMATION_SETTINGS = Object.freeze({
  diffusionFollowUpEnabled: true,
  diffusionFollowUpDelayDays: 20,
  diffusionFollowUpDayMode: 'business',
  diffusionFollowUpTemplateId: '',
  diffusionAutoSyncBrevoEnabled: true,
  diffusionDailyQuotaWarnThreshold: 200
});

/** Normalise et borne les réglages d'automatisation Diffusion de l'association. */
export function normalizeDiffusionAutomationSettings(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawDelay = Number(src.diffusionFollowUpDelayDays);
  const delayDays = Number.isFinite(rawDelay)
    ? Math.min(MAX_FOLLOWUP_DELAY_DAYS, Math.max(MIN_FOLLOWUP_DELAY_DAYS, Math.round(rawDelay)))
    : DEFAULT_DIFFUSION_AUTOMATION_SETTINGS.diffusionFollowUpDelayDays;
  const rawMode = String(src.diffusionFollowUpDayMode || '').trim().toLowerCase();
  const dayMode = rawMode === 'calendar' ? 'calendar' : 'business';
  const rawQuota = Number(src.diffusionDailyQuotaWarnThreshold);
  const dailyQuota = Number.isFinite(rawQuota)
    ? Math.min(MAX_DAILY_QUOTA_WARN, Math.max(MIN_DAILY_QUOTA_WARN, Math.round(rawQuota)))
    : DEFAULT_DIFFUSION_AUTOMATION_SETTINGS.diffusionDailyQuotaWarnThreshold;
  return {
    diffusionFollowUpEnabled: src.diffusionFollowUpEnabled !== false,
    diffusionFollowUpDelayDays: delayDays,
    diffusionFollowUpDayMode: dayMode,
    diffusionFollowUpTemplateId: String(src.diffusionFollowUpTemplateId ?? '').trim(),
    diffusionAutoSyncBrevoEnabled: src.diffusionAutoSyncBrevoEnabled !== false,
    diffusionDailyQuotaWarnThreshold: dailyQuota
  };
}

/** Ajoute `delayDays` (`[1, 180]`) en jours ouvrables ou calendaires (UTC pur, zéro dérive TZ). */
export function addDelayToDate(baseDateIso, delayDays = 20, dayMode = 'business') {
  const match = String(baseDateIso || '').trim().match(YMD_RE);
  if (!match) return '';
  const safeDays = Math.min(
    MAX_FOLLOWUP_DELAY_DAYS,
    Math.max(MIN_FOLLOWUP_DELAY_DAYS, Math.round(Number(delayDays) || 20))
  );
  const mode = String(dayMode || 'business').trim().toLowerCase() === 'calendar' ? 'calendar' : 'business';
  const cursor = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(cursor.getTime())) return '';
  if (mode === 'calendar') {
    cursor.setUTCDate(cursor.getUTCDate() + safeDays);
  } else {
    let added = 0;
    while (added < safeDays) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      const day = cursor.getUTCDay();
      if (day !== 0 && day !== 6) added++;
    }
  }
  const yyyy = cursor.getUTCFullYear();
  const mm = String(cursor.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(cursor.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Filtre les fiches `contact_1` éligibles à la file « Relances prêtes » à `referenceDateYmd`. */
export function getFollowUpDueContacts(contacts = [], gigs = [], referenceDateYmd = '') {
  const refYmd = YMD_RE.test(String(referenceDateYmd || '').trim())
    ? String(referenceDateYmd).trim().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const pipelineIndex = buildContactPipelineIndex(gigs);
  return (Array.isArray(contacts) ? contacts : []).filter((contact) => {
    if (!contact || contact.ne_pas_relancer === true) return false;
    if (normalizeProspectStatus(contact.statut_prospection) !== 'contact_1') return false;
    const dueMatch = String(contact.date_prochaine_relance || '').trim().match(YMD_RE);
    if (!dueMatch || dueMatch[0] > refYmd) return false;
    const email = String(contact.email || '').trim();
    if (!email || !EMAIL_RE.test(email)) return false;
    if (isContactScheduled(contact)) return false;
    const state = resolveContactPipelineState(contact, pipelineIndex);
    return state.status !== 'deja_programme' && state.status !== 'dossier_en_cours';
  });
}

/** Détecte les journées dont le cumul (`programme_brevo` existants + tranches prévues) dépasse le seuil. */
export function computeDailyQuotaWarnings(lots = [], allContacts = [], warnThreshold = 200) {
  const threshold = Math.min(MAX_DAILY_QUOTA_WARN, Math.max(MIN_DAILY_QUOTA_WARN, Math.round(Number(warnThreshold) || 200)));
  const plannedByDay = new Map();
  const plannedIdsByDay = new Map();
  for (const lot of Array.isArray(lots) ? lots : []) {
    const day = String(lot?.scheduledDateIso || '').trim().slice(0, 10);
    if (!YMD_RE.test(day)) continue;
    const ids = Array.isArray(lot?.contactIds) ? lot.contactIds : (lot?.contacts || []).map((c) => c?.id);
    if (!plannedIdsByDay.has(day)) plannedIdsByDay.set(day, new Set());
    ids.filter(Boolean).forEach((id) => plannedIdsByDay.get(day).add(id));
    plannedByDay.set(day, (plannedByDay.get(day) || 0) + (Array.isArray(lot?.contacts) ? lot.contacts.length : ids.length));
  }
  const existingByDay = new Map();
  for (const c of Array.isArray(allContacts) ? allContacts : []) {
    if (!c || c.envoi_programme_statut !== 'programme_brevo') continue;
    const day = String(c.envoi_programme_date || '').trim().slice(0, 10);
    if (!plannedByDay.has(day) || (c.id && plannedIdsByDay.get(day)?.has(c.id))) continue;
    existingByDay.set(day, (existingByDay.get(day) || 0) + 1);
  }
  return Array.from(plannedByDay.entries())
    .map(([dateIso, plannedCount]) => {
      const existingCount = existingByDay.get(dateIso) || 0;
      return { dateIso, existingCount, plannedCount, totalCount: existingCount + plannedCount, threshold };
    })
    .filter((entry) => entry.totalCount > threshold)
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
}
