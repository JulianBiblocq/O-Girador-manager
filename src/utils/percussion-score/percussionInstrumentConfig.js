/**
 * Configuration canonique des portées percussives (1 ligne vs 5 lignes Timbal, auto-bascule Palmas),
 * orientation des hampes par pupitre, permutation gaucher (`isLeftHanded`) et table MIDI canal 10.
 */

export const SINGLE_LINE_POS = {
  ABOVE: { displayStep: 'F', displayOctave: 4, lineOffset: 1 },
  ON: { displayStep: 'E', displayOctave: 4, lineOffset: 0 },
  BELOW: { displayStep: 'D', displayOctave: 4, lineOffset: -1 },
};

export const ALFAIA_INSTRUMENT_IDS = new Set(['marcante', 'meiao', 'repique']);
export const CAIXA_INSTRUMENT_IDS = new Set(['caixa', 'tarol']);
export const STEM_DOWN_INSTRUMENT_IDS = new Set(['marcante', 'meiao', 'repique', 'caixa', 'tarol']);

const ALFAIA_LEFT_SWAP_MAP = {
  D: 'E',
  E: 'D',
  d: 'e',
  e: 'd',
};

const CAIXA_LEFT_SWAP_MAP = {
  D: 'E',
  E: 'D',
  d: 'e',
  e: 'd',
  R: 'r',
  r: 'R',
  F: 'f',
  f: 'F',
  A: 'a',
  a: 'A',
};

export const SILENT_PERCUSSION_MIDI_MIN = 2;
export const SILENT_PERCUSSION_MIDI_MAX = 24;

/**
 * Retourne un numéro MIDI `<midi-unpitched>` séquentiel dans la plage silencieuse `2..24`
 * (strictement sous le premier sample General MIDI / FluidSynth à `28`).
 */
export function resolveSilentPercussionUnpitched(slotIndex = 1) {
  const span = SILENT_PERCUSSION_MIDI_MAX - SILENT_PERCUSSION_MIDI_MIN + 1;
  const safeIdx = Math.max(1, Math.round(Number(slotIndex) || 1));
  return SILENT_PERCUSSION_MIDI_MIN + ((safeIdx - 1) % span);
}

export const DEFAULT_MIDI_BY_INSTRUMENT = {
  marcante: 36,
  meiao: 45,
  repique: 47,
  caixa: 38,
  tarol: 38,
  gongue: 68,
  agbe: 69,
  mineiro: 82,
  timbal: 63,
  apito: 71,
};

export const PERCUSSION_ABBREV_BY_INSTRUMENT = {
  marcante: 'Marc.',
  meiao: 'Mei.',
  repique: 'Rep.',
  caixa: 'Cx.',
  tarol: 'Tar.',
  gongue: 'Gon.',
  agbe: 'Agb.',
  mineiro: 'Min.',
  timbal: 'Timb.',
  palmas: 'Palm.',
  apito: 'Api.',
};

/**
 * Permute les symboles droite/gauche en mode gaucher :
 * `D↔E`, `d↔e` sur Alfaias ; `D↔E`, `d↔e`, `R↔r`, `F↔f`, `A↔a` sur Caixa/Tarol.
 */
export function applyLeftHandedSymbol(instrumentId, rawSymbol, isLeftHanded = false) {
  const sym = String(rawSymbol || '').trim();
  if (!isLeftHanded || !sym) return sym;
  if (ALFAIA_INSTRUMENT_IDS.has(instrumentId)) return ALFAIA_LEFT_SWAP_MAP[sym] || sym;
  if (CAIXA_INSTRUMENT_IDS.has(instrumentId)) return CAIXA_LEFT_SWAP_MAP[sym] || sym;
  return sym;
}

/**
 * Détecte si une piste Timbal ne contient exclusivement que des frappes `C` / `c` (auto-bascule Palmas 1 ligne).
 */
export function isTrackPalmasOnly(instrumentId, eventsOrSymbols = []) {
  if (instrumentId !== 'timbal') return false;
  let count = 0;
  for (const item of eventsOrSymbols) {
    const sym = typeof item === 'string' ? item.trim() : String(item?.symbol || '').trim();
    if (!sym || sym === '0' || sym === '-') continue;
    count++;
    if (sym !== 'C' && sym !== 'c') return false;
  }
  return count > 0;
}

/**
 * Retourne la géométrie de portée et l'orientation de hampe d'un pupitre percussif.
 */
export function getPercussionStaffSpec(instrumentId, { isPalmasOnly = false } = {}) {
  const isFiveLineTimbal = instrumentId === 'timbal' && !isPalmasOnly;
  const defaultStem = isFiveLineTimbal
    ? 'auto'
    : (STEM_DOWN_INSTRUMENT_IDS.has(instrumentId) ? 'down' : 'up');
  return {
    staffLines: isFiveLineTimbal ? 5 : 1,
    clefSign: 'percussion',
    clefLine: isFiveLineTimbal ? 2 : null,
    defaultStem,
    isPalmasMode: instrumentId === 'timbal' && isPalmasOnly,
    abbreviation:
      instrumentId === 'timbal' && isPalmasOnly
        ? PERCUSSION_ABBREV_BY_INSTRUMENT.palmas
        : (PERCUSSION_ABBREV_BY_INSTRUMENT[instrumentId] || 'Perc.'),
  };
}
