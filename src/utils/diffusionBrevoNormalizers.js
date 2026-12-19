/**
 * Normaliseurs purs des champs rétrocompatibles Brevo et relances configurables
 * sur `contacts_diffusion` (extrait pour préserver la modularité <= 155 L utiles).
 */

export const BREVO_SEND_STATUSES = [
  'none',
  'delivered',
  'opened',
  'clicked',
  'soft_bounce',
  'hard_bounce',
  'unsubscribed',
  'spam'
];

export const BREVO_BLOCK_REASONS = ['unsubscribed', 'hard_bounce', 'spam', 'manual'];

export const DEFAULT_FOLLOWUP_AND_BREVO_FIELDS = Object.freeze({
  relance_delai_jours: null,
  relance_mode_jours: '',
  relance_template_id: '',
  envoi_programme_promu_id: '',
  brevo_dernier_statut_envoi: 'none',
  brevo_raison_blocage: '',
  brevo_nb_ouvertures: 0,
  brevo_nb_clics: 0,
  brevo_stats_maj_at: ''
});

/** Normalise le délai de relance stocké sur une fiche (`0` = désactivé, `1..180` = surcharge, `null` = défaut asso). */
export function normalizeFollowUpDelayDays(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num)) return null;
  if (Math.round(num) <= 0) return 0;
  return Math.min(180, Math.max(1, Math.round(num)));
}

/** Normalise le mode de calcul de relance (`'business' | 'calendar' | ''`). */
export function normalizeFollowUpDayMode(raw) {
  const clean = String(raw ?? '').trim().toLowerCase();
  return clean === 'business' || clean === 'calendar' ? clean : '';
}

/** Normalise le dernier statut Brevo d'envoi d'une fiche (`'none'` par défaut). */
export function normalizeBrevoSendStatus(raw) {
  const clean = String(raw ?? '').trim().toLowerCase();
  return BREVO_SEND_STATUSES.includes(clean) ? clean : 'none';
}

/** Normalise la raison de blocage d'une fiche (`'unsubscribed' | 'hard_bounce' | 'spam' | 'manual' | ''`). */
export function normalizeBrevoBlockReason(raw) {
  const clean = String(raw ?? '').trim().toLowerCase();
  return BREVO_BLOCK_REASONS.includes(clean) ? clean : '';
}

/** Retourne la clé i18n de confirmation obligatoire avant déblocage (`''` si aucune requise). */
export function getUnblockConfirmationKey(contact = {}) {
  const reason = normalizeBrevoBlockReason(contact?.brevo_raison_blocage);
  if (reason === 'spam') return 'diffusion.crm.confirmUnblockSpam';
  if (reason === 'unsubscribed') return 'diffusion.crm.confirmUnblockUnsubscribed';
  return '';
}
