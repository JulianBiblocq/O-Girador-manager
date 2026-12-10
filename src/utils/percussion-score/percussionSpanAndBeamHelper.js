/**
 * Utilitaires purs de découpage rythmique en base `DIVISIONS = 144`, quantification des
 * temps en tuplages (`beatResolutions`) et calcul des ligatures (`beams`) percussives.
 */

const STANDARD_FIGURES_144 = [
  { div: 216, type: 'quarter', dotted: true, ok: (o, b) => b === 216 && o === 0 },
  { div: 144, type: 'quarter', dotted: false, ok: (o, b, r) => (b === 216 ? (r ? o === 0 : o % 72 === 0) : o === 0) },
  { div: 108, type: 'eighth', dotted: true, ok: (o, b, r) => (b === 216 ? o % 36 === 0 && (!r || o % 72 === 0) : o === 0 || (!r && o === 36)) },
  { div: 72, type: 'eighth', dotted: false, ok: (o, _b, r) => o % 36 === 0 && (!r || o % 72 === 0) },
  { div: 54, type: '16th', dotted: true, ok: (o, _b, r) => !r && o % 18 === 0 && (o % 72) + 54 <= 72 },
  { div: 36, type: '16th', dotted: false, ok: (o, _b, r) => o % 18 === 0 && (!r || o % 36 === 0) },
  { div: 18, type: '32nd', dotted: false, ok: (o) => o % 9 === 0 },
  { div: 9, type: '64th', dotted: false, ok: () => true },
];

/**
 * Retourne la plus grande figure simple ou pointée valide à `offsetInBeat` dans `maxLen`.
 */
export function pickSingleStandardFigure(offsetInBeat, maxLen, beatDiv, isRest) {
  for (const cand of STANDARD_FIGURES_144) {
    if (cand.div <= maxLen && offsetInBeat + cand.div <= beatDiv && cand.ok(offsetInBeat, beatDiv, isRest)) {
      return cand;
    }
  }
  return { div: maxLen, type: maxLen >= 72 ? 'eighth' : maxLen >= 36 ? '16th' : '32nd', dotted: false };
}

/**
 * Découpe un intervalle `[startOffset, startOffset + len)` à l'intérieur d'un temps en figures exactes.
 */
export function splitStandardBeatSpan(startOffset, len, beatDiv, isRest) {
  const parts = [];
  let cur = startOffset;
  let rem = len;
  while (rem > 0) {
    const match = pickSingleStandardFigure(cur, rem, beatDiv, isRest);
    const take = Math.min(rem, match.div);
    parts.push({ offset: cur, durationDiv: take, figureType: match.type, dotted: match.dotted });
    cur += take;
    rem -= take;
  }
  return parts;
}

/**
 * Retourne la figure de silence de mesure complète pour une capacité en base `144`.
 */
export function resolvePercussionFullMeasureRest(measureDivisions) {
  if (measureDivisions === 864) return { figureType: 'whole', dotted: true };
  if (measureDivisions === 432) return { figureType: 'half', dotted: true };
  if (measureDivisions === 288) return { figureType: 'half', dotted: false };
  return { figureType: 'whole', dotted: false };
}

function resolveTupletMeta(subdivs, beatDiv) {
  if (beatDiv === 144) {
    if (subdivs === 3) return { actual: 3, normal: 2, normalType: 'eighth' };
    if (subdivs === 6) return { actual: 6, normal: 4, normalType: '16th' };
    return { actual: subdivs, normal: 4, normalType: '16th' };
  }
  if (subdivs === 2) return { actual: 2, normal: 3, normalType: 'eighth' };
  if (subdivs === 4) return { actual: 4, normal: 6, normalType: '16th' };
  return { actual: subdivs, normal: 3, normalType: 'eighth' };
}

