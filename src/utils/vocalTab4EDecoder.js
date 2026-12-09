/**
 * vocalTab4EDecoder.js
 * Décodage optique pur de la Feuille 5 ([CODE: CHANT-TAB-4E]) et des triolets (`┌ 3 ┐` / `(3)`)
 * pour Organizador : produit les cellules canoniques avec `tripletSlot: 1 | 2 | 3 | 'unused'`.
 */
import { parseWeldedDurationTokens } from './vocalDurationWeldParser.js';

const TRIPLET_MARKER_RE = /\(\s*3\s*\)|┌\s*3\s*┐|³|\btriolet\b|\btercina\b/i;

export function isTripletBeatMarkerText(val) {
  if (val === null || val === undefined) return false;
  return TRIPLET_MARKER_RE.test(String(val));
}

export function isBinaryTimeSignature(sig) {
  const [numStr, denStr] = String(sig || '4/4').trim().split('/');
  const num = parseInt(numStr, 10) || 4;
  const den = parseInt(denStr, 10) || 4;
  return !(den === 8 && num >= 6 && num % 3 === 0);
}

export function parseVocalBeatDigit(val) {
  if (val === null || val === undefined) return null;
  const cleaned = String(val).replace(/\(\s*3\s*\)|┌\s*3\s*┐|³/g, '').trim();
  const m = cleaned.match(/[1-4]/);
  return m ? Number(m[0]) : null;
}

function buildBeatSegments(subdivStr, noteTokens, sylTokens) {
  const durEvents = parseWeldedDurationTokens(String(subdivStr || '').replace(/\+/g, ' '), false);
  const segs = [];
  for (let i = 0; i < durEvents.length; i++) {
    const ev = durEvents[i];
    const rawNote = noteTokens[i] ?? '';
    const rawSyl = sylTokens[i] ?? '';
    const isRest = rawNote === '0' || rawNote === '𝄽' || rawSyl === '0' || rawSyl === '𝄽';
    ev.parts.forEach((partDur, pIdx) => {
      segs.push({
        dur: Math.max(1, Math.round(partDur)),
        isRest,
        isContinuation: pIdx > 0,
        rawNote,
        rawSyl: pIdx === 0 ? rawSyl : '───',
        mustEndBeat: pIdx < ev.parts.length - 1,
      });
    });
  }
  return segs;
}

function canHitExactBeatSum(segs, startIdx, target) {
  let acc = 0;
  for (let i = startIdx; i < segs.length; i++) {
    acc += segs[i].dur;
    if (acc === target) return true;
    if (acc > target || segs[i].mustEndBeat) return false;
  }
  return false;
}

function resolveGroupsFromBeats(beats, explicitTripletSet) {
  const groups = [];
  let carry = [];
  for (let b = 0; b < beats.length && b < 8; b++) {
    const bt = beats[b] || {};
    const subStr = Array.isArray(bt.subdivisions) ? bt.subdivisions.map(String).join(' ') : String(bt.subdivisions || '');
    const noteToks = Array.isArray(bt.notes) ? bt.notes.map(String) : [];
    const sylToks = Array.isArray(bt.syllables) ? bt.syllables.map(String) : [];
    const rawSegs = buildBeatSegments(subStr, noteToks, sylToks);
    const beatSegs = [...carry];
    carry = [];
    let overflowed = false;
    for (const seg of rawSegs) {
      if (overflowed) carry.push(seg);
      else { beatSegs.push(seg); if (seg.mustEndBeat) overflowed = true; }
    }
    groups.push({
      beatNumber: bt.beatNumber,
      explicitTriplet: Boolean(bt.isTriplet) || isTripletBeatMarkerText(bt.beatNumber) || explicitTripletSet.has(b),
      segs: beatSegs,
    });
  }
  if (carry.length > 0 && groups.length < 8) {
    groups.push({ beatNumber: null, explicitTriplet: explicitTripletSet.has(groups.length), segs: carry });
  }
  return groups;
}

