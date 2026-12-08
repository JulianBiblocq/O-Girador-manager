/**
 * formatOfficialTonality.js
 * Formateur bilingue FR | PT-BR des tonalités musicales officielles et constructeur
 * du modèle de présentation pour le badge Varal (`BPM • Tonalité`).
 */
import { parseScoreKeySignature } from './vocal-score/scoreTheoryHelper.js';
import { resolveOfficialToadaMeta } from './resolveOfficialToadaMeta.js';

const STEP_TO_SOLFEGE_FR = { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const STEP_TO_SOLFEGE_PT = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
const SPECIAL_MODE_RE = /\b(dorien|dorian|mixolyd|phryg|lydien|lydian|pentaton)\b/i;
const NOTE_TONALITY_RE =
  /^(Do|Dó|Re|Ré|Mi|Fa|Fá|Sol|La|Lá|Si|[A-G])([#♯b♭])?(?:\s*(?:m(?=$|[\s(/])|maj(?:eur)?|min(?:eur)?|maior|menor))?(?=$|[\s(/])/i;

/**
 * Formate une tonalité brute (`Dm`, `Ré m`, `C`, `Do Majeur`, `F#m`) dans la langue active.
 *
 * @param {string|null} rawTonality - Tonalité brute stockée sur le preset, le pack ou la Toada
 * @param {string} locale - Langue active (`'fr'` ou `'pt'`)
 * @returns {string}
 */
export function formatOfficialTonality(rawTonality = '', locale = 'fr') {
  const clean = String(rawTonality || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  if (SPECIAL_MODE_RE.test(clean)) return clean;

  const normalized = clean.replace(/♯/g, '#').replace(/♭/g, 'b');
  if (!NOTE_TONALITY_RE.test(normalized)) return clean;

  const isMinor =
    /\b(m|min|mineur|menor|aeolian)\b/i.test(normalized) ||
    /^(?:Do|Dó|Re|Ré|Mi|Fa|Fá|Sol|La|Lá|Si|[A-G])[#b]?m(?=$|[\s(/])/i.test(normalized);

  const parsed = parseScoreKeySignature(normalized);
  const isPt = locale === 'pt' || locale === 'br';
  const stepMap = isPt ? STEP_TO_SOLFEGE_PT : STEP_TO_SOLFEGE_FR;
  const rootLabel = stepMap[parsed.rootStep] || parsed.rootStep;
  const acc = parsed.rootAlter === 1 ? '#' : parsed.rootAlter === -1 ? 'b' : '';
  const modeLabel = isMinor ? (isPt ? 'menor' : 'mineur') : (isPt ? 'Maior' : 'Majeur');
  return `${rootLabel}${acc} ${modeLabel}`;
}

/**
 * Construit les libellés d'affichage du badge officiel Varal (`BPM • Tonalité`) sans I/O Firestore.
 *
 * @param {Object} params - Paramètres de résolution et langue active
 * @returns {{ isVisible: boolean, officialBpm: number|null, officialTonality: string|null, formattedTonality: string, bpmText: string, tonalityText: string, combinedText: string, isLockedBySequenciador: boolean }}
 */
export function buildSongOfficialMetaBadgeModel({
  toadaDoc = null,
  piece = null,
  presetsById = null,
  presetsList = null,
  cantadorPacks = null,
  locale = 'fr'
} = {}) {
  const resolved = resolveOfficialToadaMeta({
    toadaDoc,
    piece,
    presetsById,
    presetsList,
    cantadorPacks
  });
  const formattedTonality = formatOfficialTonality(resolved.officialTonality, locale);
  const bpmText = resolved.officialBpm ? `♩ ${resolved.officialBpm} BPM` : '';
  const tonalityText = formattedTonality;
  const combinedText =
    bpmText && tonalityText
      ? `${bpmText} • ${tonalityText}`
      : bpmText || tonalityText || '';

  return {
    isVisible: Boolean(bpmText || tonalityText),
    officialBpm: resolved.officialBpm,
    officialTonality: resolved.officialTonality,
    formattedTonality,
    bpmText,
    tonalityText,
    combinedText,
    isLockedBySequenciador: resolved.isLockedBySequenciador
  };
}
