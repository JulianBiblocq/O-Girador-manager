/**
 * Table canonique des frappes percussives O Girador (Alfaias, Caixa/Tarol, Gonguê, Agbê,
 * Mineiro, Timbal 5 lignes / Palmas 1 ligne, Apito et cycle Barulho) avec coordonnées
 * MusicXML 4.0, glyphes SVG et pitches MIDI GM (canal 10). Module pur (0 dépendance React/DOM).
 */
import {
  SINGLE_LINE_POS,
  ALFAIA_INSTRUMENT_IDS,
  CAIXA_INSTRUMENT_IDS,
  DEFAULT_MIDI_BY_INSTRUMENT,
  applyLeftHandedSymbol,
  isTrackPalmasOnly,
  getPercussionStaffSpec,
} from './percussionInstrumentConfig.js';
import {
  createPercussionStrokeDescriptor,
  resolveTimbalStroke,
  resolveBellShakerStroke,
} from './percussionStrokeFamilies.js';
import {
  resolveApitoStroke,
  resolveBarulhoStroke,
} from './percussionSustainStrokeHelper.js';

export {
  SINGLE_LINE_POS,
  ALFAIA_INSTRUMENT_IDS,
  CAIXA_INSTRUMENT_IDS,
  DEFAULT_MIDI_BY_INSTRUMENT,
  applyLeftHandedSymbol,
  isTrackPalmasOnly,
  getPercussionStaffSpec,
};

const { ABOVE, ON, BELOW } = SINGLE_LINE_POS;

function resolveAlfaiaStroke(base) {
  const { symbol, upper, isUpper, isLoud, isQuiet } = base;
  if (upper === 'D') {
    return createPercussionStrokeDescriptor(base, ABOVE, {
      accent: isUpper && !isQuiet && isLoud, ghost: !isUpper || isQuiet, handLabel: 'D', techniqueId: isUpper ? 'alfaia_dominant' : 'alfaia_dominant_ghost',
    });
  }
  if (upper === 'E') {
    return createPercussionStrokeDescriptor(base, BELOW, {
      accent: isUpper && !isQuiet && isLoud, ghost: !isUpper || isQuiet, handLabel: 'E', techniqueId: isUpper ? 'alfaia_macaneta' : 'alfaia_macaneta_ghost',
    });
  }
  if (upper === 'A') {
    return createPercussionStrokeDescriptor(base, BELOW, {
      notehead: 'slash', accent: isLoud, techniqueId: 'alfaia_abafado',
    });
  }
  if (upper === 'I') {
    return createPercussionStrokeDescriptor(base, BELOW, {
      notehead: 'slashed', accent: isLoud, midiPitch: 37, techniqueId: 'alfaia_bacalhau',
    });
  }
  if (upper === 'X') {
    return createPercussionStrokeDescriptor(base, ON, {
      notehead: 'x', accent: isLoud, midiPitch: 37, techniqueId: 'aro',
    });
  }
  if (upper === 'C') {
    return createPercussionStrokeDescriptor(base, ABOVE, {
      notehead: 'circle-x', accent: isLoud, midiPitch: 75, techniqueId: 'clic',
    });
  }
  return createPercussionStrokeDescriptor(base, ABOVE, {
    accent: !isQuiet && isLoud, ghost: isQuiet, techniqueId: `alfaia_${symbol}`,
  });
}

function resolveCaixaStroke(base) {
  const { symbol, upper, isUpper, isLoud, isQuiet } = base;
  if (symbol === 'D') return createPercussionStrokeDescriptor(base, ABOVE, { accent: !isQuiet && isLoud, ghost: isQuiet, handLabel: 'D', techniqueId: 'caixa_right' });
  if (symbol === 'd') return createPercussionStrokeDescriptor(base, ABOVE, { ghost: true, handLabel: 'D', techniqueId: 'caixa_ghost_right' });
  if (symbol === 'E') return createPercussionStrokeDescriptor(base, BELOW, { accent: !isQuiet && isLoud, ghost: isQuiet, handLabel: 'E', techniqueId: 'caixa_left' });
  if (symbol === 'e') return createPercussionStrokeDescriptor(base, BELOW, { ghost: true, handLabel: 'E', techniqueId: 'caixa_ghost_left' });
  // Sur A/a, R/r, F/f, la casse code strictement la MAIN (MAJ=F4 droite, min=D4 gauche), jamais une ghost note
  if (upper === 'A') {
    return createPercussionStrokeDescriptor(base, isUpper ? ABOVE : BELOW, {
      notehead: 'slashed', accent: isLoud, handLabel: isUpper ? 'D' : 'E', midiPitch: 37, techniqueId: 'caixa_rimshot',
    });
  }
  if (upper === 'F') {
    const gracePos = isUpper ? BELOW : ABOVE;
    return createPercussionStrokeDescriptor(base, isUpper ? ABOVE : BELOW, {
      hasGraceFlam: true, graceDisplayStep: gracePos.displayStep, graceDisplayOctave: gracePos.displayOctave, accent: !isQuiet && isLoud, ghost: isQuiet, handLabel: isUpper ? 'D' : 'E', techniqueId: 'caixa_fla',
    });
  }
  if (upper === 'R') {
    return createPercussionStrokeDescriptor(base, isUpper ? ABOVE : BELOW, {
      tremoloMarks: 3, accent: !isQuiet && isLoud, ghost: isQuiet, handLabel: isUpper ? 'D' : 'E', techniqueId: 'caixa_rufada',
    });
  }
  if (upper === 'X') return createPercussionStrokeDescriptor(base, ON, { notehead: 'x', accent: isLoud, midiPitch: 37, techniqueId: 'aro' });
  if (upper === 'C') return createPercussionStrokeDescriptor(base, ABOVE, { notehead: 'circle-x', accent: isLoud, midiPitch: 75, techniqueId: 'clic' });
  return createPercussionStrokeDescriptor(base, ABOVE, { accent: !isQuiet && isLoud, ghost: isQuiet, techniqueId: 'caixa_right' });
}

/**
 * Résout une frappe Sequenciador vers sa représentation solfégique MusicXML 4.0, SVG & MIDI GM canonique.
 */
export function resolvePercussionStroke(instrumentId, rawSymbol, options = {}) {
  const { volume = 70, isLeftHanded = false, isPalmasOnly = false } = options;
  const symbol = applyLeftHandedSymbol(instrumentId, rawSymbol, isLeftHanded);
  const vol = Number.isFinite(Number(volume)) ? Number(volume) : 70;
  const base = {
    symbol,
    upper: symbol.toUpperCase(),
    isUpper: symbol !== symbol.toLowerCase(),
    isLoud: vol > 85,
    isQuiet: vol < 50,
    isLeftHanded: Boolean(isLeftHanded),
    defaultMidi: DEFAULT_MIDI_BY_INSTRUMENT[instrumentId] ?? 38,
  };

  if (instrumentId === 'apito') return resolveApitoStroke(base);
  if (symbol === 'B' || symbol === 'b' || symbol === '/' || symbol === '.') {
    return resolveBarulhoStroke(base, instrumentId === 'timbal' && !isPalmasOnly);
  }
  if (ALFAIA_INSTRUMENT_IDS.has(instrumentId)) return resolveAlfaiaStroke(base);
  if (CAIXA_INSTRUMENT_IDS.has(instrumentId)) return resolveCaixaStroke(base);
  if (instrumentId === 'timbal') return resolveTimbalStroke(base, isPalmasOnly);
  return resolveBellShakerStroke(instrumentId, base);
}
