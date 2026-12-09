/**
 * stepsToTwoStaffMeasures.js
 * Déploiement pur de la Frise Conducteur (slots + patterns) sur 2 portées chorales (P1=Puxador, P2=Coro) :
 * Transposition troupeKey, armure, La=XXX Hz, clé auto/Sol/Sol 8vb, anacrouse M0, tuilages +1T, unisson et [PAUSE XM] (< 128 lignes).
 */
import { parseScoreKeySignature, resolveStaffClef } from './scoreTheoryHelper.js';
import { applySyllabicTypesToPatternSteps, resolvePatternReferenceLyrics } from './toadaLyricsRefResolver.js';

const mkSilentSteps = (len) => Array.from({ length: len }, (_, i) => ({ stepIndex: i, active: false, midiNumber: 0, note: '' }));
const isAct = (s) => Boolean(s && s.tripletSlot !== 'unused' && s.active && ((s.midiNumber ?? 0) > 0 || (s.syllable && s.syllable !== '0')));

function mergeBeatOverlaySteps(dst, src, maxLen) {
  const len = Math.min(dst.length, src.length, maxLen);
  for (let i = 0; i < len; i++) {
    const beatStart = Math.floor(i / 4) * 4;
    const srcBeatActive = src.slice(beatStart, beatStart + 4).some(isAct);
    const copyTripletMeta = Boolean(src[i]?.tripletSlot !== undefined && srcBeatActive);
    if (!isAct(dst[i]) && (isAct(src[i]) || copyTripletMeta)) dst[i] = src[i];
  }
}

function preparePatternSteps(pat, projectShiftSt, sourceProject, patIdx = 0) {
  if (!pat) return { ana: [], main: [], rhythmOnly: false };
  const shift = pat.stepsInTroupeKey || pat.sungReferencePitch ? 0 : Math.round(projectShiftSt || 0);
  const refs = Array.isArray(pat.referenceMidiNotes) ? pat.referenceMidiNotes : [];
  let refCursor = 0, lastMidi = 60;
  const rhythmOnly = Boolean((pat.rhythmOnlyMode || pat.foldNotesView) && refs.length === 0);
  const normArr = (arr = []) => arr.map((raw, idx) => {
    const tripletMeta = raw?.tripletSlot !== undefined ? { tripletSlot: raw.tripletSlot } : {};
    if (!raw || raw.tripletSlot === 'unused' || !raw.active || raw.syllable === '0' || raw.syllable === '𝄽') {
      return { stepIndex: idx, active: false, midiNumber: 0, note: '', ...tripletMeta };
    }
    const isIsoTie = raw.note === '───' || Boolean(raw.isTie && !raw.isMelisma && raw.syllable !== '_');
    if (isIsoTie) return { ...raw, stepIndex: idx, active: true, isTie: true, note: '───', midiNumber: lastMidi };
    let baseMidi = Number(raw.midiNumber || 60);
    if ((pat.rhythmOnlyMode || pat.foldNotesView) && refs[refCursor]) baseMidi = refs[refCursor++];
    lastMidi = Math.max(24, Math.min(108, Math.round(baseMidi + shift)));
    return { ...raw, stepIndex: idx, active: true, isTie: false, midiNumber: lastMidi };
  });
  const refText = resolvePatternReferenceLyrics(pat, sourceProject, patIdx);
  const rawAna = normArr(pat.anacrusisSteps || pat.pack?.alignment?.anacrusis?.steps || []);
  const rawMain = normArr(pat.mainSteps || pat.pack?.grid?.steps || []);
  const { ana, main } = applySyllabicTypesToPatternSteps(rawAna, rawMain, refText, pat.hasAnacrusis !== false);
  return { ana, main, rhythmOnly };
}

function extractMeasureChords(grid, mIdx, beatsPerM) {
  if (!grid) return [];
  const out = [], pushSym = (b, s) => {
    const sym = String(s || '').trim();
    if (sym && sym !== '-' && sym !== 'NC') out.push({ beat: Math.max(1, Math.min(beatsPerM, b)), symbol: sym });
  };
  if (Array.isArray(grid.measures)) {
    const mObj = grid.measures.find((x) => x?.measureIndex === mIdx) || grid.measures[mIdx];
    for (const [k, v] of Object.entries(mObj?.chordsByBeat || {})) pushSym(Number(k) + 1, v);
  } else if (grid.measures && typeof grid.measures === 'object' && grid.measures[mIdx]) {
    for (const [k, v] of Object.entries(grid.measures[mIdx])) pushSym(Number(String(k).replace(/^beat/i, '')) || 1, v);
  }
  for (const c of (grid.chords || grid.cells || grid.events || [])) {
    const cMeas = typeof c.measureIndex === 'number' ? c.measureIndex : typeof c.measure === 'number' ? c.measure - 1 : Math.floor((c.beatIndex ?? 0) / beatsPerM);
    const cBeat = typeof c.beat === 'number' ? c.beat : ((c.beatIndex ?? 0) % beatsPerM) + 1;
    if (cMeas === mIdx) pushSym(cBeat, c?.chord || c?.symbol || c?.label);
  }
  return out;
}

