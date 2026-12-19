/**
 * Primitives calendaires pures pour la planification des envois du Pôle Diffusion CRM :
 * - Calcul des créneaux ouvrables (`tue_thu` mardi–jeudi ou `mon_fri` lundi–vendredi) ;
 * - Garantie d'un horaire futur (+30 min minimum) lorsque la date retenue est aujourd'hui ;
 * - Résolution du 1er jour ouvrable de la prochaine occurrence d'un mois cible (`'01'`..`'12'`).
 */

import { normalizeTargetMonth } from './diffusionProspectNormalizers.js';

const SHORT_WEEKDAYS_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const ALLOWED_DAYS = {
  tue_thu: new Set([2, 3, 4]),
  mon_fri: new Set([1, 2, 3, 4, 5])
};

const pad2 = (n) => String(n).padStart(2, '0');

export function toLocalDateObj(raw, fallback = new Date()) {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return new Date(raw.getTime());
  const match = String(raw || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0);
  return new Date(fallback.getTime());
}

export function formatDateIso(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatLocalDateTime(d) {
  return `${formatDateIso(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function parseSendTime(rawTime = '09:30') {
  const m = String(rawTime || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return { hours: 9, minutes: 30 };
  return {
    hours: Math.min(23, Math.max(0, Number(m[1]))),
    minutes: Math.min(59, Math.max(0, Number(m[2])))
  };
}

function advanceToAllowedDay(cursor, allowedSet) {
  while (!allowedSet.has(cursor.getDay())) cursor.setDate(cursor.getDate() + 1);
}

/** Formate une date locale (`Date` ou `YYYY-MM-DDTHH:mm`) en ISO-8601 avec fuseau explicite. */
export function formatIsoWithOffset(dateOrLocal) {
  let d = dateOrLocal;
  if (!(d instanceof Date)) {
    const m = String(dateOrLocal || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0, 0) : new Date();
  }
  const offsetMin = -d.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMin);
  return `${formatLocalDateTime(d)}:00${sign}${pad2(Math.floor(absMin / 60))}:${pad2(absMin % 60)}`;
}

/** Formate une date `YYYY-MM-DDTHH:mm` en `JJ/MM/AAAA` pour les badges CRM. */
export function formatScheduledBadgeDate(rawIso) {
  const m = String(rawIso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** Extrait l'heure `HH:mm` d'une date locale `YYYY-MM-DDTHH:mm`. */
export function formatScheduledBadgeTime(rawIso) {
  const m = String(rawIso || '').trim().match(/T(\d{2}:\d{2})/);
  return m ? m[1] : '';
}

/** Calcule `lotCount` créneaux ouvrables (`tue_thu` ou `mon_fri`) avec garde +30 min si aujourd'hui. */
export function computeBusinessDaySlots(
  startDateIso,
  sendTime = '09:30',
  lotCount = 1,
  cadenceMode = 'tue_thu',
  referenceNow = new Date()
) {
  const count = Math.max(0, Math.floor(Number(lotCount) || 0));
  if (count === 0) return [];
  const allowed = ALLOWED_DAYS[cadenceMode] || ALLOWED_DAYS.tue_thu;
  const { hours, minutes } = parseSendTime(sendTime);
  const refNow = toLocalDateObj(referenceNow);
  const todayIso = formatDateIso(refNow);
  const cursor = toLocalDateObj(startDateIso, refNow);
  const slots = [];

  for (let i = 0; i < count; i++) {
    advanceToAllowedDay(cursor, allowed);
    const slot = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), hours, minutes, 0, 0);
    if (formatDateIso(slot) === todayIso) {
      const minAllowedMs = refNow.getTime() + 30 * 60 * 1000;
      if (slot.getTime() < minAllowedMs) {
        const bumped = new Date(minAllowedMs);
        if (formatDateIso(bumped) !== todayIso) {
          cursor.setDate(cursor.getDate() + 1);
          advanceToAllowedDay(cursor, allowed);
          slot.setFullYear(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
          slot.setHours(hours, minutes, 0, 0);
        } else {
          slot.setHours(bumped.getHours(), bumped.getMinutes(), 0, 0);
        }
      }
    }
    const label = `${SHORT_WEEKDAYS_FR[slot.getDay()]} ${pad2(slot.getDate())}/${pad2(slot.getMonth() + 1)} à ${pad2(slot.getHours())}:${pad2(slot.getMinutes())}`;
    slots.push({
      index: i + 1,
      dateIso: formatDateIso(slot),
      scheduledDateIso: formatLocalDateTime(slot),
      scheduledAtIso: formatIsoWithOffset(slot),
      label
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return slots;
}

/** Retourne le 1er jour ouvrable (`YYYY-MM-DD`) de la prochaine occurrence du mois `targetMonthMM`. */
export function resolveNextOccurrenceOfMonth(targetMonthMM, referenceDate = new Date()) {
  const norm = normalizeTargetMonth(targetMonthMM);
  if (!norm) return '';
  const ref = toLocalDateObj(referenceDate);
  const targetM = Number(norm);
  const refM = ref.getMonth() + 1;
  const year = targetM < refM ? ref.getFullYear() + 1 : ref.getFullYear();
  const startDay = targetM === refM ? ref.getDate() : 1;
  const cursor = new Date(year, targetM - 1, startDay, 0, 0, 0, 0);
  while (cursor.getDay() === 0 || cursor.getDay() === 6) cursor.setDate(cursor.getDate() + 1);
  if (cursor.getMonth() + 1 !== targetM) {
    const nextYear = new Date(year + 1, targetM - 1, 1, 0, 0, 0, 0);
    while (nextYear.getDay() === 0 || nextYear.getDay() === 6) nextYear.setDate(nextYear.getDate() + 1);
    return formatDateIso(nextYear);
  }
  return formatDateIso(cursor);
}

/** Calcule le patch Firestore d'une fiche uniquement lorsque Brevo confirme `status === 'sent'`. */
export function resolveContactUpdateOnCampaignSent(contact = {}, sentDateIso = '', normalizeStatusFn) {
  const current = typeof normalizeStatusFn === 'function' ? normalizeStatusFn(contact?.statut_prospection) : (contact?.statut_prospection || 'non_contacte');
  const model = String(contact?.envoi_programme_modele || '').trim().toLowerCase();
  let nextStatus = current;
  if (current === 'non_contacte') nextStatus = 'contact_1';
  else if (current === 'contact_1' && model === 'relance_2') nextStatus = 'relance_2';
  const parsedDate = String(sentDateIso || '').trim().slice(0, 10);
  return {
    envoi_programme_statut: 'envoye',
    statut_prospection: nextStatus,
    date_dernier_contact: /^\d{4}-\d{2}-\d{2}$/.test(parsedDate) ? parsedDate : new Date().toISOString().slice(0, 10)
  };
}
