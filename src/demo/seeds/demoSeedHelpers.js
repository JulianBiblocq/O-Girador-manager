/**
 * Utilitaires partagés des seeds du Mode Démo (« Maracatu Na Chuva »).
 * Fournit les horodatages relatifs (événements à venir, anniversaires du mois courant)
 * et des illustrations SVG Cordel autonomes en data-URI sans lien externe.
 */

export const DEMO_GROUP_ID = 'maracatu-na-chuva';

/** Crée un horodatage simulé compatible Firestore (`.seconds` + `.toDate()`). */
export const createDemoTimestamp = (isoDateString) => {
  const dateObj = new Date(isoDateString);
  const seconds = Math.floor(dateObj.getTime() / 1000);
  return {
    seconds,
    nanoseconds: 0,
    toDate: () => new Date(dateObj.getTime()),
    toISOString: () => dateObj.toISOString(),
    valueOf: () => dateObj.getTime()
  };
};

/** Retourne une date ISO `YYYY-MM-DDTHH:mm:ss` décalée de `daysOffset` jours depuis aujourd'hui. */
export const getRelativeIsoDateTime = (daysOffset = 0, timeStr = '19:30:00') => {
  const target = new Date(Date.now() + daysOffset * 86400000);
  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${timeStr}`;
};

/** Retourne une date ISO `YYYY-MM-DD` décalée de `daysOffset` jours depuis aujourd'hui. */
export const getRelativeDateOnly = (daysOffset = 0) =>
  getRelativeIsoDateTime(daysOffset, '12:00:00').slice(0, 10);

/**
 * Calcule le décalage en jours du prochain jour de la semaine souhaité (`0=Dim`..`6=Sam`)
 * situé au moins à `minDaysAhead` jours dans le futur.
 */
export const getNextWeekdayOffset = (targetWeekday = 6, minDaysAhead = 14) => {
  const base = new Date(Date.now() + minDaysAhead * 86400000);
  const delta = (targetWeekday - base.getDay() + 7) % 7;
  return minDaysAhead + delta;
};

/** Retourne une date de naissance `YYYY-MM-DD` tombant durant le mois courant. */
export const getCurrentMonthBirthday = (birthYear = 1990, dayOfMonth = 15) => {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const safeDay = String(Math.min(28, Math.max(1, dayOfMonth))).padStart(2, '0');
  return `${birthYear}-${mm}-${safeDay}`;
};

/** Échappe les entités XML (`&`, `<`, `>`) pour produire un SVG valide en data-URI. */
function escapeXmlText(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Encode un SVG Cordel minimaliste en data-URI autonome (zéro dépendance externe). */
function buildCordelSvgDataUri(title, subtitle, accentHex) {
  const safeTitle = escapeXmlText(title);
  const safeSubtitle = escapeXmlText(subtitle);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">',
    '<rect width="800" height="450" fill="#f4ecd8"/>',
    `<rect x="18" y="18" width="764" height="414" fill="none" stroke="${accentHex}" stroke-width="6" stroke-dasharray="14 8"/>`,
    '<rect x="34" y="34" width="732" height="382" fill="none" stroke="#181716" stroke-width="3"/>',
    `<circle cx="400" cy="175" r="76" fill="${accentHex}" opacity="0.16" stroke="#181716" stroke-width="4"/>`,
    `<path d="M352 175 L400 120 L448 175 L400 230 Z" fill="${accentHex}" stroke="#181716" stroke-width="4"/>`,
    '<circle cx="400" cy="175" r="18" fill="#f4ecd8" stroke="#181716" stroke-width="4"/>',
    `<text x="400" y="305" text-anchor="middle" font-family="Georgia,serif" font-size="34" font-weight="bold" fill="#181716">${safeTitle}</text>`,
    `<text x="400" y="348" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="bold" fill="${accentHex}">${safeSubtitle}</text>`,
    '</svg>'
  ].join('');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const DEMO_SVG_BANNER = buildCordelSvgDataUri(
  'MARACATU NA CHUVA',
  "Locoal-Mendon — Ria d'Etel",
  '#c05621'
);

export const DEMO_SVG_STAGE = buildCordelSvgDataUri(
  'FETE MARITIME DE LA RIA',
  'Cortejo & Batuque de Baque Virado',
  '#2d6a4f'
);

export const DEMO_SVG_COSTUME = buildCordelSvgDataUri(
  'ATELIER LUTHERIE & COSTUMES',
  'Alfaias, Cordages & Tenues de Scene',
  '#8b2a1a'
);
