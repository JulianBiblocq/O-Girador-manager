/**
 * Empreintes déterministes de mesures (par pupitre et globales multi-pupitres)
 * et détection des frontières musicales pour le compresseur solfégique `scoreRepeatCompressor.js`.
 */

/**
 * Calcule une empreinte canonique d'une mesure sur une portée donnée (notes, silences, paroles).
 */
export function fingerprintPartMeasure(part, measure) {
  if (!measure) return 'EMPTY';
  if (part.kind === 'vocal') {
    const figs = measure.figures || [];
    if (figs.length === 0 || figs.every((f) => f.isRest)) return 'REST';
    return figs
      .map((f) =>
        f.isRest
          ? `R:${f.durationDiv ?? f.divisions144}`
          : `N:${f.pitch?.midi ?? 0}:${f.durationDiv ?? f.divisions144}:${f.lyricText || ''}:${f.isMelisma ? '_' : ''}`
      )
      .join('|');
  }

  const notes = measure.notes || [];
  if (notes.length === 0 || notes.every((n) => n.isRest)) return 'REST';
  return notes
    .map((n) =>
      n.isRest
        ? `R:${n.durationDiv}`
        : [
            n.symbol || '',
            n.displayStep,
            n.displayOctave,
            n.notehead,
            n.noteheadFilled === false ? 'o' : '',
            n.durationDiv,
            n.ghost ? 'g' : '',
            n.accent ? 'a' : '',
            n.hasGraceFlam ? 'f' : '',
            n.tremoloMarks || 0,
            n.handSymbol || '',
            n.tieStart ? 'ts' : '',
            n.tieStop ? 'te' : '',
            n.wedgeStart || '',
          ].join(':')
    )
    .join('|');
}

/**
 * Calcule l'empreinte globale multi-pupitres d'une mesure (métrique, BPM, signaux, section et tous les pupitres).
 */
export function fingerprintGlobalMeasure(parts, metaMeasure, mIdx) {
  const header = [
    metaMeasure.timeSig || `${metaMeasure.beats}/${metaMeasure.beatType}`,
    metaMeasure.bpm || 0,
    metaMeasure.sectionName || '',
    (metaMeasure.signals || []).map((s) => s.signalId || s.name).join(','),
    (metaMeasure.chords || []).map((c) => `${c.beat}:${c.symbol}`).join(','),
  ].join('#');
  const bodies = parts.map((p) => `${p.id}=${fingerprintPartMeasure(p, p.measures[mIdx])}`).join(';');
  return `${header}||${bodies}`;
}

/**
 * Indique si une frontière musicale empêche de relier la mesure `mIdx` à la précédente via `%` ou `//`.
 */
export function breaksRepeatSegment(metaMeasure, prevMeta) {
  if (!metaMeasure || metaMeasure.isPickup) return true;
  if (!prevMeta || prevMeta.isPickup) return true;
  if (metaMeasure.timeSig !== prevMeta.timeSig) return true;
  if (metaMeasure.bpm !== prevMeta.bpm) return true;
  if (metaMeasure.sectionName) return true;
  if (Array.isArray(metaMeasure.signals) && metaMeasure.signals.length > 0) return true;
  if (metaMeasure.repeatStart || prevMeta.repeatEnd) return true;
  if (metaMeasure.ending?.type === 'start' || prevMeta.ending?.type === 'stop') return true;
  return false;
}

/**
 * Découpe la séquence des mesures en segments contigus sûrs pour la compression `%` / `//`.
 */
export function splitIntoRepeatSegments(measureMetas = []) {
  const segments = [];
  let segStart = -1;

  for (let i = 0; i < measureMetas.length; i++) {
    const cur = measureMetas[i];
    if (cur.isPickup) {
      if (segStart !== -1) {
        segments.push([segStart, i - 1]);
        segStart = -1;
      }
      continue;
    }
    if (segStart === -1) {
      segStart = i;
    } else if (breaksRepeatSegment(cur, measureMetas[i - 1])) {
      segments.push([segStart, i - 1]);
      segStart = i;
    }
  }
  if (segStart !== -1) segments.push([segStart, measureMetas.length - 1]);
  return segments;
}
