/**
 * Résolution des slots `<score-instrument>` et `<midi-instrument>` uniques par couple
 * `(displayStep/Octave + notehead + filled + cue)` afin que MuseScore 4 affiche fidèlement
 * toutes les têtes de notes percussives sans jamais les fusionner.
 * Module pur (0 dépendance React/DOM).
 */
import {
  DEFAULT_MIDI_BY_INSTRUMENT,
  resolveSilentPercussionUnpitched,
} from '../percussion-score/percussionInstrumentConfig.js';

/**
 * Retourne la clé canonique d'un slot Drumset MuseScore 4 pour une note percussive.
 */
export function buildPercussionSlotKey(note) {
  const step = note?.displayStep || 'E';
  const oct = note?.displayOctave ?? 4;
  const head = note?.notehead || 'normal';
  const filled = note?.noteheadFilled === true ? 'yes' : (note?.noteheadFilled === false ? 'no' : 'def');
  const cue = (note?.msCue ?? note?.ghost) ? 'cue' : 'std';
  const midi = Number.isFinite(Number(note?.midiPitch)) ? Number(note.midiPitch) : 38;
  return `${step}${oct}|${head}|${filled}|${cue}|${midi}`;
}

/**
 * Construit le pseudo-descripteur de slot pour l'appoggiature d'un Fla (`<grace slash="yes"/>`).
 */
export function buildGraceSlotNote(note) {
  return {
    displayStep: note.graceDisplayStep || note.displayStep,
    displayOctave: note.graceDisplayOctave ?? note.displayOctave,
    notehead: 'normal',
    noteheadFilled: null,
    ghost: false,
    msCue: false,
    midiPitch: note.midiPitch,
  };
}

/**
 * Collecte les slots `<score-instrument>` distincts utilisés dans une portée percussive.
 */
export function collectPercussionPartSlots(part) {
  const slotMap = new Map();

  const registerNote = (noteObj) => {
    const key = buildPercussionSlotKey(noteObj);
    if (slotMap.has(key)) return;
    const idx = slotMap.size + 1;
    const step = noteObj.displayStep || 'E';
    const oct = noteObj.displayOctave ?? 4;
    const head = noteObj.notehead || 'normal';
    const filled = noteObj.noteheadFilled === false ? ' open' : '';
    const cue = (noteObj.msCue ?? noteObj.ghost) ? ' cue' : '';
    // Plage silencieuse 2..24 (< 28 GM) pour garantir le mute total même hors mixeur MuseScore
    const midiUnpitched = resolveSilentPercussionUnpitched(idx);
    slotMap.set(key, {
      id: `${part.id}-I${idx}`,
      name: `${part.displayName || part.instrumentId} ${step}${oct} ${head}${filled}${cue}`,
      midiUnpitched,
    });
  };

  for (const measure of part?.measures || []) {
    for (const note of measure.notes || []) {
      if (note.isRest) continue;
      if (note.hasGraceFlam) registerNote(buildGraceSlotNote(note));
      registerNote(note);
    }
  }

  if (slotMap.size === 0) {
    const fallbackMidi = DEFAULT_MIDI_BY_INSTRUMENT[part?.instrumentId] ?? 38;
    registerNote({ displayStep: 'E', displayOctave: 4, notehead: 'normal', midiPitch: fallbackMidi });
  }
  return slotMap;
}
