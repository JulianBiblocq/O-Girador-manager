/**
 * Utilitaires purs (sans dépendance externe) pour le calcul infaillible du badge
 * « ✨ Nouveau » sur le Varal (Option 2A, sans limite de jours) et la neutralisation
 * des dossiers photos d'événements vides ou futurs.
 */

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const FUTURE_TOLERANCE_MS = 60_000;

/** Convertit un horodatage hétérogène (ISO, Date, number, Timestamp Firestore) en millisecondes. */
export function parseTimestampToMs(value) {
  if (!value) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof value === 'object') {
    if (typeof value.toMillis === 'function') {
      const ms = value.toMillis();
      return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof value.seconds === 'number') return value.seconds * 1000;
    if (typeof value._seconds === 'number') return value._seconds * 1000;
    return 0;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return 0;
    const ms = new Date(trimmed).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  return 0;
}

/** Retourne true si le document est un livret d'album photo d'événement. */
export function isEventPhotoAlbumDoc(docItem) {
  if (!docItem) return false;
  const cat = docItem.categoryId || docItem.categorie || '';
  return cat === 'PhotosPrestations' || docItem.type === 'dossier_externe';
}

/** Retourne true si le document pointe vers un partage public Framaspace/Nextcloud (`/s/`). */
export function isFramaspaceShareDoc(docItem) {
  if (!docItem || typeof docItem.fileUrl !== 'string') return false;
  if (!isEventPhotoAlbumDoc(docItem)) return false;
  return /\/s\/[a-zA-Z0-9_-]+/i.test(docItem.fileUrl);
}

/** Retourne la fin de la journée locale courante en millisecondes (23:59:59.999). */
function getEndOfTodayMs(nowMs) {
  const end = new Date(nowMs);
  end.setHours(23, 59, 59, 999);
  return end.getTime();
}

/** Extrait la partie jour `YYYY-MM-DD` d'une valeur date ou ISO pour comparaison robuste. */
function toDayKey(value) {
  if (typeof value !== 'string') return '';
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

/**
 * Indique si un livret d'album photo d'événement doit être masqué côté Varal :
 * - vérifié vide (`mediaCount === 0`), ou
 * - événement lié avec `publierSurVaral === false`, ou
 * - non publié manuellement et date d'événement (ou `dateAjout` future) > fin d'aujourd'hui.
 */
export function shouldHideAutoEmptyEventAlbum(docItem, eventsById = {}, nowMs = Date.now()) {
  if (!isEventPhotoAlbumDoc(docItem)) return false;
  if (docItem.mediaCount === 0) return true;

  const linkedEvent = docItem.eventId && eventsById ? eventsById[docItem.eventId] : null;
  if (linkedEvent && linkedEvent.publierSurVaral === false) return true;

  if (docItem.manuallyPublishedOnVaral !== true) {
    const endOfTodayMs = getEndOfTodayMs(nowMs);
    const eventDateRaw = docItem.eventDate || linkedEvent?.dateDebut || linkedEvent?.date || '';
    const eventDateMs = parseTimestampToMs(eventDateRaw);
    if (eventDateMs > endOfTodayMs) return true;

    const dateAjoutMs = parseTimestampToMs(docItem.dateAjout);
    if (dateAjoutMs > endOfTodayMs) return true;
  }

  return false;
}

/**
 * Calcule l'horodatage effectif de mise en ligne d'un document en millisecondes.
 * Ignore toute date future ou toute `dateAjout` confondue avec la date d'un événement.
 */
export function getEffectiveDocumentUploadMs(docItem, eventsById = {}, nowMs = Date.now()) {
  if (!docItem) return 0;
  const maxAllowedMs = nowMs + FUTURE_TOLERANCE_MS;

  const publishedMs = parseTimestampToMs(docItem.publishedAt);
  if (publishedMs > 0 && publishedMs <= maxAllowedMs) return publishedMs;

  const createdMs = parseTimestampToMs(docItem.createdAt || docItem.dateCreation);
  const dateAjoutRaw = docItem.dateAjout;
  const dateAjoutMs = parseTimestampToMs(dateAjoutRaw);

  if (isEventPhotoAlbumDoc(docItem)) {
    const linkedEvent = docItem.eventId && eventsById ? eventsById[docItem.eventId] : null;
    const rawEventDate = docItem.eventDate || linkedEvent?.dateDebut || linkedEvent?.date || '';
    const ajoutDayKey = toDayKey(dateAjoutRaw);
    const eventDayKey = toDayKey(rawEventDate);
    const isDateOnlyFormat = typeof dateAjoutRaw === 'string' && DATE_ONLY_RE.test(dateAjoutRaw.trim());
    const looksLikeEventDate = Boolean(
      isDateOnlyFormat ||
      (ajoutDayKey && eventDayKey && ajoutDayKey === eventDayKey) ||
      dateAjoutMs > maxAllowedMs
    );

    if (createdMs > 0 && createdMs <= maxAllowedMs) return createdMs;
    if (looksLikeEventDate) return 0;
    return dateAjoutMs > 0 && dateAjoutMs <= maxAllowedMs ? dateAjoutMs : 0;
  }

  if (createdMs > 0 && createdMs <= maxAllowedMs) return createdMs;
  if (dateAjoutMs > 0 && dateAjoutMs <= maxAllowedMs) return dateAjoutMs;
  return 0;
}

/**
 * Détermine l'identifiant du dernier vrai document visible mis en ligne (Option 2A : sans limite de jours).
 */
export function computeNewestDocumentId(documents = [], eventsById = {}, nowMs = Date.now(), excludedIds = null) {
  if (!Array.isArray(documents) || documents.length === 0) return null;
  let newestId = null;
  let newestMs = 0;

  for (const docItem of documents) {
    if (!docItem || !docItem.id) continue;
    if (excludedIds && excludedIds.has(docItem.id)) continue;
    if (docItem.isHidden || docItem.isArchived) continue;
    if (docItem.isVirtualEventMedia || String(docItem.id).startsWith('event-media-')) continue;
    if (docItem.isDropOnly || docItem.mediaCount === 0) continue;
    if (shouldHideAutoEmptyEventAlbum(docItem, eventsById, nowMs)) continue;

    const uploadMs = getEffectiveDocumentUploadMs(docItem, eventsById, nowMs);
    if (uploadMs > newestMs) {
      newestMs = uploadMs;
      newestId = docItem.id;
    }
  }

  return newestId;
}
