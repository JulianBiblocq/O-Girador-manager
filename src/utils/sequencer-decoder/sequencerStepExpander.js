/**
 * Expansion des pas d'une mesure en événements rythmiques datés (en divisions 144/noire),
 * en préservant intégralement les pas scindés `[s0, s1]` et leurs couples volumes/decays.
 */
import { DEFAULT_VOLUME } from './sequencerInstrumentCatalog.js';
import { resolveBarSliceConfig } from './sequencerBarGeometry.js';

function normalizeHitSymbol(raw) {
  if (raw === 0 || raw === '0' || raw === '' || raw === '-' || raw === false || raw == null) {
    return null;
  }
  return raw === true ? 'X' : String(raw).trim() || null;
}

function resolvePair(raw, fallback) {
  if (Array.isArray(raw)) {
    const first = raw[0] ?? fallback;
    return [first, raw[1] ?? first];
  }
  const single = raw ?? fallback;
  return [single, single];
}

/**
 * Déplie une mesure résolue d'une piste en événements datés, divisant exactement les pas scindés
 * `[s0, s1]` en 2 sous-événements égaux sans jamais jeter `val[1]`.
 */
export function expandMeasureBarEvents(barExecution, geometry, defaultDecay = 100) {
  if (!barExecution?.pattern || !Array.isArray(barExecution.activeSteps)) {
    return {
      events: [],
      barSpan: 1,
      stepOffset: 0,
      beatResolutions: Array(geometry.beatsCount).fill(geometry.defaultSubdivisions)
    };
  }

  const { barSpan, stepOffset, barBeatResolutions } = resolveBarSliceConfig(barExecution, geometry);
  const events = [];
  let cursorStep = stepOffset;

  for (let b = 0; b < geometry.beatsCount; b++) {
    const subdivs = barBeatResolutions[b];
    const beatStartDiv = b * geometry.divisionsPerBeat;

    for (let s = 0; s < subdivs; s++) {
      const rawStep = barExecution.activeSteps[cursorStep];
      const rawVol = barExecution.volumes?.[cursorStep];
      const rawDec = barExecution.decays?.[cursorStep];
      const startDiv = beatStartDiv + Math.round((s * geometry.divisionsPerBeat) / subdivs);
      const endDiv = beatStartDiv + Math.round(((s + 1) * geometry.divisionsPerBeat) / subdivs);
      const durationDiv = endDiv - startDiv;

      if (Array.isArray(rawStep)) {
        const halfA = Math.floor(durationDiv / 2);
        const halfB = durationDiv - halfA;
        const vols = resolvePair(rawVol, DEFAULT_VOLUME);
        const decs = resolvePair(rawDec, defaultDecay);

        for (let subIdx = 0; subIdx < 2; subIdx++) {
          const symbol = normalizeHitSymbol(rawStep[subIdx]);
          if (!symbol) continue;
          events.push({
            symbol,
            startDiv: subIdx === 0 ? startDiv : startDiv + halfA,
            durationDiv: subIdx === 0 ? halfA : halfB,
            beatIndex: b,
            subdivisionIndex: s,
            subdivisionsInBeat: subdivs,
            isSplit: true,
            splitIndex: subIdx,
            volume: vols[subIdx],
            decay: decs[subIdx],
            stepIndex: cursorStep
          });
        }
      } else {
        const symbol = normalizeHitSymbol(rawStep);
        if (symbol) {
          const [volume] = resolvePair(rawVol, DEFAULT_VOLUME);
          const [decay] = resolvePair(rawDec, defaultDecay);
          events.push({
            symbol,
            startDiv,
            durationDiv,
            beatIndex: b,
            subdivisionIndex: s,
            subdivisionsInBeat: subdivs,
            isSplit: false,
            splitIndex: null,
            volume,
            decay,
            stepIndex: cursorStep
          });
        }
      }
      cursorStep += 1;
    }
  }

  return { events, barSpan, stepOffset, beatResolutions: barBeatResolutions };
}
