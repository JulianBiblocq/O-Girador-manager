/**
 * Quantificateur rythmique percussif pur en base canonique `DIVISIONS = 144` :
 * fusion des attaques dans les frontières de temps (`144` binaire / `216` composé),
 * pas scindés `[s0, s1]`, tuplages `beatResolutions`, cycle Barulho / Apito tenu lié
 * et invariant mathématique strict `sum(durationDiv) === measureCapacity`.
 */
import { resolvePercussionStroke, getPercussionStaffSpec } from './percussionStrokeTable.js';
import {
  pickSingleStandardFigure,
  splitStandardBeatSpan,
  buildSilentPercussionMeasure,
  quantizeTupletBeatEvents,
  assignPercussionBeamsAndStems,
} from './percussionSpanAndBeamHelper.js';
import {
  createPercussionRest,
  createPercussionHitNote,
  coalesceApitoSustainedNotes,
  applyPercussionSustainTiesAndWedges,
} from './percussionSustainHelper.js';

const STANDARD_SUBDIVS_BINARY = new Set([1, 2, 4, 8]);
const STANDARD_SUBDIVS_COMPOUND = new Set([1, 3, 6]);

function isStandardSubdiv(subdivs, beatDiv) {
  return beatDiv === 216 ? STANDARD_SUBDIVS_COMPOUND.has(subdivs) : STANDARD_SUBDIVS_BINARY.has(subdivs);
}

function quantizeStandardBeat({ beatEvents, beatStartDiv, beatDiv, beatIndex, instrumentId, strokeOpts }) {
  const sorted = [...beatEvents].sort((a, b) => a.startDiv - b.startDiv);
  const notes = [];
  let cursor = 0;

  for (let i = 0; i < sorted.length; i++) {
    const evt = sorted[i];
    const relStart = Math.max(cursor, evt.startDiv - beatStartDiv);
    if (relStart > cursor) {
      for (const p of splitStandardBeatSpan(cursor, relStart - cursor, beatDiv, true)) {
        notes.push(createPercussionRest(beatStartDiv + p.offset, p.durationDiv, p.figureType, p.dotted, beatIndex));
      }
      cursor = relStart;
    }

    const nextRel = i + 1 < sorted.length ? Math.min(beatDiv, sorted[i + 1].startDiv - beatStartDiv) : beatDiv;
    const avail = Math.max(1, nextRel - cursor);
    const stroke = resolvePercussionStroke(instrumentId, evt.symbol, { ...strokeOpts, volume: evt.volume });
    const isSustainHold = Boolean(stroke.sustainKind && stroke.sustainRole !== 'stop');

    if (isSustainHold) {
      const parts = splitStandardBeatSpan(cursor, avail, beatDiv, false);
      parts.forEach((p, pIdx) => {
        const n = createPercussionHitNote(stroke, evt, beatStartDiv + p.offset, p.durationDiv, p.figureType, p.dotted, beatIndex);
        n.tieStart = pIdx < parts.length - 1;
        n.tieStop = pIdx > 0;
        notes.push(n);
      });
      cursor += avail;
    } else {
      const maxHit = stroke.capQuarterDuration ? Math.min(avail, 144) : avail;
      const single = pickSingleStandardFigure(cursor, maxHit, beatDiv, false);
      const take = Math.min(maxHit, single.div);
      notes.push(createPercussionHitNote(stroke, evt, beatStartDiv + cursor, take, single.type, single.dotted, beatIndex));
      cursor += take;
      if (cursor < nextRel) {
        for (const p of splitStandardBeatSpan(cursor, nextRel - cursor, beatDiv, true)) {
          notes.push(createPercussionRest(beatStartDiv + p.offset, p.durationDiv, p.figureType, p.dotted, beatIndex));
        }
        cursor = nextRel;
      }
    }
  }

  if (cursor < beatDiv) {
    for (const p of splitStandardBeatSpan(cursor, beatDiv - cursor, beatDiv, true)) {
      notes.push(createPercussionRest(beatStartDiv + p.offset, p.durationDiv, p.figureType, p.dotted, beatIndex));
    }
  }
  return notes;
}

