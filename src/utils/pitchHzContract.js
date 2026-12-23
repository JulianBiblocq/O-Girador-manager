/**
 * Contrat acoustique transversal O Girador — Diapason de référence (La4 en Hz).
 * Strictement distinct de `referencePitch: string` ('C4', 'A3') utilisé par Cantador.
 */

export const DEFAULT_REFERENCE_PITCH_HZ = 440;
export const MIN_REFERENCE_PITCH_HZ = 415;
export const MAX_REFERENCE_PITCH_HZ = 466;

/**
 * Normalise une fréquence de diapason La4 sur l'intervalle [415, 466] Hz (repli strict : 440 Hz).
 * @param {unknown} val
 * @returns {number}
 */
export function sanitizePitchHz(val) {
  if (val === undefined || val === null || val === '') return DEFAULT_REFERENCE_PITCH_HZ;
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num < MIN_REFERENCE_PITCH_HZ || num > MAX_REFERENCE_PITCH_HZ) {
    return DEFAULT_REFERENCE_PITCH_HZ;
  }
  return Math.round(num * 100) / 100;
}

/**
 * Formate une fréquence de diapason en décimal FR/PT-BR (virgule, 1 à 2 décimales : `444,0`, `442,5`, `442,25`).
 * @param {unknown} hz
 * @returns {string}
 */
export function formatPitchHzDecimal(hz) {
  const sanitized = sanitizePitchHz(hz);
  const twoDec = sanitized.toFixed(2);
  const trimmed = twoDec.endsWith('0') ? twoDec.slice(0, -1) : twoDec;
  return trimmed.replace('.', ',');
}

/**
 * Construit le libellé de diapason de partition (`La = 442,5 Hz` / `Lá = 442,5 Hz`).
 * Retourne une chaîne vide lorsque la référence est équivalente à `440 Hz` (±0,05 Hz).
 * @param {unknown} hz
 * @param {string} [locale='fr']
 * @returns {string}
 */
export function formatDiapasonLabel(hz, locale = 'fr') {
  const sanitized = sanitizePitchHz(hz);
  if (Math.abs(sanitized - DEFAULT_REFERENCE_PITCH_HZ) < 0.05) return '';
  const prefix = locale === 'pt' || locale === 'br' ? 'Lá' : 'La';
  return `${prefix} = ${formatPitchHzDecimal(sanitized)} Hz`;
}

/**
 * Construit le libellé complet pour badge temps réel (toujours affiché, y compris à `440,0 Hz`).
 * @param {unknown} hz
 * @param {string} [locale='fr']
 * @returns {string}
 */
export function formatDiapasonBadgeLabel(hz, locale = 'fr') {
  const prefix = locale === 'pt' || locale === 'br' ? 'Lá' : 'La';
  return `${prefix} = ${formatPitchHzDecimal(hz)} Hz`;
}
