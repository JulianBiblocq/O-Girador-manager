/**
 * Normaliseurs purs et constantes pour l'historique relationnel CRM Diffusion
 * (`historique_relation`, années, tarifs, interlocuteurs et prestations passées).
 */

export const RELATION_HISTORIES = ['aucun', 'deja_echange', 'deja_joue'];
export const RELATION_HISTORY_RANK = Object.freeze({ aucun: 0, deja_echange: 1, deja_joue: 2 });
export const MAX_HISTORICAL_INTERLOCUTORS = 10;
export const MAX_HISTORICAL_PRESTATIONS = 15;

export const DEFAULT_HISTORY_FIELDS = Object.freeze({
  historique_relation: 'aucun',
  annees_historique: '',
  a_verifier: false,
  motif_verification: '',
  interlocuteurs_historiques: [],
  prestations_historiques: [],
  dernier_tarif_pratique: null
});

const RELATION_ALIASES = {
  aucun: 'aucun',
  nouveau: 'aucun',
  novo: 'aucun',
  new: 'aucun',
  none: 'aucun',
  nenhum: 'aucun',
  '0': 'aucun',
  dejaechange: 'deja_echange',
  echange: 'deja_echange',
  devis: 'deja_echange',
  devispasse: 'deja_echange',
  jatrocado: 'deja_echange',
  trocado: 'deja_echange',
  jacontatado: 'deja_echange',
  exchanged: 'deja_echange',
  '1': 'deja_echange',
  dejajoue: 'deja_joue',
  joue: 'deja_joue',
  dejaprogramme: 'deja_joue',
  programme: 'deja_joue',
  jatocou: 'deja_joue',
  jajogou: 'deja_joue',
  played: 'deja_joue',
  booked: 'deja_joue',
  client: 'deja_joue',
  '2': 'deja_joue'
};

const YEAR_RE = /(?:19|20)\d{2}/g;
const YEAR_SINGLE_RE = /(?:19|20)\d{2}/;

export function foldHistoryKey(raw) {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

export function extractHistoryYear(raw) {
  const match = String(raw ?? '').match(YEAR_SINGLE_RE);
  return match ? match[0] : '';
}

function sortByYearDesc(a, b) {
  return (Number(b.annee) || 0) - (Number(a.annee) || 0);
}

/** Normalise l'antériorité relationnelle FR/PT/EN vers `'aucun' | 'deja_echange' | 'deja_joue'`. */
export function normalizeRelationHistory(raw, { allowEmpty = false } = {}) {
  const token = foldHistoryKey(raw);
  if (!token) return allowEmpty ? undefined : 'aucun';
  if (RELATION_ALIASES[token]) return RELATION_ALIASES[token];
  return allowEmpty ? undefined : 'aucun';
}

/** Promotion non régressive entre deux statuts (`deja_joue > deja_echange > aucun`). */
export function promoteRelationHistory(existing, incoming) {
  const cur = normalizeRelationHistory(existing);
  const next = normalizeRelationHistory(incoming);
  return RELATION_HISTORY_RANK[next] > RELATION_HISTORY_RANK[cur] ? next : cur;
}

/** Extrait, dédoublonne et trie les années 4 chiffres au format `'2019, 2023, 2024'`. */
export function normalizeHistoryYears(raw) {
  const text = Array.isArray(raw) ? raw.join(', ') : String(raw ?? '');
  const found = text.match(YEAR_RE) || [];
  return [...new Set(found)].sort((a, b) => Number(a) - Number(b)).join(', ');
}

/** Fusionne deux chaînes/tableaux d'années historiques sans doublon. */
export function mergeHistoryYears(existing, incoming) {
  return normalizeHistoryYears([existing ?? '', incoming ?? '']);
}

/** Parse et arrondit au centime un montant >= 0 (`null` ou `undefined` si vide/invalide). */
export function normalizeTarifAmount(raw, { allowEmpty = false } = {}) {
  if (raw === null || raw === undefined || raw === '') return allowEmpty ? undefined : null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw * 100) / 100 : (allowEmpty ? undefined : null);
  }
  const cleaned = String(raw).replace(/R\$|€|\$|\s|\u00A0/g, '').trim();
  if (!cleaned) return allowEmpty ? undefined : null;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let normalized = cleaned;
  if (lastComma >= 0 && lastDot >= 0) {
    normalized = lastComma > lastDot ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned.replace(/,/g, '');
  } else if (lastComma >= 0) {
    normalized = cleaned.replace(',', '.');
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : (allowEmpty ? undefined : null);
}

/** Normalise, trie (année décroissante) et borne à 10 les interlocuteurs historiques. */
export function normalizeHistoricalInterlocutors(list) {
  if (!Array.isArray(list)) return [];
  const items = [];
  list.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const entry = {
      id: String(raw.id || `intl_${idx}_${Date.now()}`).trim(),
      nom: String(raw.nom || '').trim(),
      role: String(raw.role || '').trim(),
      email: String(raw.email || '').trim(),
      telephone: String(raw.telephone || '').trim(),
      annee: extractHistoryYear(raw.annee),
      notes: String(raw.notes || '').trim()
    };
    if (entry.nom || entry.email || entry.telephone) items.push(entry);
  });
  return items.sort(sortByYearDesc).slice(0, MAX_HISTORICAL_INTERLOCUTORS);
}

/** Normalise, trie (année décroissante) et borne à 15 les prestations passées. */
export function normalizeHistoricalPrestations(list, defaultCurrency = 'EUR') {
  if (!Array.isArray(list)) return [];
  const fallbackCurr = String(defaultCurrency || 'EUR').trim().toUpperCase() || 'EUR';
  const items = [];
  list.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const entry = {
      id: String(raw.id || `prest_${idx}_${Date.now()}`).trim(),
      annee: extractHistoryYear(raw.annee),
      evenement: String(raw.evenement || '').trim(),
      montant: normalizeTarifAmount(raw.montant),
      devise: String(raw.devise || fallbackCurr).trim().toUpperCase() || fallbackCurr,
      notes: String(raw.notes || '').trim()
    };
    if (entry.annee || entry.evenement || entry.montant !== null) items.push(entry);
  });
  return items.sort(sortByYearDesc).slice(0, MAX_HISTORICAL_PRESTATIONS);
}
