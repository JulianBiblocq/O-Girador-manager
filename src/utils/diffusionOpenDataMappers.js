/**
 * Primitives pures de normalisation et de mapping des enregistrements Open Data
 * (Mairies Service-Public & Festivals Ministère de la Culture / data.gouv.fr)
 * vers le schéma CRM `contacts_diffusion`.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEPT_RE = /^(?:0[1-9]|[1-8]\d|9[0-5]|2[AB]|97[1-6])$/;

/** Normalise un code département français (`01`..`95`, `2A`, `2B`, `971`..`976`). */
export function normalizeDepartmentCode(raw) {
  let clean = String(raw || '').trim().toUpperCase();
  if (/^[1-9]$/.test(clean)) clean = `0${clean}`;
  return DEPT_RE.test(clean) ? clean : '';
}

/** Extrait la première adresse e-mail syntaxiquement valide d'une chaîne multi-valeurs. */
export function extractFirstValidEmail(raw) {
  const parts = String(raw || '').split(/[;,\s]+/);
  for (const part of parts) {
    const candidate = part.trim().replace(/^<|>$/g, '');
    if (EMAIL_RE.test(candidate)) return candidate;
  }
  return '';
}

function parseJsonOrRaw(raw) {
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (!trimmed || (trimmed[0] !== '[' && trimmed[0] !== '{')) return trimmed;
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

function extractFirstValue(raw, key = 'valeur') {
  const parsed = parseJsonOrRaw(raw);
  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      const val = typeof item === 'string' ? item : item?.[key];
      if (String(val || '').trim()) return String(val).trim();
    }
    return '';
  }
  if (parsed && typeof parsed === 'object') return String(parsed[key] || '').trim();
  return String(parsed || '').trim();
}

/** Mappe un enregistrement brut de l'Annuaire Service-Public vers le schéma `contacts_diffusion`. */
export function mapMairieRecord(rawRecord = {}) {
  const rec = rawRecord.fields || rawRecord;
  const nom = String(rec.nom || '').trim();
  const cityFromAddr = extractFirstValue(rec.adresse, 'nom_commune');
  const cityFallback = nom.includes(' - ') ? nom.split(' - ').slice(1).join(' - ').trim() : '';
  const ville = cityFromAddr || cityFallback;
  const site = extractFirstValue(rec.site_internet, 'valeur');
  return {
    nom_structure: nom || (ville ? `Mairie - ${ville}` : ''),
    nom_contact: '',
    type: 'Mairie',
    email: extractFirstValidEmail(rec.adresse_courriel),
    telephone: extractFirstValue(rec.telephone, 'valeur'),
    ville,
    date_dernier_contact: '',
    date_prochaine_relance: '',
    notes: site ? `Site web : ${site}` : '',
    _meta: {
      insee: String(rec.code_insee_commune || '').trim(),
      isAnnex: /\b(?:annexe|d[eé]l[eé]gu[eé]e)\b/i.test(nom)
    }
  };
}

/** Dédoublonne les mairies annexes/déléguées sans courriel lorsqu'une mairie principale existe. */
export function deduplicateMairiesContacts(entries = []) {
  const mainByCommune = new Set();
  for (const item of entries) {
    const key = (item._meta?.insee || item.ville || '').trim().toLowerCase();
    if (key && !item._meta?.isAnnex) mainByCommune.add(key);
  }
  const kept = [];
  const seenCommune = new Map();
  for (const item of entries) {
    const key = (item._meta?.insee || item.ville || '').trim().toLowerCase();
    if (item._meta?.isAnnex && !item.email && key && mainByCommune.has(key)) continue;
    const { _meta, ...contact } = item;
    if (key && !_meta?.isAnnex && seenCommune.has(key)) {
      const prevIdx = seenCommune.get(key);
      if (!kept[prevIdx].email && contact.email) kept[prevIdx] = contact;
      continue;
    }
    if (key && !_meta?.isAnnex) seenCommune.set(key, kept.length);
    kept.push(contact);
  }
  return kept;
}

/** Vérifie si la discipline d'un festival correspond à Musique, Spectacle vivant ou Pluridisciplinaire. */
export function isMusicOrLiveDiscipline(rawDiscipline) {
  const norm = String(rawDiscipline || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return norm.includes('musique')
    || norm.includes('spectacle vivant')
    || norm.includes('pluridisciplinaire');
}

/** Mappe un enregistrement brut Festivals (data.gouv.fr / Ministère de la Culture) vers `contacts_diffusion`. */
export function mapFestivalRecord(rawRecord = {}) {
  const rec = rawRecord.fields || rawRecord;
  const nom = String(rec['\uFEFFNom du festival'] || rec['Nom du festival'] || rec.nom_du_festival || '').trim();
  const ville = String(rec['Commune principale de déroulement'] || rec.commune_principale_de_deroulement || '').trim();
  const discipline = String(rec['Discipline dominante'] || rec.discipline_dominante || '').trim();
  const periode = String(
    rec['Période principale de déroulement du festival']
    || rec.periode_principale_de_deroulement_du_festival
    || ''
  ).trim();
  const rawSite = String(rec['Site internet du festival'] || rec.site_internet_du_festival || '').trim();
  const site = rawSite && !/^https?:\/\//i.test(rawSite) ? `https://${rawSite}` : rawSite;
  const email = extractFirstValidEmail(rec['Adresse e-mail'] || rec.adresse_e_mail || rec.courriel || '');
  const notes = [discipline, periode, site ? `Site web : ${site}` : ''].filter(Boolean).join(' • ');
  return {
    nom_structure: nom,
    nom_contact: '',
    type: 'Festival',
    email,
    telephone: '',
    ville,
    date_dernier_contact: '',
    date_prochaine_relance: '',
    notes,
    _meta: {
      discipline,
      insee: String(rec['Code Insee commune'] || rec.code_insee_commune || '').trim()
    }
  };
}
