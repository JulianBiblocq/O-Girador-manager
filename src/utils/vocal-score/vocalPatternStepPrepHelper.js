/**
 * Préparation pure des pas vocaux Cantador, métadonnées d'en-tête, superposition d'anacrouse/queue
 * et extraction des accords `harmonyGrid` par mesure.
 */
import { formatDiapasonLabel, sanitizePitchHz } from '../pitchHzContract.js';
import { parseScoreKeySignature } from './scoreTheoryHelper.js';
import { applySyllabicTypesToPatternSteps, resolvePatternReferenceLyrics } from './toadaLyricsRefResolver.js';
import {
  isCompoundVocalMeter,
  getVocalMeasureCapacity,
  inferCompoundStepsPerEighth,
} from './compoundMeterVocalHelper.js';

export const mkSilentVocalSteps = (len) =>
  Array.from({ length: len }, (_, i) => ({ stepIndex: i, active: false, midiNumber: 0, note: '' }));

export function isActiveVocalStep(step) {
  return Boolean(
    step &&
      step.tripletSlot !== 'unused' &&
      step.active &&
      ((step.midiNumber ?? 0) > 0 || (step.syllable && step.syllable !== '0'))
  );
}

export function mergeBeatOverlaySteps(dst, src, maxLen, beatSpan = 4) {
  const len = Math.min(dst.length, src.length, maxLen);
  for (let i = 0; i < len; i++) {
    const beatStart = Math.floor(i / beatSpan) * beatSpan;
    const srcBeatActive = src.slice(beatStart, beatStart + beatSpan).some(isActiveVocalStep);
    const copyTripletMeta = Boolean(src[i]?.tripletSlot !== undefined && srcBeatActive);
    if (!isActiveVocalStep(dst[i]) && (isActiveVocalStep(src[i]) || copyTripletMeta)) dst[i] = src[i];
  }
}

export function resolveVocalProjectMeta(src = {}, options = {}) {
  const title = String(src.title || src.titre || src.metadata?.title || 'Toada').trim();
  const bpm = Math.max(
    30,
    Number(
      options.officialBpm ||
        src.officialBpm ||
        src.metadata?.officialBpm ||
        src.bpm ||
        src.project?.bpm ||
        src.metadata?.bpm ||
        src.toadaMeta?.bpmDefaut ||
        88
    )
  );
  const [bStr, btStr] = String(src.timeSignature || src.signature || src.metadata?.timeSignature || '4/4').split('/');
  const beatsPerMeasure = Math.max(1, parseInt(bStr, 10) || 4);
  const beatType = parseInt(btStr, 10) || 4;
  const isCompound = isCompoundVocalMeter(beatsPerMeasure, beatType);
  const patterns = Array.isArray(src.patterns) ? src.patterns : [];
  const stepsPerUnit = isCompound ? inferCompoundStepsPerEighth(patterns, beatsPerMeasure) : 4;
  const spm = beatsPerMeasure * stepsPerUnit;
  const pulseStepSpan = isCompound ? 3 * stepsPerUnit : 4;
  const fullCap = getVocalMeasureCapacity(beatsPerMeasure, beatType);
  const shiftSt = Number(src.transpositionSemitones ?? src.toadaMeta?.transpositionSemitones ?? 0);
  const keySig = parseScoreKeySignature(
    options.officialTonality ||
      src.officialTonality ||
      src.troupeKey ||
      src.project?.troupeKey ||
      src.metadata?.troupeKey ||
      src.toadaMeta?.tonaliteDefaut ||
      src.troupeScaleRoot ||
      src.sungScaleRoot ||
      'Do Majeur'
  );
  const lang = options.lang === 'pt' || options.lang === 'br' ? 'pt' : 'fr';
  const referencePitchHz = sanitizePitchHz(
    options.referencePitchHz ?? src.referencePitchHz ?? src.toadaMeta?.referencePitchHz ?? 440
  );
  return {
    title,
    bpm,
    beatsPerMeasure,
    beatType,
    isCompound,
    patterns,
    stepsPerUnit,
    spm,
    pulseStepSpan,
    fullCap,
    shiftSt,
    keySig,
    referencePitchHz,
    diapasonLabel: formatDiapasonLabel(referencePitchHz, lang),
  };
}

export function preparePatternSteps(pat, projectShiftSt, sourceProject, patIdx = 0) {
  if (!pat) return { ana: [], main: [], rhythmOnly: false };
  const shift = pat.stepsInTroupeKey || pat.sungReferencePitch ? 0 : Math.round(projectShiftSt || 0);
  const refs = Array.isArray(pat.referenceMidiNotes) ? pat.referenceMidiNotes : [];
  let refCursor = 0;
  let lastMidi = 60;
  const anaSrc = pat.anacrusisSteps || pat.pack?.alignment?.anacrusis?.steps || [];
  const mainSrc = pat.mainSteps || pat.pack?.grid?.steps || [];
  const hasExplicitMidi = [...anaSrc, ...mainSrc].some(
    (s) => s?.active && !s?.isTie && Number(s?.midiNumber) > 0
  );
  const rhythmOnly = Boolean(
    refs.length === 0 && (pat.rhythmOnlyMode || pat.foldNotesView || !hasExplicitMidi)
  );

  const normalizeArray = (arr = []) =>
    arr.map((raw, idx) => {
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
  const rawAna = normalizeArray(anaSrc);
  const rawMain = normalizeArray(mainSrc);
  const { ana, main } = applySyllabicTypesToPatternSteps(rawAna, rawMain, refText, pat.hasAnacrusis !== false);
  return { ana, main, rhythmOnly };
}

export function extractMeasureChords(grid, mIdx, beatsPerM) {
  if (!grid) return [];
  const out = [];
  const pushSym = (beat, symbol) => {
    const sym = String(symbol || '').trim();
    if (sym && sym !== '-' && sym !== 'NC') out.push({ beat: Math.max(1, Math.min(beatsPerM, beat)), symbol: sym });
  };
  if (Array.isArray(grid.measures)) {
    const mObj = grid.measures.find((x) => x?.measureIndex === mIdx) || grid.measures[mIdx];
    for (const [k, v] of Object.entries(mObj?.chordsByBeat || {})) pushSym(Number(k) + 1, v);
  } else if (grid.measures && typeof grid.measures === 'object' && grid.measures[mIdx]) {
    for (const [k, v] of Object.entries(grid.measures[mIdx])) pushSym(Number(String(k).replace(/^beat/i, '')) || 1, v);
  }
  for (const c of grid.chords || grid.cells || grid.events || []) {
    const cMeas = typeof c.measureIndex === 'number' ? c.measureIndex : typeof c.measure === 'number' ? c.measure - 1 : Math.floor((c.beatIndex ?? 0) / beatsPerM);
    const cBeat = typeof c.beat === 'number' ? c.beat : ((c.beatIndex ?? 0) % beatsPerM) + 1;
    if (cMeas === mIdx) pushSym(cBeat, c?.chord || c?.symbol || c?.label);
  }
  return out;
}
