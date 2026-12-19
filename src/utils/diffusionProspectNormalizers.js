/**
 * Dictionnaires d'alias FR/PT/EN et normaliseurs purs pour les attributs CRM
 * de prospection Diffusion (`statut_prospection`, `mois_cible`, booléens).
 */

export {
  BREVO_SEND_STATUSES,
  BREVO_BLOCK_REASONS,
  DEFAULT_FOLLOWUP_AND_BREVO_FIELDS,
  normalizeFollowUpDelayDays,
  normalizeFollowUpDayMode,
  normalizeBrevoSendStatus,
  normalizeBrevoBlockReason
} from './diffusionBrevoNormalizers.js';

export const PROSPECT_STATUSES = ['non_contacte', 'contact_1', 'relance_2', 'interesse_n1'];

export const SCHEDULED_SEND_STATUSES = ['none', 'brouillon_brevo', 'programme_brevo', 'envoye'];

export const SCHEDULED_SEND_MODELS = ['contact_1', 'relance_2', 'custom'];

export const DEFAULT_SCHEDULE_FIELDS = Object.freeze({
  envoi_programme_date: '',
  envoi_programme_statut: 'none',
  envoi_programme_campagne_id: '',
  envoi_programme_modele: '',
  envoi_programme_lot: ''
});

const STATUS_ALIASES = {
  noncontacte: 'non_contacte',
  naocontatado: 'non_contacte',
  nouveau: 'non_contacte',
  novo: 'non_contacte',
  '0': 'non_contacte',
  contact1: 'contact_1',
  '1ercontact': 'contact_1',
  premiercontact: 'contact_1',
  primeirocontato: 'contact_1',
  '1': 'contact_1',
  relance2: 'relance_2',
  '2erelance': 'relance_2',
  '2oretorno': 'relance_2',
  relance: 'relance_2',
  retorno: 'relance_2',
  '2': 'relance_2',
  interessen1: 'interesse_n1',
  interesse: 'interesse_n1',
  interessado: 'interesse_n1',
  n1: 'interesse_n1',
  '3': 'interesse_n1'
};

const MONTH_ALIASES = {
  jan: '01',
  janvier: '01',
  janeiro: '01',
  january: '01',
  fev: '02',
  feb: '02',
  fevrier: '02',
  fevereiro: '02',
  february: '02',
  mar: '03',
  mars: '03',
  marco: '03',
  march: '03',
  avr: '04',
  abr: '04',
  apr: '04',
  avril: '04',
  abril: '04',
  april: '04',
  mai: '05',
  may: '05',
  maio: '05',
  jun: '06',
  juin: '06',
  junho: '06',
  june: '06',
  jul: '07',
  juil: '07',
  juillet: '07',
  julho: '07',
  july: '07',
  aou: '08',
  ago: '08',
  aug: '08',
  aout: '08',
  agosto: '08',
  august: '08',
  sep: '09',
  sept: '09',
  set: '09',
  septembre: '09',
  setembro: '09',
  september: '09',
  oct: '10',
  out: '10',
  octobre: '10',
  outubro: '10',
  october: '10',
  nov: '11',
  novembre: '11',
  novembro: '11',
  november: '11',
  dec: '12',
  dez: '12',
  decembre: '12',
  dezembro: '12',
  december: '12'
};

const TRUE_TOKENS = new Set(['true', '1', 'oui', 'yes', 'sim', 'vrai', 'x', 'o', 's', 'direct', 'bloque', 'stop']);
const FALSE_TOKENS = new Set(['false', '0', 'non', 'no', 'nao', 'faux', 'n']);

function foldToken(raw) {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/** Normalise un statut de prospection vers l'un des 4 états canoniques (ou `undefined` si `allowEmpty` et vide). */
export function normalizeProspectStatus(raw, { allowEmpty = false } = {}) {
  const token = foldToken(raw);
  if (!token) return allowEmpty ? undefined : 'non_contacte';
  if (STATUS_ALIASES[token]) return STATUS_ALIASES[token];
  return allowEmpty ? undefined : 'non_contacte';
}

/** Normalise un mois cible récurrent vers `'01'`..`'12'` (ou `''` si absent/invalide). */
export function normalizeTargetMonth(raw) {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';
  if (/^\d{1,2}$/.test(clean)) {
    const num = Number(clean);
    return num >= 1 && num <= 12 ? String(num).padStart(2, '0') : '';
  }
  const isoMatch = clean.match(/^\d{4}[-/](\d{1,2})(?:[-/]\d{1,2})?$/);
  if (isoMatch) {
    const num = Number(isoMatch[1]);
    return num >= 1 && num <= 12 ? String(num).padStart(2, '0') : '';
  }
  const key = foldToken(clean).replace(/\d+/g, '');
  if (MONTH_ALIASES[key]) return MONTH_ALIASES[key];
  const prefix = key.slice(0, 4);
  if (MONTH_ALIASES[prefix]) return MONTH_ALIASES[prefix];
  return MONTH_ALIASES[key.slice(0, 3)] || '';
}

/** Normalise un drapeau booléen issu d'un CSV ou d'un formulaire sans écraser les cellules vides. */
export function normalizeBooleanFlag(raw, { allowEmpty = false } = {}) {
  if (typeof raw === 'boolean') return raw;
  const token = foldToken(raw);
  if (!token) return allowEmpty ? undefined : false;
  if (TRUE_TOKENS.has(token)) return true;
  if (FALSE_TOKENS.has(token)) return false;
  return allowEmpty ? undefined : false;
}

/** Normalise le statut d'envoi programmé vers l'un des 4 états canoniques (défaut `'none'`). */
export function normalizeScheduledSendStatus(raw) {
  const clean = String(raw ?? '').trim().toLowerCase();
  return SCHEDULED_SEND_STATUSES.includes(clean) ? clean : 'none';
}

/** Normalise le modèle associé à un envoi programmé (`'contact_1' | 'relance_2' | 'custom' | ''`). */
export function normalizeScheduledSendModel(raw) {
  const clean = String(raw ?? '').trim().toLowerCase();
  return SCHEDULED_SEND_MODELS.includes(clean) ? clean : '';
}

/** Indique si la fiche dispose d'un envoi programmé ou d'un brouillon daté en attente d'expédition. */
export function isContactScheduled(contact = {}) {
  const st = normalizeScheduledSendStatus(contact?.envoi_programme_statut);
  return st === 'programme_brevo' || st === 'brouillon_brevo';
}
