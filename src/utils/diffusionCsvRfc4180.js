/**
 * Parseur RFC-4180 bas niveau pur JS (détection `;` vs `,`, guillemets doubles échappés `""`,
 * cellules multilignes) utilisé par `diffusionCsvParser.js`.
 */

/** Détecte automatiquement le délimiteur dominant (`;` ou `,`) sur la ligne d'en-tête. */
export function detectCsvDelimiter(text) {
  let inQuotes = false;
  let semis = 0;
  let commas = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (ch === '\n' || ch === '\r')) break;
    else if (!inQuotes && ch === ';') semis++;
    else if (!inQuotes && ch === ',') commas++;
  }
  return semis >= commas ? ';' : ',';
}

/** Découpe un texte CSV conforme RFC-4180 en matrice de cellules (en ignorant les lignes vides). */
export function parseRfc4180Rows(text, delimiter) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell);
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  return rows;
}
