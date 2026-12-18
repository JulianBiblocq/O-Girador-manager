import { isPastEvent, sortUpcomingEvents, sortPastEvents } from './dateUtils.js';
import {
  DEFAULT_SEASON_START_MONTH,
  getSeasonFromDate,
  getCurrentSeason,
  getSeasonOptions,
  getPreviousSeason
} from './seasonUtils.js';
import { getStudioLexiqueDefaultsForUniverse } from '../config/studioSocialConfig.js';
import { sanitizeFacebookLayout } from '../components/studio/preview/facebookLayoutCatalog.js';

/**
 * Utilitaires purs de filtrage temporel, saisons associatives et normalisation
 * des snapshots Firestore (`associations`, `events`, `documents`) pour le Studio Social.
 */

/** Indique si un événement doit être exclu du Studio Social (sondage ou annulé). */
export function isExcludedStudioEvent(event) {
  if (!event) return true;
  return event.status === 'sondage' || event.isPoll === true || event.status === 'annule';
}

/** Parse une date d'événement en heure locale sans décalage UTC sur les chaînes YYYY-MM-DD. */
export function parseStudioEventDate(event) {
  const raw = event?.dateDebut || event?.date || event?.dateFin || '';
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === 'object' && typeof raw.toDate === 'function') return raw.toDate();
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    const [y, m, d] = raw.trim().split('-').map((n) => parseInt(n, 10));
    return new Date(y, m - 1, d);
  }
  const parsed = new Date(raw);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/** Filtre et partitionne les événements valides en `upcomingEvents` (ASC) et `pastEvents` (DESC). */
export function filterAndPartitionStudioEvents(events = []) {
  const eligible = (Array.isArray(events) ? events : []).filter((ev) => !isExcludedStudioEvent(ev));
  const upcoming = [];
  const past = [];

  eligible.forEach((ev) => {
    if (isPastEvent(ev)) {
      past.push(ev);
    } else {
      upcoming.push(ev);
    }
  });

  return {
    eligibleEvents: eligible,
    upcomingEvents: sortUpcomingEvents(upcoming),
    pastEvents: sortPastEvents(past)
  };
}

/** Filtre les événements passés selon la saison choisie (ou retourne tout pour `'all'`). */
export function filterPastEventsBySeason(pastEvents = [], selectedSeason = 'all', saisonDebutMois = DEFAULT_SEASON_START_MONTH) {
  if (!selectedSeason || selectedSeason === 'all') return pastEvents;
  return pastEvents.filter((ev) => {
    const season = getSeasonFromDate(ev.dateDebut || ev.date || ev.dateFin, saisonDebutMois);
    return season === selectedSeason;
  });
}

/** Calcule les options de saisons associatives à partir des événements passés. */
export function getStudioSeasonOptions(pastEvents = [], saisonDebutMois = DEFAULT_SEASON_START_MONTH) {
  const currentSeason = getCurrentSeason(saisonDebutMois);
  const previousSeason = getPreviousSeason(currentSeason);
  const detected = pastEvents.map((ev) => getSeasonFromDate(ev.dateDebut || ev.date || ev.dateFin, saisonDebutMois));
  const seasonOptions = getSeasonOptions(currentSeason, detected);
  return { currentSeason, previousSeason, seasonOptions };
}

