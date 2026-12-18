import { isPastEvent } from './dateUtils.js';
import {
  isExcludedStudioEvent,
  parseStudioEventDate,
  filterAndPartitionStudioEvents,
  filterPastEventsBySeason,
  getStudioSeasonOptions
} from './studioSocialEventsUtils.js';

export {
  isExcludedStudioEvent,
  parseStudioEventDate,
  filterAndPartitionStudioEvents,
  filterPastEventsBySeason,
  getStudioSeasonOptions
};

/**
 * Utilitaires purs de rédaction pour le Studio Social :
 * - Génération du gabarit de texte différencié (`À venir` vs `Passé`)
 * - Mise à jour non destructive des hashtags
 * - Restauration complète du carrousel photo sauvegardé d'un événement
 */

/** Formate les hashtags configurés de l'association sans imposer `#OGirador` si des tags existent. */
export function formatDefaultHashtags(availableSocialTags = []) {
  const cleanTags = (Array.isArray(availableSocialTags) ? availableSocialTags : [])
    .map((item) => (typeof item === 'string' ? item : (item?.tag || item?.label || '')))
    .map((tag) => tag.trim())
    .filter(Boolean);

  if (cleanTags.length > 0) {
    return cleanTags.join(' ');
  }
  return '#OGirador';
}

/** Génère le gabarit de texte initial adapté à la temporalité (À venir vs Passé). */
export function buildEventPublicationText({ event, hashtags = '', intlLocale = 'fr-FR', t }) {
  if (!event) return '';
  const tr = typeof t === 'function' ? t : (key, vars) => (vars?.titre ? `✨ Retour sur ${vars.titre} !` : key);
  const dateObj = parseStudioEventDate(event);
  const dateOpts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  let dateStr = dateObj ? dateObj.toLocaleDateString(intlLocale, dateOpts) : '';
  const cleanHashtags = String(hashtags || '').trim();

  if (isPastEvent(event)) {
    const header = tr('studioSocial.pastRecapHeader', { titre: event.titre || '' });
    let recap = `${header}\n`;
    if (dateStr) recap += `📅 ${dateStr}\n`;
    if (event.lieu) recap += `📍 ${event.lieu}\n`;
    recap += '\n';
    if (cleanHashtags) recap += cleanHashtags;
    return recap;
  }

  const atPrefix = tr('studioVaralUi.atTimePrefix');
  if (event.horairesPassages) {
    dateStr += ` (${event.horairesPassages})`;
  } else if (event.heureDebut) {
    dateStr += ` ${atPrefix} ${String(event.heureDebut).replace(':', 'h')}`;
  } else if (dateObj && typeof event.date === 'string' && event.date.includes('T')) {
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    if (hours !== '00' || minutes !== '00') {
      dateStr += ` ${atPrefix} ${hours}h${minutes}`;
    }
  }

  let text = `${event.titre || ''}\n`;
  if (dateStr) text += `📅 ${dateStr}\n`;
  if (event.lieu) text += `📍 ${event.lieu}\n`;
  if (event.lienSocial) text += `🔗 ${tr('studioVaralUi.eventLinkPrefix')} ${event.lienSocial}\n`;
  if (cleanHashtags) text += `\n${cleanHashtags}`;
  return text;
}

/** Met à jour les hashtags en fin de légende sans jamais effacer le texte personnalisé du rédacteur. */
export function applyHashtagsNonDestructively(currentText = '', previousHashtags = '', nextHashtags = '') {
  const prevTrim = String(previousHashtags || '').trim();
  const nextTrim = String(nextHashtags || '').trim();
  if (prevTrim === nextTrim) return currentText;

  const trimmedEnd = String(currentText || '').trimEnd();
  if (!trimmedEnd) return nextTrim;

  if (prevTrim && trimmedEnd.endsWith(prevTrim)) {
    const body = trimmedEnd.slice(0, trimmedEnd.length - prevTrim.length).trimEnd();
    if (!nextTrim) return body;
    return body ? `${body}\n\n${nextTrim}` : nextTrim;
  }

  const lines = trimmedEnd.split('\n');
  const lastLine = lines[lines.length - 1]?.trim() || '';
  const isPureHashtagLine = /^(?:#[^\s#]+(?:\s+|$))+$/.test(lastLine);
  if (isPureHashtagLine) {
    const body = lines.slice(0, -1).join('\n').trimEnd();
    if (!nextTrim) return body;
    return body ? `${body}\n\n${nextTrim}` : nextTrim;
  }

  return nextTrim ? `${trimmedEnd}\n\n${nextTrim}` : trimmedEnd;
}

/** Restaure fidèlement le carrousel sauvegardé d'un événement avec repli sur le visuel ou l'affiche. */
export function restoreEventMediaList(event, getSocialVideoThumbnailFn, labels = {}) {
  if (!event) return [];
  const savedNameFn = labels.savedName || ((idx) => `Photo ${idx}`);
  const posterLabel = labels.posterName || `Affiche : ${event.titre || ''}`;

  if (Array.isArray(event.publicationMediaUrls) && event.publicationMediaUrls.length > 0) {
    const validUrls = event.publicationMediaUrls.filter(Boolean);
    if (validUrls.length > 0) {
      return validUrls.map((url, idx) => ({
        id: `saved_${event.id || 'evt'}_${idx}`,
        url,
        name: savedNameFn(idx + 1),
        source: 'saved',
        isCover: idx === 0,
        isUploading: false
      }));
    }
  }

  const thumb =
    event.socialThumbnailUrl ||
    (event.socialVideoUrl && typeof getSocialVideoThumbnailFn === 'function'
      ? getSocialVideoThumbnailFn(event.socialVideoUrl)
      : null);
  const fallbackUrl = event.publicationVisuelUrl || event.imageUrl || thumb || '';
  if (!fallbackUrl) return [];

  return [
    {
      id: `evt_${event.id || Date.now()}`,
      url: fallbackUrl,
      name: posterLabel,
      source: 'event',
      isCover: true,
      isUploading: false
    }
  ];
}
