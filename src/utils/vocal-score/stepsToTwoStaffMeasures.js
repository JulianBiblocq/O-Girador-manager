/**
 * stepsToTwoStaffMeasures.js
 * Déploiement pur de la Frise Conducteur (slots + patterns) sur 2 portées chorales (P1=Puxador, P2=Coro) :
 * Transposition troupeKey, armure, La=XXX Hz, clé auto/Sol/Sol 8vb, anacrouse M0, tuilages +1T,
 * unisson, [PAUSE XM] et signatures binaires (`2/4, 3/4, 4/4`) ou composées (`6/8, 9/8, 12/8`).
 */
import { resolveStaffClef } from './scoreTheoryHelper.js';
import { getVocalMeasureCapacity } from './compoundMeterVocalHelper.js';
import {
  mkSilentVocalSteps,
  isActiveVocalStep,
  mergeBeatOverlaySteps,
  resolveVocalProjectMeta,
  preparePatternSteps,
  extractMeasureChords,
} from './vocalPatternStepPrepHelper.js';

export function buildTwoStaffMeasures(projectOrPack, options = {}) {
  const src = projectOrPack || {};
  const meta = resolveVocalProjectMeta(src, options);
  const {
    title, bpm, beatsPerMeasure, beatType, isCompound, patterns,
    stepsPerUnit, spm, pulseStepSpan, fullCap, shiftSt, keySig, referencePitchHz, diapasonLabel,
  } = meta;
  const fullMetricMeta = {
    beatType, isCompound, stepsPerUnit, stepsPerMeasure: spm,
    measureDivisions12: fullCap.divisions12, measureDivisions144: fullCap.divisions144,
  };

  const patMap = new Map(patterns.map((p) => [p.id, p]));
  const patIndexMap = new Map(patterns.map((p, i) => [p.id, i]));
  const rawSlots =
    Array.isArray(src.slots) && src.slots.length > 0
      ? src.slots
      : Array.isArray(src.arrangementSlots) && src.arrangementSlots.length > 0
        ? src.arrangementSlots
        : patterns.map((p, i) => ({
            slotId: `auto_${i}`,
            puxadorPatternId: p.role === 'puxador' ? p.id : null,
            coroPatternId: p.role === 'coro' ? p.id : null,
            advanceMeasures: p.measuresCount || 1,
          }));

  const measures = [];
  let measNum = 1;
  let pendingPuxTail = null;
  let pendingCorTail = null;

  for (let sIdx = 0; sIdx < rawSlots.length; sIdx++) {
    const sl = rawSlots[sIdx];
    const puxPat = sl.puxadorPatternId ? patMap.get(sl.puxadorPatternId) : null;
    const corPat = sl.coroPatternId ? patMap.get(sl.coroPatternId) : null;

    if (!puxPat && !corPat) {
      const pCount = Math.max(1, Number(sl.advanceMeasures || 1));
      for (let k = 0; k < pCount; k++) {
        const pSteps = mkSilentVocalSteps(spm);
        const cSteps = mkSilentVocalSteps(spm);
        if (k === 0 && pendingPuxTail) {
          pendingPuxTail.slice(0, pulseStepSpan).forEach((st, idx) => { pSteps[idx] = st; });
          pendingPuxTail = null;
        }
        if (k === 0 && pendingCorTail) {
          pendingCorTail.slice(0, pulseStepSpan).forEach((st, idx) => { cSteps[idx] = st; });
          pendingCorTail = null;
        }
        measures.push({
          measureNumber: measNum++, isPickup: false, beatsCount: beatsPerMeasure, ...fullMetricMeta,
          isBaquePause: true, pauseTotalMeasures: pCount, pauseLabel: k === 0 ? `Baque (${pCount} M)` : '',
          isUnison: false, chords: [], puxSteps: pSteps, corSteps: cSteps,
        });
      }
      continue;
    }

    const pPrep = preparePatternSteps(puxPat, shiftSt, src, puxPat ? (patIndexMap.get(puxPat.id) ?? sIdx) : sIdx);
    const cPrep = preparePatternSteps(corPat, shiftSt, src, corPat ? (patIndexMap.get(corPat.id) ?? sIdx) : sIdx);
    const hasPuxAna = Boolean(puxPat && puxPat.hasAnacrusis !== false && pPrep.ana.some(isActiveVocalStep));
    const hasCorAna = Boolean(corPat && corPat.hasAnacrusis !== false && cPrep.ana.some(isActiveVocalStep));

    if (hasPuxAna || hasCorAna) {
      if (measures.length === 0) {
        let firstBeat = beatsPerMeasure - 1;
        for (let b = 0; b < beatsPerMeasure; b++) {
          const s0 = b * stepsPerUnit;
          const s1 = s0 + stepsPerUnit;
          if (pPrep.ana.slice(s0, s1).some(isActiveVocalStep) || cPrep.ana.slice(s0, s1).some(isActiveVocalStep)) {
            firstBeat = b;
            break;
          }
        }
        const pBeats = beatsPerMeasure - firstBeat;
        const pCap = getVocalMeasureCapacity(pBeats, beatType);
        measures.push({
          measureNumber: 0, isPickup: true, beatsCount: pBeats, beatType, isCompound, stepsPerUnit,
          stepsPerMeasure: pBeats * stepsPerUnit, measureDivisions12: pCap.divisions12, measureDivisions144: pCap.divisions144,
          isBaquePause: false, isUnison: Boolean(hasPuxAna && hasCorAna), chords: [],
          puxSteps: hasPuxAna ? pPrep.ana.slice(firstBeat * stepsPerUnit, spm) : mkSilentVocalSteps(pBeats * stepsPerUnit),
          corSteps: hasCorAna ? cPrep.ana.slice(firstBeat * stepsPerUnit, spm) : mkSilentVocalSteps(pBeats * stepsPerUnit),
          puxRhythmOnly: pPrep.rhythmOnly, corRhythmOnly: cPrep.rhythmOnly,
        });
      } else {
        const prev = measures[measures.length - 1];
        if (hasPuxAna) mergeBeatOverlaySteps(prev.puxSteps, pPrep.ana, prev.puxSteps.length, pulseStepSpan);
        if (hasCorAna) mergeBeatOverlaySteps(prev.corSteps, cPrep.ana, prev.corSteps.length, pulseStepSpan);
      }
    }

    const mCount = Math.max(puxPat?.measuresCount || 0, corPat?.measuresCount || 0, Number(sl.advanceMeasures || 1), 1);
    const isUnison = Boolean(
      puxPat && corPat && (puxPat.id === corPat.id || corPat.linkedSourcePatternId === puxPat.id || (puxPat.rawLineCode && puxPat.rawLineCode === corPat.rawLineCode))
    );
    const hGrid = puxPat?.harmonyGrid || corPat?.harmonyGrid || src.globalHarmonyGrid || src.harmonyGrid;
    for (let m = 0; m < mCount; m++) {
      const pSlice = Array.from({ length: spm }, (_, i) => pPrep.main[m * spm + i] || { stepIndex: i, active: false, midiNumber: 0 });
      const cSlice = Array.from({ length: spm }, (_, i) => cPrep.main[m * spm + i] || { stepIndex: i, active: false, midiNumber: 0 });
      if (m === 0 && pendingPuxTail) { mergeBeatOverlaySteps(pSlice, pendingPuxTail, pulseStepSpan, pulseStepSpan); pendingPuxTail = null; }
      if (m === 0 && pendingCorTail) { mergeBeatOverlaySteps(cSlice, pendingCorTail, pulseStepSpan, pulseStepSpan); pendingCorTail = null; }
      measures.push({
        measureNumber: measNum++, isPickup: false, beatsCount: beatsPerMeasure, ...fullMetricMeta,
        isBaquePause: false, isUnison, chords: extractMeasureChords(hGrid, m, beatsPerMeasure),
        puxSteps: pSlice, corSteps: cSlice, puxRhythmOnly: pPrep.rhythmOnly, corRhythmOnly: cPrep.rhythmOnly,
      });
    }
    const pTail = pPrep.main.slice(mCount * spm, mCount * spm + pulseStepSpan);
    const cTail = cPrep.main.slice(mCount * spm, mCount * spm + pulseStepSpan);
    pendingPuxTail = (puxPat?.hasTailBeat || puxPat?.exitBeat === 1) && pTail.some(isActiveVocalStep) ? pTail : null;
    pendingCorTail = (corPat?.hasTailBeat || corPat?.exitBeat === 1) && cTail.some(isActiveVocalStep) ? cTail : null;
  }

  if (pendingPuxTail || pendingCorTail) {
    const pS = mkSilentVocalSteps(spm);
    const cS = mkSilentVocalSteps(spm);
    if (pendingPuxTail) pendingPuxTail.forEach((st, idx) => { pS[idx] = st; });
    if (pendingCorTail) pendingCorTail.forEach((st, idx) => { cS[idx] = st; });
    measures.push({
      measureNumber: measNum++, isPickup: false, beatsCount: beatsPerMeasure, ...fullMetricMeta,
      isBaquePause: false, isUnison: false, chords: [], puxSteps: pS, corSteps: cS,
    });
  }

  const collectMidis = (getter) =>
    measures.flatMap((m) =>
      getter(m).filter((s) => s.active && !s.isTie && s.note !== '───' && (s.midiNumber ?? 0) > 0).map((s) => s.midiNumber)
    );
  const baseMode = options.clefMode || 'auto';

  return {
    title, bpm, beatsPerMeasure, beatType, isCompound, stepsPerUnit, stepsPerMeasure: spm,
    measureDivisions12: fullCap.divisions12, measureDivisions144: fullCap.divisions144,
    keySig, troupeKeyLabel: keySig.label, referencePitchHz, diapasonLabel,
    isRhythmFallbackOnly: Boolean(src.isRhythmFallbackOnly),
    puxClef: resolveStaffClef(collectMidis((m) => m.puxSteps), options.puxClefMode || baseMode),
    corClef: resolveStaffClef(collectMidis((m) => m.corSteps), options.corClefMode || baseMode),
    measures,
  };
}
