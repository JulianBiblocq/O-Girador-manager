/**
 * Tables de résolution des frappes pour les familles Timbal (5 lignes / auto-bascule Palmas),
 * Gonguê, Agbê et Mineiro selon la nomenclature définitive SVG & MuseScore 4.
 * Module pur appelé par `percussionStrokeTable.js`.
 */
import { SINGLE_LINE_POS } from './percussionInstrumentConfig.js';

const { ABOVE, ON, BELOW } = SINGLE_LINE_POS;

/**
 * Fabrique canonique d'un descripteur de frappe percussive MusicXML 4.0 & SVG.
 */
export function createPercussionStrokeDescriptor(base, pos, extra = {}) {
  return {
    displayStep: pos.displayStep,
    displayOctave: pos.displayOctave,
    lineOffset: pos.lineOffset ?? 0,
    notehead: 'normal',
    noteheadFilled: null,
    svgNotehead: null,
    svgFilled: null,
    accent: false,
    ghost: false,
    msCue: null,
    staccato: false,
    hasGraceFlam: false,
    graceDisplayStep: null,
    graceDisplayOctave: null,
    tremoloMarks: 0,
    isBarulho: false,
    sustainKind: null,
    sustainRole: null,
    wedge: null,
    handLabel: null,
    handSymbol: null,
    handLyric: null,
    capQuarterDuration: false,
    midiPitch: base.defaultMidi,
    techniqueId: 'generic',
    symbol: base.symbol,
    ...extra,
  };
}

/**
 * Résout une frappe Timbal (5 lignes `F4/A4/B4/F5/G5` + symboles de main `□`/`•`,
 * ou auto-bascule Palmas 1 ligne en `⊗` sur `F4` si piste `C/c` seule).
 */
export function resolveTimbalStroke(base, isPalmasOnly) {
  const { upper, isUpper, isLoud, isQuiet, isLeftHanded } = base;
  if (upper === 'C') {
    if (isPalmasOnly) {
      return createPercussionStrokeDescriptor(base, ABOVE, {
        notehead: 'circle-x', accent: isLoud, midiPitch: 39, techniqueId: 'palmas_clap',
      });
    }
    return createPercussionStrokeDescriptor(base, { displayStep: 'G', displayOctave: 5, lineOffset: 5 }, {
      notehead: 'circle-x', accent: isLoud, midiPitch: 39, techniqueId: 'timbal_clap',
    });
  }

  const isRightHand = isLeftHanded ? !isUpper : isUpper;
  const handProps = {
    handLabel: isRightHand ? 'D' : 'E',
    handSymbol: isRightHand ? 'square' : 'dot',
    handLyric: isRightHand ? '□' : '•',
  };

  if (upper === 'G') {
    return createPercussionStrokeDescriptor(base, { displayStep: 'F', displayOctave: 4, lineOffset: -3 }, {
      accent: !isQuiet && isLoud, ghost: isQuiet, ...handProps, midiPitch: 64, techniqueId: 'timbal_basse',
    });
  }
  if (upper === 'D') {
    return createPercussionStrokeDescriptor(base, { displayStep: 'A', displayOctave: 4, lineOffset: -1 }, {
      ghost: true, ...handProps, midiPitch: 63, techniqueId: 'timbal_doigts',
    });
  }
  if (upper === 'P') {
    return createPercussionStrokeDescriptor(base, { displayStep: 'B', displayOctave: 4, lineOffset: 0 }, {
      notehead: 'slash', accent: isLoud, ...handProps, midiPitch: 62, techniqueId: 'timbal_preso',
    });
  }
  if (upper === 'F') {
    return createPercussionStrokeDescriptor(base, { displayStep: 'B', displayOctave: 4, lineOffset: 0 }, {
      hasGraceFlam: true, graceDisplayStep: 'B', graceDisplayOctave: 4, accent: !isQuiet && isLoud, ghost: isQuiet, ...handProps, midiPitch: 63, techniqueId: 'timbal_fla_aberto',
    });
  }
  if (upper === 'S') {
    return createPercussionStrokeDescriptor(base, { displayStep: 'F', displayOctave: 5, lineOffset: 4 }, {
      notehead: 'diamond', noteheadFilled: true, accent: isLoud, ...handProps, midiPitch: 62, techniqueId: 'timbal_slap_ferme',
    });
  }
  if (upper === 'T') {
    return createPercussionStrokeDescriptor(base, { displayStep: 'F', displayOctave: 5, lineOffset: 4 }, {
      notehead: 'slashed', accent: isLoud, ...handProps, midiPitch: 62, techniqueId: 'timbal_slap_ouvert',
    });
  }
  if (upper === 'V') {
    return createPercussionStrokeDescriptor(base, { displayStep: 'F', displayOctave: 5, lineOffset: 4 }, {
      hasGraceFlam: true, graceDisplayStep: 'F', graceDisplayOctave: 5, accent: !isQuiet && isLoud, ghost: isQuiet, ...handProps, midiPitch: 62, techniqueId: 'timbal_fla_slap',
    });
  }
  return createPercussionStrokeDescriptor(base, { displayStep: 'B', displayOctave: 4, lineOffset: 0 }, {
    accent: !isQuiet && isLoud, ghost: isQuiet, ...handProps, midiPitch: 63, techniqueId: 'timbal_aberto',
  });
}

