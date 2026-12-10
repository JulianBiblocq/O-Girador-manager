/**
 * Catalogue canonique des 13 instruments Sequenciador, migration `version < 3`
 * des `instrumentIdx`, conversion legacy `circles[]` et normalisation `volumes`/`decays`.
 */

export const DEFAULT_VOLUME = 70;
export const DEFAULT_PERCUSSION_DECAY = 100;
export const DEFAULT_VOICE_DECAY = 10;

export const CANONICAL_INSTRUMENTS = [
  { idx: 0, id: 'marcante', name: 'Marcante', family: 'percussion', role: 'alfaia' },
  { idx: 1, id: 'meiao', name: 'Meião', family: 'percussion', role: 'alfaia' },
  { idx: 2, id: 'repique', name: 'Repique', family: 'percussion', role: 'alfaia' },
  { idx: 3, id: 'caixa', name: 'Caixa', family: 'percussion', role: 'caixa' },
  { idx: 4, id: 'tarol', name: 'Tarol', family: 'percussion', role: 'caixa' },
  { idx: 5, id: 'gongue', name: 'Gonguê', family: 'percussion', role: 'gongue' },
  { idx: 6, id: 'agbe', name: 'Agbê', family: 'percussion', role: 'semente' },
  { idx: 7, id: 'mineiro', name: 'Mineiro', family: 'percussion', role: 'semente' },
  { idx: 8, id: 'timbal', name: 'Timbal', family: 'percussion', role: 'timbal' },
  { idx: 9, id: 'apito', name: 'Apito', family: 'apito', role: 'apito' },
  { idx: 10, id: 'puxador', name: 'Puxador', family: 'voice', role: 'voice' },
  { idx: 11, id: 'coro', name: 'Coro', family: 'voice', role: 'voice' },
  { idx: 12, id: 'toada', name: 'Toada', family: 'voice', role: 'voice' }
];

const INSTRUMENT_BY_ID = new Map(CANONICAL_INSTRUMENTS.map((inst) => [inst.id, inst]));

const NAME_MATCHERS = [
  [/marcante/, 'marcante'],
  [/mei[aã]o/, 'meiao'],
  [/repique/, 'repique'],
  [/tarol/, 'tarol'],
  [/caixa/, 'caixa'],
  [/gongu[eê]|campana/, 'gongue'],
  [/agb[eê]|xequer[eê]|shekere|\bab[eê]\b/, 'agbe'],
  [/mineiro|ganz[aá]/, 'mineiro'],
  [/timbal|timbau/, 'timbal'],
  [/apito/, 'apito'],
  [/puxador/, 'puxador'],
  [/coro|choeur|chœur/, 'coro'],
  [/toada|chant|voix|vocal/, 'toada'],
  [/alfaia/, 'marcante']
];

const clampPercent = (num) => Math.round(Math.max(0, Math.min(100, num)));

/**
 * Résout l'instrument canonique d'une piste (id explicite, index migré v1/v2 -> v3, ou libellé).
 */
export function resolveCanonicalInstrument(track = {}, { isLegacyVersion = false } = {}) {
  const explicitId = String(track.instrumentId || '').trim().toLowerCase();
  if (explicitId && INSTRUMENT_BY_ID.has(explicitId)) {
    return INSTRUMENT_BY_ID.get(explicitId);
  }

  if (track.instrumentIdx !== undefined && track.instrumentIdx !== null && track.instrumentIdx !== '') {
    const rawIdx = Number(track.instrumentIdx);
    if (Number.isFinite(rawIdx) && rawIdx >= 0) {
      // Avant la v3, Tarol (index 4) n'était pas inséré : les index >= 4 se décalent de +1
      const migratedIdx = isLegacyVersion && rawIdx >= 4 ? rawIdx + 1 : rawIdx;
      const clampedIdx = Math.min(CANONICAL_INSTRUMENTS.length - 1, Math.trunc(migratedIdx));
      return CANONICAL_INSTRUMENTS[clampedIdx];
    }
  }

  const label = String(track.instrument || track.name || track.customName || '').toLowerCase();
  for (const [regex, id] of NAME_MATCHERS) {
    if (regex.test(label)) return INSTRUMENT_BY_ID.get(id);
  }

  return CANONICAL_INSTRUMENTS[0];
}

function detectLegacyUnitScale(rawValues, forceUnitScale = false) {
  if (!Array.isArray(rawValues) || rawValues.length === 0) return forceUnitScale;
  let hasPositive = false;
  let allWithinUnit = true;

  for (const entry of rawValues) {
    const items = Array.isArray(entry) ? entry : [entry];
    for (const val of items) {
      if (val === null || val === undefined || val === '') continue;
      const num = Number(val);
      if (!Number.isFinite(num)) continue;
      if (num > 0) hasPositive = true;
      if (num < 0 || num > 1) {
        allWithinUnit = false;
        break;
      }
    }
    if (!allWithinUnit) break;
  }

  return (hasPositive && allWithinUnit) || (forceUnitScale && allWithinUnit);
}

/**
 * Normalise un tableau `volumes` ou `decays` vers `0..100` en préservant les tuples `[v0, v1]`.
 */
export function normalizeScaleArray(rawValues, defaultValue, forceUnitScale = false) {
  if (!Array.isArray(rawValues)) return [];
  const useUnitScale = detectLegacyUnitScale(rawValues, forceUnitScale);
  const scaleOne = (val) => {
    if (val === null || val === undefined || val === '') return defaultValue;
    const num = Number(val);
    if (!Number.isFinite(num)) return defaultValue;
    return clampPercent(useUnitScale ? num * 100 : num);
  };

  return rawValues.map((entry) =>
    Array.isArray(entry) ? [scaleOne(entry[0]), scaleOne(entry[1] ?? entry[0])] : scaleOne(entry)
  );
}

/**
 * Convertit un cercle legacy (`circles[]`) ou un motif isolé en structure de piste à 1 motif.
 */
export function convertCircleToTrack(circle, index, totalMeasures) {
  const assignments = circle?.measureAssignments ? { ...circle.measureAssignments } : {};
  if (Object.keys(assignments).length === 0) {
    const count = Math.max(1, Number(totalMeasures) || 1);
    for (let m = 0; m < count; m++) assignments[m] = true;
  }
  const rawSteps = Array.isArray(circle?.activeSteps)
    ? circle.activeSteps
    : (Array.isArray(circle?.steps) ? circle.steps : []);

  return {
    ...circle,
    id: circle?.id ?? `circle_${index}`,
    patterns: [
      {
        id: `circle_pat_${index}`,
        name: circle?.name || `Motif ${index + 1}`,
        steps: typeof circle?.steps === 'number' ? circle.steps : rawSteps.length,
        activeSteps: rawSteps,
        volumes: circle?.volumes ?? circle?.stepVolumes,
        decays: circle?.decays ?? circle?.stepDecays,
        beatResolutions: circle?.beatResolutions || null,
        measureAssignments: assignments,
        variations: Array.isArray(circle?.variations) ? circle.variations : []
      }
    ]
  };
}