/**
 * Quantifie les événements percussifs d'une mesure (complète ou anacrouse) en figures exactes (base `144`).
 */
export function quantizePercussionMeasure(barEvents = [], geometry = {}, instrumentId = 'marcante', options = {}) {
  const {
    isLeftHanded = false,
    isPalmasOnly = false,
    isPickup = false,
    pickupDivisions = null,
    beatResolutions = null,
    sustainState = null,
  } = options;

  const beatDiv = geometry.divisionsPerBeat || (geometry.isCompound ? 216 : 144);
  const measureCapacity = isPickup && pickupDivisions ? pickupDivisions : (geometry.measureDivisions || 576);
  const staffSpec = getPercussionStaffSpec(instrumentId, { isPalmasOnly });
  const strokeOpts = { isLeftHanded, isPalmasOnly };

  if (!Array.isArray(barEvents) || barEvents.length === 0) {
    return buildSilentPercussionMeasure(measureCapacity, beatDiv, isPickup, sustainState, createPercussionRest);
  }

  const notes = [];
  const totalBeats = isPickup ? Math.ceil(measureCapacity / beatDiv) : (geometry.beatsCount || 4);
  for (let b = 0; b < totalBeats; b++) {
    const bStart = b * beatDiv;
    const bLen = Math.min(beatDiv, measureCapacity - bStart);
    if (bLen <= 0) break;
    const bEvents = barEvents.filter((e) => e.startDiv >= bStart && e.startDiv < bStart + bLen);
    const subdivs = beatResolutions?.[b] || geometry.defaultSubdivisions || (beatDiv === 216 ? 3 : 4);

    if (bEvents.length === 0) {
      const prevNote = notes[notes.length - 1];
      const carrySustain = prevNote && !prevNote.isRest && prevNote.sustainKind && prevNote.sustainRole !== 'stop';
      for (const p of splitStandardBeatSpan(0, bLen, beatDiv, !carrySustain)) {
        if (carrySustain) {
          notes[notes.length - 1].tieStart = true;
          notes.push({
            ...prevNote,
            startDiv: bStart + p.offset,
            durationDiv: p.durationDiv,
            figureType: p.figureType,
            dotted: p.dotted,
            beatIndex: b,
            tieStart: false,
            tieStop: true,
            wedgeStart: null,
            wedgeStop: false,
            isCarryContinuation: true,
          });
        } else {
          notes.push(createPercussionRest(bStart + p.offset, p.durationDiv, p.figureType, p.dotted, b));
        }
      }
      continue;
    }

    if (!isPickup && !isStandardSubdiv(subdivs, beatDiv)) {
      notes.push(
        ...quantizeTupletBeatEvents({
          beatEvents: bEvents,
          beatStartDiv: bStart,
          beatDiv: bLen,
          subdivs,
          beatIndex: b,
          makeRestNote: createPercussionRest,
          resolveEventNote: (evt, st, dur, figType, dot, bIdx, tup) => {
            const stroke = resolvePercussionStroke(instrumentId, evt.symbol, { ...strokeOpts, volume: evt.volume });
            return createPercussionHitNote(stroke, evt, st, dur, figType, dot, bIdx, tup);
          },
        })
      );
    } else {
      notes.push(...quantizeStandardBeat({ beatEvents: bEvents, beatStartDiv: bStart, beatDiv: bLen, beatIndex: b, instrumentId, strokeOpts }));
    }
  }

  applyPercussionSustainTiesAndWedges(notes, sustainState);
  const finalNotes = instrumentId === 'apito' ? coalesceApitoSustainedNotes(notes, beatDiv, measureCapacity) : notes;
  return assignPercussionBeamsAndStems(finalNotes, staffSpec.staffLines, staffSpec.defaultStem);
}
