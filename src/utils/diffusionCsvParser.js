/**
 * Mapping d'en-têtes FR/PT/EN, validation métier et dédoublonnage multi-critères
 * pour l'import CSV des contacts organisateurs du Pôle Diffusion.
 */

import { DIFFUSION_CONTACT_TYPES } from '../components/diffusion/diffusionUiTokens.js';
import { detectCsvDelimiter, parseRfc4180Rows } from './diffusionCsvRfc4180.js';
import {
  normalizeProspectStatus,
  normalizeTargetMonth,
  normalizeBooleanFlag
} from './diffusionProspectUtils.js';
import {
  HISTORY_HEADER_ALIASES,
  EMPTY_CSV_HISTORY_FIELDS,
  applyHistoryCsvCell,
  extractCsvHistoryFields,
  applyHistoryMergePatch
} from './diffusionCsvHistoryHelper.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTACT_MERGE_FIELDS = [
  'nom_structure', 'nom_contact', 'type', 'email', 'telephone',
  'ville', 'date_dernier_contact', 'date_prochaine_relance', 'notes'
];

const HEADER_ALIASES = {
  nom_structure: ['nomstructure', 'structure', 'organisation', 'organisateur', 'organization', 'company', 'instituicao', 'organizacao', 'entite', 'association', 'entreprise'],
  nom_contact: ['nomcontact', 'contact', 'nom', 'interlocuteur', 'responsable', 'nome', 'contato', 'name', 'prenomnom'],
  type: ['type', 'typestructure', 'categorie', 'category', 'tipo', 'tipodeinstituicao'],
  email: ['email', 'mail', 'courriel', 'adresseemail', 'adressemail'],
  telephone: ['telephone', 'tel', 'phone', 'mobile', 'portable', 'telefone', 'celular'],
  ville: ['ville', 'commune', 'city', 'cidade', 'localite', 'lieu'],
  date_dernier_contact: ['datederniercontact', 'derniercontact', 'lastcontact', 'ultimocontato'],
  date_prochaine_relance: ['dateprochainerelance', 'prochainerelance', 'relance', 'nextfollowup', 'proximoretorno'],
  notes: ['notes', 'note', 'commentaires', 'commentaire', 'remarques', 'observations', 'anotacoes'],
  relation_directe: ['relationdirecte', 'contactdirect', 'direct', 'relacaodireta', 'contatodireto'],
  statut_prospection: ['statutprospection', 'statutprospect', 'statut', 'statusprospection', 'statusprospeccao', 'status', 'etapeprospection'],
  mois_cible: ['moiscible', 'mois', 'mesalvo', 'mes', 'targetmonth', 'month', 'periodecible'],
  ne_pas_relancer: ['nepasrelancer', 'nopush', 'bloque', 'block', 'naoretornar', 'naocontatar', 'optout', 'stop'],
  ...HISTORY_HEADER_ALIASES
};

function normalizeHeaderKey(raw) {
  return String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function normalizeTextKey(raw) {
  return String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Normalise un type brut importé vers une valeur canonique `DIFFUSION_CONTACT_TYPES`. */
export function normalizeDiffusionContactType(rawType) {
  const key = normalizeHeaderKey(rawType);
  if (!key) return 'Autre';
  if (key.includes('festival') || key.includes('fest')) return 'Festival';
  if (key.includes('carnaval') || key.includes('carna')) return 'Carnaval';
  if (key.includes('mairie') || key.includes('collectivite') || key.includes('prefeitura') || key.includes('commune') || key.includes('ville')) return 'Mairie';
  if (key.includes('salle') || key.includes('theatre') || key.includes('spectacle') || key.includes('casa') || key.includes('smac')) return 'Salle';
  if (key.includes('prive') || key.includes('privado') || key.includes('entreprise') || key.includes('mariage')) return 'Prive';
  return DIFFUSION_CONTACT_TYPES.find((item) => normalizeHeaderKey(item) === key) || 'Autre';
}

function normalizeDateCell(rawDate) {
  const clean = String(rawDate || '').trim();
  if (!clean) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const frMatch = clean.match(/^(\d{2})[/.-](\d{2})[/.-](\d{4})$/);
  return frMatch ? `${frMatch[3]}-${frMatch[2]}-${frMatch[1]}` : '';
}

function resolveColumnField(headerLabel) {
  const key = normalizeHeaderKey(headerLabel);
  if (!key) return null;
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(key)) return field;
  }
  return null;
}