function resolveTupletFigureType(dur, beatDiv, tupletMeta) {
  const scaled = Math.round((dur * tupletMeta.actual) / tupletMeta.normal);
  if (scaled >= 216) return { figureType: 'quarter', dotted: true };
  if (scaled >= 144) return { figureType: 'quarter', dotted: false };
  if (scaled >= 108) return { figureType: 'eighth', dotted: true };
  if (scaled >= 72) return { figureType: 'eighth', dotted: false };
  if (scaled >= 54) return { figureType: '16th', dotted: true };
  if (scaled >= 36) return { figureType: '16th', dotted: false };
  if (scaled >= 18) return { figureType: '32nd', dotted: false };
  return { figureType: beatDiv === 216 ? '32nd' : '64th', dotted: false };
}

/**
 * Quantifie un temps portant une résolution de tuplage (`beatResolutions` != binaire/composé standard)
 * tout en garantissant `sum(durationDiv) === beatDiv`.
 */
export function quantizeTupletBeatEvents({
  beatEvents,
  beatStartDiv,
  beatDiv,
  subdivs,
  beatIndex,
  resolveEventNote,
  makeRestNote,
}) {
  const tupletMeta = resolveTupletMeta(subdivs, beatDiv);
  const sorted = [...beatEvents].sort((a, b) => a.startDiv - b.startDiv);
  const beatEndDiv = beatStartDiv + beatDiv;
  const out = [];
  let cursor = beatStartDiv;

  for (let i = 0; i < sorted.length; i++) {
    const evt = sorted[i];
    if (evt.startDiv > cursor) {
      const gap = evt.startDiv - cursor;
      const fig = resolveTupletFigureType(gap, beatDiv, tupletMeta);
      out.push(makeRestNote(cursor, gap, fig.figureType, fig.dotted, beatIndex, { ...tupletMeta }));
      cursor = evt.startDiv;
    }
    const nextStart = i + 1 < sorted.length ? sorted[i + 1].startDiv : beatEndDiv;
    const span = Math.max(1, Math.min(nextStart, beatEndDiv) - cursor);
    const fig = resolveTupletFigureType(span, beatDiv, tupletMeta);
    out.push(resolveEventNote(evt, cursor, span, fig.figureType, fig.dotted, beatIndex, { ...tupletMeta }));
    cursor += span;
  }

  if (cursor < beatEndDiv) {
    const rem = beatEndDiv - cursor;
    const fig = resolveTupletFigureType(rem, beatDiv, tupletMeta);
    out.push(makeRestNote(cursor, rem, fig.figureType, fig.dotted, beatIndex, { ...tupletMeta }));
  }

  if (out.length > 0) {
    out[0].tuplet = { ...tupletMeta, start: true, stop: out.length === 1 };
    if (out.length > 1) out[out.length - 1].tuplet = { ...tupletMeta, start: false, stop: true };
  }
  return out;
}

export { assignPercussionBeamsAndStems } from './percussionBeamHelper.js';

/**
 * Construit une mesure silencieuse (complète ou anacrouse) et clôture l'éventuelle tenue active.
 */
export function buildSilentPercussionMeasure(measureCapacity, beatDiv, isPickup, sustainState, makeRestNote) {
  if (sustainState) {
    if (sustainState.wedge && sustainState.lastNote) sustainState.lastNote.wedgeStop = true;
    sustainState.kind = null;
    sustainState.wedge = null;
  }
  if (!isPickup) {
    const restSpec = resolvePercussionFullMeasureRest(measureCapacity);
    return [{ ...makeRestNote(0, measureCapacity, restSpec.figureType, restSpec.dotted, 0), isFullMeasureRest: true }];
  }
  const pickupRests = [];
  let cur = 0;
  while (cur < measureCapacity) {
    const chunk = Math.min(beatDiv, measureCapacity - cur);
    for (const p of splitStandardBeatSpan(0, chunk, beatDiv, true)) {
      pickupRests.push(makeRestNote(cur + p.offset, p.durationDiv, p.figureType, p.dotted, Math.floor(cur / beatDiv)));
    }
    cur += chunk;
  }
  return pickupRests;
}
