/**
 * Utilitaires purs de filtrage temporel par saison sur « Suivi des prestations ».
 * Réutilise `seasonUtils.js` et le mois de début configuré (`saisonDebutMois`, repli 9).
 */

import {
  DEFAULT_SEASON_START_MONTH,
  getSeasonFromDate,
  getCurrentSeason,
  getPreviousSeason,
  getSeasonOptions
} from './seasonUtils.js';
import { toIsoDateString } from './treasuryMathUtils.js';

export const DEFAULT_GIG_SEASON_FILTER = 'active_and_upcoming';
export const SEASON_OPTION_PREFIX = 'season:';

/** Normalise le mois de démarrage de saison d'une association (1 à 12, repli septembre). */
export function resolveAssociationSeasonStartMonth(associationSettings = null) {
  const raw = Number(associationSettings?.saisonDebutMois);
  return Number.isInteger(raw) && raw >= 1 && raw <= 12 ? raw : DEFAULT_SEASON_START_MONTH;
}

/** Retourne la valeur de filtre correspondant à une saison explicite. */
export function getGigSeasonOptionValue(season) {
  return `${SEASON_OPTION_PREFIX}${String(season || '').trim()}`;
}

/** Extrait l'année de départ numérique d'un identifiant de saison (`YYYY` ou `YYYY-YYYY`). */
function extractSeasonStartYear(season) {
  const year = parseInt(String(season || '').split('-')[0], 10);
  return Number.isNaN(year) ? 0 : year;
}

/**
 * Construit les options de saisons disponibles pour le sélecteur :
 * inclut au moins la saison précédente (N-1) et chaque saison détectée dans les dossiers.
 */
export function buildGigSeasonFilterOptions(
  gigs = [],
  startMonth = DEFAULT_SEASON_START_MONTH,
  referenceDate = new Date()
) {
  const currentSeason = getSeasonFromDate(referenceDate, startMonth) || getCurrentSeason(startMonth);
  const previousSeason = getPreviousSeason(currentSeason);
  const detected = new Set();

  if (previousSeason) detected.add(previousSeason);
  (Array.isArray(gigs) ? gigs : []).forEach((gig) => {
    const isoDate = toIsoDateString(gig?.date);
    if (!isoDate) return;
    const season = getSeasonFromDate(isoDate, startMonth);
    if (season) detected.add(season);
  });

  const sorted = getSeasonOptions(currentSeason, Array.from(detected))
    .filter((season) => season && season !== currentSeason);

  return {
    currentSeason,
    previousSeason,
    startMonth,
    specificSeasons: sorted
  };
}

/** Indique si un dossier correspond au filtre de saison actif. */
export function matchesGigSeasonFilter(
  gig,
  filterValue = DEFAULT_GIG_SEASON_FILTER,
  startMonth = DEFAULT_SEASON_START_MONTH,
  referenceDate = new Date()
) {
  const mode = String(filterValue || DEFAULT_GIG_SEASON_FILTER).trim();
  if (mode === 'all') return true;

  const isoDate = toIsoDateString(gig?.date);
  if (!isoDate) {
    return mode === 'active_and_upcoming' || mode === 'current_only';
  }

  const currentSeason = getSeasonFromDate(referenceDate, startMonth);
  const gigSeason = getSeasonFromDate(isoDate, startMonth);

  if (mode === 'current_only') return gigSeason === currentSeason;
  if (mode === 'active_and_upcoming') {
    return extractSeasonStartYear(gigSeason) >= extractSeasonStartYear(currentSeason);
  }
  if (mode.startsWith(SEASON_OPTION_PREFIX)) {
    return gigSeason === mode.slice(SEASON_OPTION_PREFIX.length);
  }
  return true;
}

/** Filtre une liste de dossiers selon le mode de saison sélectionné. */
export function filterGigsBySeason(
  gigs = [],
  filterValue = DEFAULT_GIG_SEASON_FILTER,
  startMonth = DEFAULT_SEASON_START_MONTH,
  referenceDate = new Date()
) {
  const list = Array.isArray(gigs) ? gigs : [];
  return list.filter((gig) => matchesGigSeasonFilter(gig, filterValue, startMonth, referenceDate));
}

/**
 * Calcule le filtre à conserver (ou activer) après la sauvegarde d'un dossier,
 * afin qu'une prestation enregistrée sur une saison masquée reste immédiatement visible.
 */
export function resolveSeasonFilterAfterSave(
  gigDate,
  currentFilter = DEFAULT_GIG_SEASON_FILTER,
  startMonth = DEFAULT_SEASON_START_MONTH,
  referenceDate = new Date()
) {
  if (matchesGigSeasonFilter({ date: gigDate }, currentFilter, startMonth, referenceDate)) {
    return currentFilter;
  }
  const isoDate = toIsoDateString(gigDate);
  if (!isoDate) return DEFAULT_GIG_SEASON_FILTER;
  const currentSeason = getSeasonFromDate(referenceDate, startMonth);
  const gigSeason = getSeasonFromDate(isoDate, startMonth);
  return gigSeason === currentSeason ? 'current_only' : getGigSeasonOptionValue(gigSeason);
}