function buildStructureCityKey(structure, city) {
  const s = normalizeTextKey(structure);
  return s ? `${s}|${normalizeTextKey(city)}` : '';
}

function mapRowToContact(row, colMap) {
  const contact = {
    nom_structure: '', nom_contact: '', type: 'Autre', email: '', telephone: '',
    ville: '', date_dernier_contact: '', date_prochaine_relance: '', notes: '',
    relation_directe: undefined, statut_prospection: undefined, mois_cible: '', ne_pas_relancer: undefined,
    ...EMPTY_CSV_HISTORY_FIELDS
  };
  row.forEach((val, idx) => {
    const field = colMap[idx];
    if (!field) return;
    const trimmed = String(val ?? '').trim();
    if (applyHistoryCsvCell(contact, field, trimmed)) return;
    if (field === 'type') contact.type = normalizeDiffusionContactType(trimmed);
    else if (field.startsWith('date_')) contact[field] = normalizeDateCell(trimmed);
    else if (field === 'mois_cible') contact.mois_cible = normalizeTargetMonth(trimmed);
    else if (field === 'statut_prospection') contact.statut_prospection = normalizeProspectStatus(trimmed, { allowEmpty: true });
    else if (field === 'relation_directe' || field === 'ne_pas_relancer') contact[field] = normalizeBooleanFlag(trimmed, { allowEmpty: true });
    else contact[field] = trimmed;
  });
  return contact;
}

/**
 * Valide et dédoublonne une liste de fiches contacts entrantes contre `existingContacts`
 * (par e-mail insensible à la casse ou couple normalisé `structure|ville`, ainsi qu'en intra-lot).
 */
