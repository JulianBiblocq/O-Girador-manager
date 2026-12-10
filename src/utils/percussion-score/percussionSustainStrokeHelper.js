/**
 * Résolution des frappes soutenues : Apito (sifflet court/tenu) et cycle Barulho (`B -> b -> / -> .`).
 * Module pur appelé par `percussionStrokeTable.js`.
 */
import { SINGLE_LINE_POS } from './percussionInstrumentConfig.js';
import { createPercussionStrokeDescriptor } from './percussionStrokeFamilies.js';

const { ON } = SINGLE_LINE_POS;

/**
 * Résout une frappe Apito (`C` court plafonné à la noire, `L/l///` tenus avec soufflets, `.` arrêt).
 */
export function resolveApitoStroke(base) {
  const { symbol, isLoud, isQuiet } = base;
  if (symbol === 'L') {
    return createPercussionStrokeDescriptor(base, ON, {
      sustainKind: 'apito', sustainRole: 'start', midiPitch: 72, techniqueId: 'apito_long',
    });
  }
  if (symbol === 'l') {
    return createPercussionStrokeDescriptor(base, ON, {
      sustainKind: 'apito', sustainRole: 'crescendo', wedge: 'crescendo', midiPitch: 72, techniqueId: 'apito_long',
    });
  }
  if (symbol === '/') {
    return createPercussionStrokeDescriptor(base, ON, {
      sustainKind: 'apito', sustainRole: 'diminuendo', wedge: 'diminuendo', midiPitch: 72, techniqueId: 'apito_long',
    });
  }
  if (symbol === '.') {
    return createPercussionStrokeDescriptor(base, ON, {
      sustainKind: 'apito', sustainRole: 'stop', staccato: true, midiPitch: 72, techniqueId: 'apito_stop',
    });
  }
  return createPercussionStrokeDescriptor(base, ON, {
    accent: !isQuiet && isLoud, ghost: isQuiet, capQuarterDuration: true, midiPitch: 71, techniqueId: 'apito_short',
  });
}

/**
 * Résout un symbole du cycle Barulho (`B -> b -> / -> .`) sur portée 1 ligne (`E4`) ou Timbal (`B4`).
 */
export function resolveBarulhoStroke(base, isFiveLineTimbal) {
  const pos = isFiveLineTimbal ? { displayStep: 'B', displayOctave: 4, lineOffset: 0 } : ON;
  const { symbol } = base;
  if (symbol === 'B') {
    return createPercussionStrokeDescriptor(base, pos, {
      tremoloMarks: 3, isBarulho: true, sustainKind: 'barulho', sustainRole: 'start', techniqueId: 'barulho',
    });
  }
  if (symbol === 'b') {
    return createPercussionStrokeDescriptor(base, pos, {
      tremoloMarks: 3, isBarulho: true, sustainKind: 'barulho', sustainRole: 'crescendo', wedge: 'crescendo', techniqueId: 'barulho',
    });
  }
  if (symbol === '/') {
    return createPercussionStrokeDescriptor(base, pos, {
      tremoloMarks: 3, isBarulho: true, sustainKind: 'barulho', sustainRole: 'diminuendo', wedge: 'diminuendo', techniqueId: 'barulho',
    });
  }
  return createPercussionStrokeDescriptor(base, pos, {
    tremoloMarks: 0, isBarulho: true, sustainKind: 'barulho', sustainRole: 'stop', staccato: true, techniqueId: 'barulho_stop',
  });
}