export function decodeChantTab4EBlockForOrganizador(block, timeSignature) {
  if (!block) return block;
  const hasBeatsArr = Array.isArray(block.beats) && block.beats.length > 0;
  const isTab4E = block.sheetCode === 'CHANT-TAB-4E' || hasBeatsArr || Boolean(block.subdivisionLine || block.notesLine || block.syllablesLine);
  if (!isTab4E) return block;
  if (!hasBeatsArr && Array.isArray(block.cells) && block.cells.length > 0 && !block.subdivisionLine) return block;

  const isBinaryMeter = isBinaryTimeSignature(timeSignature || block.timeSignature);
  const explicitTripletSet = new Set(Array.isArray(block.tripletBeats) ? block.tripletBeats : []);
  (block.beatNumbers || []).forEach((v, idx) => { if (isTripletBeatMarkerText(v)) explicitTripletSet.add(idx); });

  let groups = [];
  if (hasBeatsArr) {
    groups = resolveGroupsFromBeats(block.beats, explicitTripletSet);
  } else if (String(block.subdivisionLine || '').includes('|')) {
    const subParts = String(block.subdivisionLine || '').split('|');
    const hasNotePipes = String(block.notesLine || '').includes('|');
    const hasSylPipes = String(block.syllablesLine || '').includes('|');
    const flatNotes = String(block.notesLine || '').trim().split(/\s+/).filter(Boolean);
    const flatSyls = String(block.syllablesLine || '').trim().split(/\s+/).filter(Boolean);
    const noteParts = hasNotePipes ? String(block.notesLine || '').split('|') : [];
    const sylParts = hasSylPipes ? String(block.syllablesLine || '').split('|') : [];
    let fn = 0;
    let fs = 0;
    const synthBeats = subParts.map((part, idx) => {
      const evCount = parseWeldedDurationTokens(part.replace(/\+/g, ' '), false).length;
      const notes = hasNotePipes ? String(noteParts[idx] || '').trim().split(/\s+/).filter(Boolean) : flatNotes.slice(fn, fn + evCount);
      const syllables = hasSylPipes ? String(sylParts[idx] || '').trim().split(/\s+/).filter(Boolean) : flatSyls.slice(fs, fs + evCount);
      fn += evCount;
      fs += evCount;
      return { beatNumber: block.beatNumbers?.[idx] ?? null, isTriplet: explicitTripletSet.has(idx), subdivisions: [part.trim()], notes, syllables };
    });
    groups = resolveGroupsFromBeats(synthBeats, explicitTripletSet);
  } else {
    const noteTokens = String(block.notesLine || '').trim().split(/\s+/).filter(Boolean);
    const sylTokens = String(block.syllablesLine || '').trim().split(/\s+/).filter(Boolean);
    const segs = buildBeatSegments(block.subdivisionLine || '', noteTokens, sylTokens);
    if (segs.length === 0) return block;
    let cursor = 0;
    while (cursor < segs.length && groups.length < 8) {
      const bIdx = groups.length;
      const explicitTriplet = explicitTripletSet.has(bIdx) || isTripletBeatMarkerText(block.beatNumbers?.[bIdx]);
      const can4 = !explicitTriplet && canHitExactBeatSum(segs, cursor, 4);
      const can3 = canHitExactBeatSum(segs, cursor, 3);
      const capacity = explicitTriplet || (isBinaryMeter && !can4 && can3) ? 3 : 4;
      const beatSegs = [];
      let acc = 0;
      while (cursor < segs.length) {
        const seg = segs[cursor];
        if (beatSegs.length > 0 && seg.isContinuation) break;
        if (beatSegs.length > 0 && acc + seg.dur > capacity) break;
        beatSegs.push(seg);
        acc += seg.dur;
        cursor++;
        if (seg.mustEndBeat || acc >= capacity) break;
      }
      groups.push({ beatNumber: block.beatNumbers?.[bIdx] ?? null, explicitTriplet, segs: beatSegs });
    }
  }

  const cells = [];
  const detectedTripletBeats = [];
  groups.forEach((grp, bIdx) => {
    const baseIdx = bIdx * 4;
    const sumSubdiv = grp.segs.reduce((acc, s) => acc + s.dur, 0);
    const isTriplet = grp.explicitTriplet || (isBinaryMeter && sumSubdiv === 3);
    const maxSlots = isTriplet ? 3 : 4;
    if (isTriplet) detectedTripletBeats.push(bIdx);

    let slotCursor = 0;
    for (const seg of grp.segs) {
      for (let k = 0; k < seg.dur && slotCursor < maxSlots; k++) {
        const stepIndex = baseIdx + slotCursor;
        const tMeta = isTriplet ? { isTriplet: true, tripletSlot: slotCursor + 1 } : {};
        if (seg.isRest) {
          if (isTriplet) cells.push({ stepIndex, durationSteps: 0, syllable: '', isTie: false, ...tMeta });
        } else {
          const isTieStep = k > 0 || seg.isContinuation || seg.rawSyl === '───' || (seg.rawSyl === '_' && !seg.rawNote);
          cells.push({
            stepIndex,
            durationSteps: 1,
            pitchKey: !isTieStep && seg.rawNote && seg.rawNote !== '-' ? seg.rawNote : undefined,
            syllable: isTieStep ? '───' : (seg.rawSyl || 'LA'),
            isTie: isTieStep,
            ...tMeta,
          });
        }
        slotCursor++;
      }
    }
    if (isTriplet) {
      while (slotCursor < 3) {
        cells.push({ stepIndex: baseIdx + slotCursor, durationSteps: 0, syllable: '', isTie: false, isTriplet: true, tripletSlot: slotCursor + 1 });
        slotCursor++;
      }
      cells.push({ stepIndex: baseIdx + 3, durationSteps: 0, syllable: '', isTie: false, isTriplet: true, tripletSlot: 'unused' });
    }
  });

  const derivedBeatNumbers = block.beatNumbers || (hasBeatsArr
    ? Array.from({ length: 8 }, (_, i) => groups[i]?.beatNumber ?? null)
    : [1, 2, 3, 4, 1, 2, 3, 4]);

  return {
    ...block,
    beatNumbers: derivedBeatNumbers,
    tripletBeats: Array.from(new Set([...(block.tripletBeats || []), ...detectedTripletBeats])),
    cells,
  };
}