export function deduplicateDiffusionContacts(incomingContacts = [], existingContacts = [], { rowNumberOffset = 1 } = {}) {
  const emailIndex = new Map();
  const structCityIndex = new Map();
  for (const existing of Array.isArray(existingContacts) ? existingContacts : []) {
    const mailKey = String(existing.email || '').trim().toLowerCase();
    if (mailKey) emailIndex.set(mailKey, { id: existing.id || null, contact: existing, intraFile: false });
    const scKey = buildStructureCityKey(existing.nom_structure, existing.ville);
    if (scKey && !structCityIndex.has(scKey)) structCityIndex.set(scKey, { id: existing.id || null, contact: existing, intraFile: false });
  }

  const validNew = [];
  const duplicates = [];
  const errors = [];
  let withoutEmailCount = 0;
  const list = Array.isArray(incomingContacts) ? incomingContacts : [];

  for (let i = 0; i < list.length; i++) {
    const rowNumber = i + rowNumberOffset;
    const raw = list[i] || {};
    const rawRel = normalizeBooleanFlag(raw.relation_directe, { allowEmpty: true });
    const rawStatus = normalizeProspectStatus(raw.statut_prospection, { allowEmpty: true });
    const rawBlocked = normalizeBooleanFlag(raw.ne_pas_relancer, { allowEmpty: true });
    const rawMonth = normalizeTargetMonth(raw.mois_cible);
    const { dupHistory, newHistory } = extractCsvHistoryFields(raw);
    const baseContact = {
      nom_structure: String(raw.nom_structure || '').trim(),
      nom_contact: String(raw.nom_contact || '').trim(),
      type: normalizeDiffusionContactType(raw.type),
      email: String(raw.email || '').trim(),
      telephone: String(raw.telephone || '').trim(),
      ville: String(raw.ville || '').trim(),
      date_dernier_contact: normalizeDateCell(raw.date_dernier_contact),
      date_prochaine_relance: normalizeDateCell(raw.date_prochaine_relance),
      notes: String(raw.notes || '').trim(),
      mois_cible: rawMonth
    };
    if (!baseContact.nom_structure && !baseContact.nom_contact) {
      errors.push({ rowNumber, code: 'missing_name' });
      continue;
    }
    if (baseContact.email && !EMAIL_RE.test(baseContact.email)) {
      errors.push({ rowNumber, code: 'invalid_email', value: baseContact.email });
      continue;
    }
    const missingEmail = !baseContact.email;
    const mailKey = baseContact.email.toLowerCase();
    const scKey = buildStructureCityKey(baseContact.nom_structure, baseContact.ville);
    const match = (mailKey && emailIndex.get(mailKey)) || (scKey && structCityIndex.get(scKey)) || null;
    if (missingEmail) withoutEmailCount++;
    if (match) {
      const dupContact = { ...baseContact, relation_directe: rawRel, statut_prospection: rawStatus, ne_pas_relancer: rawBlocked, ...dupHistory };
      const matchedBy = mailKey && emailIndex.has(mailKey) ? 'email' : 'structure_city';
      duplicates.push({ rowNumber, contact: dupContact, missingEmail, existingId: match.id, existingContact: match.contact, matchedBy, intraFile: match.intraFile });
      continue;
    }
    const contact = { ...baseContact, relation_directe: rawRel ?? false, statut_prospection: rawStatus ?? 'non_contacte', ne_pas_relancer: rawBlocked ?? false, ...newHistory };
    validNew.push({ rowNumber, contact, missingEmail });
    if (mailKey) emailIndex.set(mailKey, { id: null, contact, intraFile: true });
    if (scKey && !structCityIndex.has(scKey)) structCityIndex.set(scKey, { id: null, contact, intraFile: true });
  }
  return { totalRows: list.length, validNew, duplicates, errors, withoutEmailCount };
}

/** Parse un CSV Diffusion RFC-4180, valide les lignes et détecte les doublons existants et intra-fichier. */
export function parseDiffusionContactsCsv(rawText, existingContacts = []) {
  const cleanText = String(rawText || '').replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(cleanText);
  const rows = parseRfc4180Rows(cleanText, delimiter);
  if (rows.length < 2) {
    return { delimiter, totalRows: 0, validNew: [], duplicates: [], errors: [{ rowNumber: 1, code: 'empty_csv' }], withoutEmailCount: 0 };
  }
  const colMap = rows[0].map(resolveColumnField);
  const mappedContacts = rows.slice(1).map((row) => mapRowToContact(row, colMap));
  return { delimiter, ...deduplicateDiffusionContacts(mappedContacts, existingContacts, { rowNumberOffset: 2 }) };
}

/** Fusionne un contact entrant sur une fiche existante sans jamais écraser un champ rempli par du vide. */
export function buildMergedContactUpdate(existing = {}, incoming = {}) {
  const merged = {};
  for (const field of CONTACT_MERGE_FIELDS) {
    const nextVal = String(incoming[field] ?? '').trim();
    const prevVal = String(existing[field] ?? '').trim();
    if (field === 'type') {
      if (nextVal && (nextVal !== 'Autre' || !prevVal)) merged[field] = nextVal;
    } else if (nextVal) {
      merged[field] = nextVal;
    }
  }
  const monthVal = normalizeTargetMonth(incoming.mois_cible);
  if (monthVal) merged.mois_cible = monthVal;
  const statusVal = normalizeProspectStatus(incoming.statut_prospection, { allowEmpty: true });
  if (statusVal) merged.statut_prospection = statusVal;
  for (const boolField of ['relation_directe', 'ne_pas_relancer']) {
    const flag = normalizeBooleanFlag(incoming[boolField], { allowEmpty: true });
    if (typeof flag === 'boolean') merged[boolField] = flag;
  }
  return applyHistoryMergePatch(existing, incoming, merged);
}