/**
 * Résout une frappe Gonguê, Agbê (SVG `◀/◁/▶/▷/▲/▼` & MS-Agbê 3) ou Mineiro (portée 1 ligne, hampes haut).
 */
export function resolveBellShakerStroke(instrumentId, base) {
  const { upper, isUpper, isLoud, isQuiet } = base;
  if (instrumentId === 'gongue') {
    if (upper === 'G') {
      return createPercussionStrokeDescriptor(base, BELOW, {
        accent: isUpper && !isQuiet && isLoud, ghost: !isUpper || isQuiet, midiPitch: 68, techniqueId: isUpper ? 'gongue_grave' : 'gongue_grave_ghost',
      });
    }
    if (upper === 'A') {
      return createPercussionStrokeDescriptor(base, ABOVE, {
        accent: isUpper && !isQuiet && isLoud, ghost: !isUpper || isQuiet, midiPitch: 67, techniqueId: isUpper ? 'gongue_aigu' : 'gongue_aigu_ghost',
      });
    }
    return createPercussionStrokeDescriptor(base, ON, {
      notehead: 'slash', accent: isLoud, midiPitch: 68, techniqueId: 'gongue_mute',
    });
  }

  if (instrumentId === 'agbe') {
    if (upper === 'E') {
      return createPercussionStrokeDescriptor(base, { displayStep: 'D', displayOctave: 4, lineOffset: 0 }, {
        notehead: 'normal', msCue: !isUpper || isQuiet, svgNotehead: 'tri-left', svgFilled: isUpper, accent: isUpper && isLoud, capQuarterDuration: true, midiPitch: 69, techniqueId: isUpper ? 'agbe_basse' : 'agbe_basse_soft',
      });
    }
    if (upper === 'D') {
      return createPercussionStrokeDescriptor(base, { displayStep: 'F', displayOctave: 4, lineOffset: 0 }, {
        notehead: 'normal', msCue: !isUpper || isQuiet, svgNotehead: 'tri-right', svgFilled: isUpper, accent: isUpper && isLoud, capQuarterDuration: true, midiPitch: 69, techniqueId: isUpper ? 'agbe_retour' : 'agbe_retour_soft',
      });
    }
    if (upper === 'S') {
      return createPercussionStrokeDescriptor(base, ABOVE, {
        notehead: 'triangle', noteheadFilled: true, accent: isLoud, capQuarterDuration: true, midiPitch: 70, techniqueId: 'agbe_salto',
      });
    }
    return createPercussionStrokeDescriptor(base, BELOW, {
      notehead: 'inverted triangle', noteheadFilled: true, accent: isLoud, capQuarterDuration: true, midiPitch: 69, techniqueId: 'agbe_volta',
    });
  }

  if (upper === 'P') {
    return createPercussionStrokeDescriptor(base, ABOVE, {
      notehead: 'triangle', noteheadFilled: isUpper, accent: isUpper && isLoud, capQuarterDuration: true, midiPitch: 82, techniqueId: isUpper ? 'mineiro_pousser' : 'mineiro_pousser_soft',
    });
  }
  if (upper === 'L') {
    return createPercussionStrokeDescriptor(base, ON, {
      notehead: 'diamond', noteheadFilled: true, svgNotehead: 'tri-left', svgFilled: true, accent: isLoud, capQuarterDuration: true, midiPitch: 82, techniqueId: 'mineiro_lateral',
    });
  }
  return createPercussionStrokeDescriptor(base, BELOW, {
    notehead: 'inverted triangle', noteheadFilled: isUpper, accent: isUpper && isLoud, capQuarterDuration: true, midiPitch: 82, techniqueId: isUpper ? 'mineiro_tirer' : 'mineiro_tirer_soft',
  });
}