export function buildTwoStaffMeasures(projectOrPack, options = {}) {
  const src = projectOrPack || {}, title = String(src.title || src.titre || src.metadata?.title || 'Toada').trim();
  const bpm = Math.max(30, Number(options.officialBpm || src.officialBpm || src.metadata?.officialBpm || src.bpm || src.project?.bpm || src.metadata?.bpm || src.toadaMeta?.bpmDefaut || 88));
  const [bStr, btStr] = String(src.timeSignature || src.signature || src.metadata?.timeSignature || '4/4').split('/');
  const beatsPerMeasure = Math.max(1, parseInt(bStr, 10) || 4), beatType = parseInt(btStr, 10) || 4, spm = beatsPerMeasure * 4;
  const shiftSt = Number(src.transpositionSemitones ?? src.toadaMeta?.transpositionSemitones ?? 0);
  const keySig = parseScoreKeySignature(options.officialTonality || src.officialTonality || src.troupeKey || src.project?.troupeKey || src.metadata?.troupeKey || src.toadaMeta?.tonaliteDefaut || src.troupeScaleRoot || src.sungScaleRoot || 'Do Majeur');
  const referencePitchHz = Math.max(415, Math.min(466, Math.round(Number(src.referencePitchHz ?? src.toadaMeta?.referencePitchHz ?? 440))));
  const diapasonLabel = referencePitchHz !== 440 ? `La = ${referencePitchHz} Hz` : '';

  const patterns = Array.isArray(src.patterns) ? src.patterns : [];
  const patMap = new Map(patterns.map((p) => [p.id, p]));
  const patIndexMap = new Map(patterns.map((p, i) => [p.id, i]));
  const rawSlots = Array.isArray(src.slots) && src.slots.length > 0 ? src.slots
    : Array.isArray(src.arrangementSlots) && src.arrangementSlots.length > 0 ? src.arrangementSlots
    : patterns.map((p, i) => ({ slotId: `auto_${i}`, puxadorPatternId: p.role === 'puxador' ? p.id : null, coroPatternId: p.role === 'coro' ? p.id : null, advanceMeasures: p.measuresCount || 1 }));

  const measures = [];
  let measNum = 1, pendingPuxTail = null, pendingCorTail = null;

  for (let sIdx = 0; sIdx < rawSlots.length; sIdx++) {
    const sl = rawSlots[sIdx], puxPat = sl.puxadorPatternId ? patMap.get(sl.puxadorPatternId) : null, corPat = sl.coroPatternId ? patMap.get(sl.coroPatternId) : null;
    if (!puxPat && !corPat) {
      const pCount = Math.max(1, Number(sl.advanceMeasures || 1));
      for (let k = 0; k < pCount; k++) {
        const pSteps = mkSilentSteps(spm), cSteps = mkSilentSteps(spm);
        if (k === 0 && pendingPuxTail) { pendingPuxTail.slice(0, 4).forEach((st, idx) => { pSteps[idx] = st; }); pendingPuxTail = null; }
        if (k === 0 && pendingCorTail) { pendingCorTail.slice(0, 4).forEach((st, idx) => { cSteps[idx] = st; }); pendingCorTail = null; }
        measures.push({ measureNumber: measNum++, isPickup: false, beatsCount: beatsPerMeasure, isBaquePause: true, pauseTotalMeasures: pCount, pauseLabel: k === 0 ? `Baque (${pCount} M)` : '', isUnison: false, chords: [], puxSteps: pSteps, corSteps: cSteps });
      }
      continue;
    }

    const pPrep = preparePatternSteps(puxPat, shiftSt, src, puxPat ? (patIndexMap.get(puxPat.id) ?? sIdx) : sIdx);
    const cPrep = preparePatternSteps(corPat, shiftSt, src, corPat ? (patIndexMap.get(corPat.id) ?? sIdx) : sIdx);
    const hasPuxAna = Boolean(puxPat && puxPat.hasAnacrusis !== false && pPrep.ana.some(isAct));
    const hasCorAna = Boolean(corPat && corPat.hasAnacrusis !== false && cPrep.ana.some(isAct));
    if (hasPuxAna || hasCorAna) {
      if (measures.length === 0) {
        let firstBeat = beatsPerMeasure - 1;
        for (let b = 0; b < beatsPerMeasure; b++) if (pPrep.ana.slice(b * 4, b * 4 + 4).some(isAct) || cPrep.ana.slice(b * 4, b * 4 + 4).some(isAct)) { firstBeat = b; break; }
        const pBeats = beatsPerMeasure - firstBeat;
        measures.push({ measureNumber: 0, isPickup: true, beatsCount: pBeats, isBaquePause: false, isUnison: Boolean(hasPuxAna && hasCorAna), chords: [], puxSteps: hasPuxAna ? pPrep.ana.slice(firstBeat * 4, spm) : mkSilentSteps(pBeats * 4), corSteps: hasCorAna ? cPrep.ana.slice(firstBeat * 4, spm) : mkSilentSteps(pBeats * 4), puxRhythmOnly: pPrep.rhythmOnly, corRhythmOnly: cPrep.rhythmOnly });
      } else {
        const prev = measures[measures.length - 1];
        if (hasPuxAna) mergeBeatOverlaySteps(prev.puxSteps, pPrep.ana, prev.puxSteps.length);
        if (hasCorAna) mergeBeatOverlaySteps(prev.corSteps, cPrep.ana, prev.corSteps.length);
      }
    }

    const mCount = Math.max(puxPat?.measuresCount || 0, corPat?.measuresCount || 0, Number(sl.advanceMeasures || 1), 1);
    const isUnison = Boolean(puxPat && corPat && (puxPat.id === corPat.id || corPat.linkedSourcePatternId === puxPat.id || (puxPat.rawLineCode && puxPat.rawLineCode === corPat.rawLineCode)));
    const hGrid = puxPat?.harmonyGrid || corPat?.harmonyGrid || src.globalHarmonyGrid || src.harmonyGrid;
    for (let m = 0; m < mCount; m++) {
      const pSlice = Array.from({ length: spm }, (_, i) => pPrep.main[m * spm + i] || { stepIndex: i, active: false, midiNumber: 0 });
      const cSlice = Array.from({ length: spm }, (_, i) => cPrep.main[m * spm + i] || { stepIndex: i, active: false, midiNumber: 0 });
      if (m === 0 && pendingPuxTail) { mergeBeatOverlaySteps(pSlice, pendingPuxTail, 4); pendingPuxTail = null; }
      if (m === 0 && pendingCorTail) { mergeBeatOverlaySteps(cSlice, pendingCorTail, 4); pendingCorTail = null; }
      measures.push({ measureNumber: measNum++, isPickup: false, beatsCount: beatsPerMeasure, isBaquePause: false, isUnison, chords: extractMeasureChords(hGrid, m, beatsPerMeasure), puxSteps: pSlice, corSteps: cSlice, puxRhythmOnly: pPrep.rhythmOnly, corRhythmOnly: cPrep.rhythmOnly });
    }
    const pTail = pPrep.main.slice(mCount * spm, mCount * spm + 4), cTail = cPrep.main.slice(mCount * spm, mCount * spm + 4);
    pendingPuxTail = (puxPat?.hasTailBeat || puxPat?.exitBeat === 1) && pTail.some(isAct) ? pTail : null;
    pendingCorTail = (corPat?.hasTailBeat || corPat?.exitBeat === 1) && cTail.some(isAct) ? cTail : null;
  }

  if (pendingPuxTail || pendingCorTail) {
    const pS = mkSilentSteps(spm), cS = mkSilentSteps(spm);
    if (pendingPuxTail) pendingPuxTail.forEach((st, idx) => { pS[idx] = st; });
    if (pendingCorTail) pendingCorTail.forEach((st, idx) => { cS[idx] = st; });
    measures.push({ measureNumber: measNum++, isPickup: false, beatsCount: beatsPerMeasure, isBaquePause: false, isUnison: false, chords: [], puxSteps: pS, corSteps: cS });
  }
  const collectMidis = (g) => measures.flatMap((m) => g(m).filter((s) => s.active && !s.isTie && s.note !== '───' && (s.midiNumber ?? 0) > 0).map((s) => s.midiNumber));
  const baseMode = options.clefMode || 'auto';
  return {
    title, bpm, beatsPerMeasure, beatType, keySig, troupeKeyLabel: keySig.label, referencePitchHz, diapasonLabel,
    puxClef: resolveStaffClef(collectMidis((m) => m.puxSteps), options.puxClefMode || baseMode),
    corClef: resolveStaffClef(collectMidis((m) => m.corSteps), options.corClefMode || baseMode),
    measures,
  };
}
