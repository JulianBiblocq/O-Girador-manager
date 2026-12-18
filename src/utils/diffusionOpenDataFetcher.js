/**
 * Connecteur client HTTPS Open Data (Licence Ouverte v2.0) pour le Carnet CRM Diffusion :
 * - Mairies officielles (`api-lannuaire.service-public.gouv.fr`) par code département ;
 * - Festivals recensés — Ministère de la Culture (`tabular-api.data.gouv.fr`, ressource
 *   officielle `festivals-global-festivals`), avec filtrage optionnel Musique & Spectacle vivant.
 * Pagination par tranches de 100 fiches plafonnée à 500 fiches et support complet du Mode Démo.
 */

import { isDemoMode } from '../demo/demoManager.js';
import {
  normalizeDepartmentCode,
  extractFirstValidEmail,
  mapMairieRecord,
  deduplicateMairiesContacts,
  isMusicOrLiveDiscipline,
  mapFestivalRecord
} from './diffusionOpenDataMappers.js';
import {
  ZERO_PREFIX_DEPARTMENTS,
  buildDemoOpenDataRecords
} from './diffusionOpenDataDemo.js';

export {
  normalizeDepartmentCode,
  extractFirstValidEmail,
  mapMairieRecord,
  deduplicateMairiesContacts,
  isMusicOrLiveDiscipline,
  mapFestivalRecord
};

export const OPEN_DATA_PAGE_SIZE = 100;
export const OPEN_DATA_MAX_RECORDS = 500;

const MAIRIES_API_URL = 'https://api-lannuaire.service-public.gouv.fr/api/explore/v2.1/catalog/datasets/api-lannuaire-administration/records';
const FESTIVALS_API_URL = 'https://tabular-api.data.gouv.fr/api/resources/47ac11c2-8a00-46a7-9fa8-9b802643f975/data/';

async function fetchMairiesPages(dept, fetchFn) {
  const rawEntries = [];
  let totalAvailable = 0;
  for (let offset = 0; offset < OPEN_DATA_MAX_RECORDS; offset += OPEN_DATA_PAGE_SIZE) {
    const params = new URLSearchParams({
      limit: String(OPEN_DATA_PAGE_SIZE),
      offset: String(offset),
      where: `pivot LIKE "mairie" AND startswith(code_insee_commune, "${dept}")`
    });
    const res = await fetchFn(`${MAIRIES_API_URL}?${params.toString()}`);
    if (!res.ok) throw new Error(`API Annuaire Service-Public indisponible (HTTP ${res.status}).`);
    const payload = await res.json();
    const pageRows = Array.isArray(payload?.results) ? payload.results : [];
    totalAvailable = Number(payload?.total_count || totalAvailable || pageRows.length);
    rawEntries.push(...pageRows.map(mapMairieRecord));
    if (pageRows.length < OPEN_DATA_PAGE_SIZE || rawEntries.length >= totalAvailable) break;
  }
  return { contacts: deduplicateMairiesContacts(rawEntries), totalAvailable };
}

async function fetchFestivalsPages(dept, fetchFn) {
  const rawEntries = [];
  let totalAvailable = 0;
  const maxPages = Math.ceil(OPEN_DATA_MAX_RECORDS / OPEN_DATA_PAGE_SIZE);
  for (let page = 1; page <= maxPages; page++) {
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(OPEN_DATA_PAGE_SIZE)
    });
    if (ZERO_PREFIX_DEPARTMENTS[dept]) {
      params.set('Département principal de déroulement__exact', ZERO_PREFIX_DEPARTMENTS[dept]);
    } else {
      const pad = dept.length === 3 ? '00' : '000';
      const padMax = dept.length === 3 ? '99' : '999';
      params.set('Code Insee commune__greater', `${dept}${pad}`);
      params.set('Code Insee commune__less', `${dept}${padMax}`);
    }
    const res = await fetchFn(`${FESTIVALS_API_URL}?${params.toString()}`);
    if (!res.ok) throw new Error(`API Festivals data.gouv.fr indisponible (HTTP ${res.status}).`);
    const payload = await res.json();
    const pageRows = Array.isArray(payload?.data)
      ? payload.data
      : (Array.isArray(payload?.results) ? payload.results : []);
    totalAvailable = Number(payload?.meta?.total || payload?.total_count || totalAvailable || pageRows.length);
    for (const row of pageRows) {
      const mapped = mapFestivalRecord(row);
      const insee = mapped._meta?.insee;
      if (insee && !insee.padStart(5, '0').toUpperCase().startsWith(dept)) continue;
      rawEntries.push(mapped);
    }
    if (pageRows.length < OPEN_DATA_PAGE_SIZE || page * OPEN_DATA_PAGE_SIZE >= totalAvailable) break;
  }
  return { contacts: rawEntries, totalAvailable };
}

/** Récupère les fiches Open Data (Mairies ou Festivals) d'un département et applique les filtres choisis. */
export async function fetchOpenDataContacts({
  source = 'mairies',
  department = '',
  onlyMusicLive = true,
  onlyWithEmail = false,
  fetchFn = globalThis.fetch,
  demoMode = isDemoMode()
} = {}) {
  const dept = normalizeDepartmentCode(department);
  if (!dept) throw new Error('Code département invalide (ex. 56, 29, 2A ou 971).');
  let contacts = [];
  let totalAvailable = 0;
  if (demoMode) {
    contacts = buildDemoOpenDataRecords(source);
    totalAvailable = contacts.length;
  } else if (source === 'festivals') {
    ({ contacts, totalAvailable } = await fetchFestivalsPages(dept, fetchFn));
  } else {
    ({ contacts, totalAvailable } = await fetchMairiesPages(dept, fetchFn));
  }
  if (source === 'festivals' && onlyMusicLive) {
    contacts = contacts.filter((c) => isMusicOrLiveDiscipline(c._meta?.discipline || c.notes));
  }
  const cleaned = contacts
    .map(({ _meta, ...contact }) => contact)
    .filter((c) => c.nom_structure && (!onlyWithEmail || Boolean(c.email)));
  return {
    source,
    department: dept,
    contacts: cleaned,
    totalAvailable,
    truncated: totalAvailable > OPEN_DATA_MAX_RECORDS,
    demo: Boolean(demoMode)
  };
}
