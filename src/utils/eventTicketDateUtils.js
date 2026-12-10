const SHORT_MONTHS_FR = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOÛ', 'SEP', 'OCT', 'NOV', 'DÉC'];
const SHORT_MONTHS_PT = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

const EMPTY_STUB = {
  dayLabel: '—',
  monthLabel: '',
  subLabel: '',
  isMultiDay: false,
  isCrossMonth: false
};

const ISO_LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const TIME_PREFIX_RE = /^\s*(\d{2}):(\d{2})/;

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * Analyse défensivement une date brute (chaîne ISO, Date ou Timestamp Firestore)
 * en évitant le piège UTC de `new Date('YYYY-MM-DD')`.
 */
function parseLocalEventDate(rawValue) {
  if (!rawValue) return null;

  if (typeof rawValue === 'string') {
    const match = rawValue.trim().match(ISO_LOCAL_RE);
    if (match) {
      const year = Number(match[1]);
      const monthIndex = Number(match[2]) - 1;
      const day = Number(match[3]);
      const hasExplicitTime = match[4] !== undefined;
      const hour = hasExplicitTime ? Number(match[4]) : null;
      const minute = hasExplicitTime ? Number(match[5]) : null;
      const second = match[6] ? Number(match[6]) : 0;
      const dateObj = new Date(year, monthIndex, day, hour || 0, minute || 0, second);
      if (dateObj.getFullYear() !== year || dateObj.getMonth() !== monthIndex || dateObj.getDate() !== day) {
        return null;
      }
      return { year, monthIndex, day, hour, minute, hasExplicitTime, dateObj };
    }
  }

  const candidate = typeof rawValue?.toDate === 'function' ? rawValue.toDate() : new Date(rawValue);
  if (!(candidate instanceof Date) || isNaN(candidate.getTime())) return null;

  const hasExplicitTime =
    rawValue instanceof Date ||
    typeof rawValue?.toDate === 'function' ||
    (typeof rawValue === 'string' && rawValue.includes('T'));

  return {
    year: candidate.getFullYear(),
    monthIndex: candidate.getMonth(),
    day: candidate.getDate(),
    hour: hasExplicitTime ? candidate.getHours() : null,
    minute: hasExplicitTime ? candidate.getMinutes() : null,
    hasExplicitTime,
    dateObj: candidate
  };
}

/** Extrait l'heure de début explicite au format `HH:mm` selon l'ordre de priorité métier. */
function resolveStartTime(event, startParsed) {
  const fromDate = event?.date ? parseLocalEventDate(event.date) : null;
  if (fromDate?.hasExplicitTime) {
    return { hour: fromDate.hour, minute: fromDate.minute, label: `${pad2(fromDate.hour)}:${pad2(fromDate.minute)}` };
  }
  const heureMatch = typeof event?.heureDebut === 'string' ? event.heureDebut.match(TIME_PREFIX_RE) : null;
  if (heureMatch) {
    const hour = Number(heureMatch[1]);
    const minute = Number(heureMatch[2]);
    return { hour, minute, label: `${pad2(hour)}:${pad2(minute)}` };
  }
  const fromDebut = event?.dateDebut ? parseLocalEventDate(event.dateDebut) : null;
  if (fromDebut?.hasExplicitTime) {
    return { hour: fromDebut.hour, minute: fromDebut.minute, label: `${pad2(fromDebut.hour)}:${pad2(fromDebut.minute)}` };
  }
  if (startParsed?.hasExplicitTime) {
    return { hour: startParsed.hour, minute: startParsed.minute, label: `${pad2(startParsed.hour)}:${pad2(startParsed.minute)}` };
  }
  return { hour: null, minute: null, label: '' };
}

/** Calcule les 3 lignes du talon gauche d'un billet d'événement (mono-jour, nocturne ou multi-jours). */
export function resolveEventTicketDateStub(event, { locale = 'fr-FR', formatDuration } = {}) {
  const startParsed = parseLocalEventDate(event?.date) || parseLocalEventDate(event?.dateDebut);
  if (!startParsed) return EMPTY_STUB;

  const isPt = String(locale || '').toLowerCase().startsWith('pt');
  const dateLocale = isPt ? 'pt-BR' : 'fr-FR';
  const startTime = resolveStartTime(event, startParsed);
  const endParsed = event?.dateFin ? parseLocalEventDate(event.dateFin) : null;

  let isMultiDay = false;
  let daySpan = 1;

  if (endParsed) {
    const startUtc = Date.UTC(startParsed.year, startParsed.monthIndex, startParsed.day);
    const endUtc = Date.UTC(endParsed.year, endParsed.monthIndex, endParsed.day);
    daySpan = Math.round((endUtc - startUtc) / 86400000) + 1;
    if (daySpan >= 2) {
      const durationMs =
        startTime.hour === null
          ? 0
          : Date.UTC(endParsed.year, endParsed.monthIndex, endParsed.day, endParsed.hour, endParsed.minute) -
            Date.UTC(startParsed.year, startParsed.monthIndex, startParsed.day, startTime.hour, startTime.minute);
      const isNocturnal =
        daySpan === 2 && endParsed.hasExplicitTime && endParsed.hour < 6 && (startTime.hour === null || durationMs < 12 * 3600000);
      isMultiDay = !isNocturnal;
    }
  }

  const singleMonth = startParsed.dateObj.toLocaleDateString(dateLocale, { month: 'short' }).toUpperCase().replace('.', '');
  if (!isMultiDay) {
    return {
      dayLabel: String(startParsed.day),
      monthLabel: singleMonth,
      subLabel: startTime.label,
      isMultiDay: false,
      isCrossMonth: false
    };
  }

  const isCrossMonth = startParsed.year !== endParsed.year || startParsed.monthIndex !== endParsed.monthIndex;
  const shortMonths = isPt ? SHORT_MONTHS_PT : SHORT_MONTHS_FR;
  const monthLabel = isCrossMonth ? `${shortMonths[startParsed.monthIndex]}–${shortMonths[endParsed.monthIndex]}` : singleMonth;
  const subLabel = typeof formatDuration === 'function' ? formatDuration(daySpan) : `${daySpan} ${isPt ? 'dias' : 'jours'}`;

  return {
    dayLabel: `${startParsed.day}–${endParsed.day}`,
    monthLabel,
    subLabel,
    isMultiDay: true,
    isCrossMonth
  };
}