/** Extrait les paramètres Studio Social et RBAC depuis le document `associations/{groupId}`. */
export function extractAssociationStudioConfig(data = {}) {
  const startMonth =
    Number(data.saisonDebutMois) >= 1 && Number(data.saisonDebutMois) <= 12
      ? Number(data.saisonDebutMois)
      : DEFAULT_SEASON_START_MONTH;
  const defaults = getStudioLexiqueDefaultsForUniverse(data.universeId || data.universe || 'maracatu');

  let availableSocialTags = defaults.hashtags;
  let studioLexique = defaults.lexique;
  let studioMentions = defaults.mentions;
  let studioEquivalences = defaults.equivalences;

  if (data.studioLexiqueConfig) {
    const cfg = data.studioLexiqueConfig;
    studioMentions = Array.isArray(cfg.mentions) && cfg.mentions.length > 0 ? cfg.mentions : defaults.mentionsObjects;
    if (Array.isArray(cfg.equivalences) && cfg.equivalences.length > 0) {
      studioEquivalences = cfg.equivalences;
      const activeChips = cfg.equivalences
        .filter((eq) => eq.activeChip !== false)
        .map((eq) => eq.preferred || eq.recommande)
        .filter(Boolean);
      studioLexique = activeChips.length > 0 ? activeChips : defaults.lexique;
    }
    availableSocialTags = Array.isArray(cfg.hashtags) && cfg.hashtags.length > 0 ? cfg.hashtags : defaults.hashtags;
  } else {
    if (Array.isArray(data.studioSocialTags) && data.studioSocialTags.length > 0) availableSocialTags = data.studioSocialTags;
    if (Array.isArray(data.studioLexique) && data.studioLexique.length > 0) studioLexique = data.studioLexique;
    if (Array.isArray(data.studioMentions) && data.studioMentions.length > 0) studioMentions = data.studioMentions;
  }

  return {
    startMonth,
    permissionsMatrice: data.permissionsMatrice || null,
    tagsDisponibles: Array.isArray(data.tagsDisponibles) ? data.tagsDisponibles : [],
    availableSocialTags,
    studioLexique,
    studioMentions,
    studioEquivalences
  };
}

/** Collecte les images exploitables du Varal complétées par les affiches des événements. */
export function collectStudioVaralImages(rawDocs = [], eligibleEvents = []) {
  const fetchedDocs = [];

  rawDocs.forEach((docItem) => {
    const candidateUrl = docItem.fileUrl || docItem.url || docItem.imageUrl || docItem.photoUrl || docItem.visuelAnimeUrl || '';
    const isExplicitImage = docItem.type === 'image' || docItem.typeDoc === 'image';
    const hasImageExt = /\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i.test(candidateUrl);
    const isStorageImage =
      candidateUrl.includes('firebasestorage.googleapis.com') &&
      !candidateUrl.includes('.pdf') &&
      !candidateUrl.includes('.mp3') &&
      !candidateUrl.includes('.wav') &&
      !candidateUrl.includes('.mp4');

    if (candidateUrl && (isExplicitImage || hasImageExt || isStorageImage)) {
      fetchedDocs.push({
        id: docItem.id,
        titre: docItem.titre || docItem.nom || 'Photo Varal',
        fileUrl: candidateUrl,
        categorie: docItem.categorie || docItem.categoryId || 'Varal',
        dateAjout: docItem.dateAjout || docItem.date || ''
      });
    }
  });

  eligibleEvents.forEach((ev) => {
    if (ev.imageUrl && !fetchedDocs.some((d) => d.fileUrl === ev.imageUrl)) {
      fetchedDocs.push({
        id: `evt-img-${ev.id}`,
        titre: ev.titre || '',
        fileUrl: ev.imageUrl,
        categorie: 'Événements',
        dateAjout: ev.dateDebut || ev.date || ''
      });
    }
  });

  return fetchedDocs.sort((a, b) => new Date(b.dateAjout || 0) - new Date(a.dateAjout || 0));
}

/** Extrait et valide le gabarit Facebook sauvegardé sur un événement. */
export function extractEventFacebookLayout(event) {
  return sanitizeFacebookLayout(event?.publicationFacebookLayout);
}

/** Détecte les changements temps réel pertinents d'un événement sélectionné dans le Studio. */
export function hasSelectedStudioEventChanged(fresh, current) {
  if (!fresh || !current) return false;
  return (
    fresh.statutPublication !== current.statutPublication ||
    fresh.publicationValidationThreadId !== current.publicationValidationThreadId ||
    fresh.publicationFacebookLayout !== current.publicationFacebookLayout ||
    fresh.imageUrl !== current.imageUrl ||
    fresh.socialVideoUrl !== current.socialVideoUrl ||
    fresh.socialThumbnailUrl !== current.socialThumbnailUrl ||
    fresh.titre !== current.titre ||
    fresh.lieu !== current.lieu
  );
}
