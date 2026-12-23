/**
 * Utilitaires de dates et d'horodatages dédiés à la messagerie (« Le Zap »,
 * discussions de groupe et messages privés 1-à-1).
 *
 * Réutilise `getTimestampMs` pour supporter uniformément les chaînes ISO UTC
 * (`toISOString()`), les chaînes ISO locales du mode démo, les nombres (ms),
 * les objets `Date` et les `Timestamp` Firestore (`.toDate()`, `.toMillis()`, `{ seconds }`).
 */

import { getTimestampMs } from './readReceiptUtils.js';

/** Convertit de façon défensive un horodatage hétérogène en `Date` valide (ou `null`). */
function toValidChatDate(timestamp) {
  if (timestamp === null || timestamp === undefined || timestamp === '') {
    return null;
  }

  let ms = 0;
  if (
    typeof timestamp === 'object' &&
    typeof timestamp.toMillis !== 'function' &&
    typeof timestamp.toDate !== 'function' &&
    ('seconds' in timestamp || '_seconds' in timestamp)
  ) {
    const rawSeconds = timestamp.seconds ?? timestamp._seconds;
    const parsedSeconds = Number(rawSeconds);
    ms = Number.isFinite(parsedSeconds) ? parsedSeconds * 1000 : 0;
  } else {
    ms = getTimestampMs(timestamp);
  }

  if (!Number.isFinite(ms) || ms <= 0) {
    return null;
  }

  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Résout le code locale BCP-47 normalisé (`pt-BR` ou `fr-FR`). */
function resolveBcp47(locale) {
  return String(locale || 'fr').toLowerCase().startsWith('pt') ? 'pt-BR' : 'fr-FR';
}

/** Résout le libellé traduit d'un jour relatif (`Aujourd'hui`/`Hier` ou `Hoje`/`Ontem`). */
function resolveDayLabel(key, locale, t) {
  if (typeof t === 'function') {
    const translated = t(key);
    if (translated && translated !== key) {
      return translated;
    }
  }
  const isPt = resolveBcp47(locale) === 'pt-BR';
  if (key === 'chat.dayToday') {
    return isPt ? 'Hoje' : "Aujourd'hui";
  }
  return isPt ? 'Ontem' : 'Hier';
}

/** Construit la clé de jour civil locale `'YYYY-MM-DD'` à partir d'un objet `Date` valide. */
function formatLocalDayKeyFromDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Retourne la clé de jour civil locale (`'YYYY-MM-DD'`) dans le fuseau de l'utilisateur,
 * ou `null` si l'horodatage est absent ou invalide.
 */
export function getChatLocalDayKey(timestamp) {
  const date = toValidChatDate(timestamp);
  if (!date) return null;
  return formatLocalDayKeyFromDate(date);
}

/**
 * Retourne uniquement l'heure locale `HH:mm` (`fr-FR` ou `pt-BR`) pour les bulles de message.
 */
export function formatChatBubbleTime(timestamp, locale = 'fr') {
  const date = toValidChatDate(timestamp);
  if (!date) return '';
  return date.toLocaleTimeString(resolveBcp47(locale), {
    hour: '2-digit',
    minute: '2-digit'
  });
}

/** Retourne vrai si la date correspond à la veille civile locale de `refNow`. */
function isYesterdayDate(date, refNow) {
  const yesterday = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate() - 1);
  return formatLocalDayKeyFromDate(date) === formatLocalDayKeyFromDate(yesterday);
}

/**
 * Formate le libellé du bandeau séparateur de jour dans le fil de discussion.
 */
export function formatChatDaySeparator(timestamp, locale = 'fr', t, nowDate = new Date()) {
  const date = toValidChatDate(timestamp);
  if (!date) return '';

  const refNow = toValidChatDate(nowDate) || new Date();
  if (formatLocalDayKeyFromDate(date) === formatLocalDayKeyFromDate(refNow)) {
    return resolveDayLabel('chat.dayToday', locale, t);
  }
  if (isYesterdayDate(date, refNow)) {
    return resolveDayLabel('chat.dayYesterday', locale, t);
  }

  const options = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== refNow.getFullYear() ? { year: 'numeric' } : {})
  };
  return date.toLocaleDateString(resolveBcp47(locale), options);
}

/**
 * Formate de façon compacte la date d'aperçu d'une conversation (`HH:mm` si aujourd'hui,
 * `Hier 14:32` / `Ontem 14:32` si hier, sinon jour + mois court + heure).
 */
export function formatConversationPreviewDate(timestamp, locale = 'fr', t, nowDate = new Date()) {
  const date = toValidChatDate(timestamp);
  if (!date) return '';

  const refNow = toValidChatDate(nowDate) || new Date();
  const timeStr = formatChatBubbleTime(date, locale);
  if (formatLocalDayKeyFromDate(date) === formatLocalDayKeyFromDate(refNow)) {
    return timeStr;
  }
  if (isYesterdayDate(date, refNow)) {
    return `${resolveDayLabel('chat.dayYesterday', locale, t)} ${timeStr}`;
  }
  const dateStr = date.toLocaleDateString(resolveBcp47(locale), {
    day: 'numeric',
    month: 'short'
  });
  return `${dateStr} ${timeStr}`;
}
