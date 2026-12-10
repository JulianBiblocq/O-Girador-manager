/**
 * Assemblage des objets `<part>` vocaux (`Puxador`, `Coro`) et percussifs (1 ligne / 5 lignes)
 * à partir des pupitres sélectionnés et des métadonnées alignées `measureMetas`.
 */
import { getPercussionStaffSpec } from '../percussion-score/percussionInstrumentConfig.js';
import {
  buildVocalPartMeasures,
  buildPercussionPartMeasures,
} from './unifiedPartMeasureBuilder.js';

/**
 * Construit le tableau ordonné `parts[]` (`P1..Pn`) : voix chorales en tête, puis percussions.
 */
export function assembleUnifiedScoreParts({
  vocalModel,
  percPupitres,
  hasPickup,
  measureMetas,
  decoded,
  isLeftHanded = false,
  preRollEnabled = false,
}) {
  const parts = [];
  let partSeq = 1;

  if (vocalModel) {
    const vocalConfigs = [
      { role: 'puxador', displayName: 'Puxador', abbreviation: 'Pux.', clef: vocalModel.puxClef },
      { role: 'coro', displayName: 'Coro', abbreviation: 'Cor.', clef: vocalModel.corClef },
    ];
    for (const cfg of vocalConfigs) {
      const measures = buildVocalPartMeasures({
        vocalMeasures: vocalModel.measures,
        hasPickup,
        measureMetas,
        keyFifths: vocalModel.keySig.fifths,
        clef: cfg.clef,
        role: cfg.role,
      });
      const soundingFigs = measures.flatMap((m) => m.figures || []).filter((f) => !f.isRest);
      const isRhythmFallbackOnly = Boolean(
        vocalModel.isRhythmFallbackOnly ||
          (soundingFigs.length > 0 && soundingFigs.every((f) => Boolean(f.isRhythmOnly) || !f.pitch))
      );
      parts.push({
        id: `P${partSeq++}`,
        kind: 'vocal',
        role: cfg.role,
        displayName: cfg.displayName,
        abbreviation: cfg.abbreviation,
        clef: cfg.clef,
        keySig: vocalModel.keySig,
        isRhythmFallbackOnly,
        measures,
      });
    }
  }

  for (const pup of percPupitres) {
    const spec = getPercussionStaffSpec(pup.instrumentId, { isPalmasOnly: pup.isPalmasOnly });
    parts.push({
      id: `P${partSeq++}`,
      kind: 'percussion',
      trackId: pup.trackId,
      instrumentId: pup.instrumentId,
      displayName: pup.displayName,
      abbreviation: spec.abbreviation,
      staffLines: spec.staffLines,
      defaultStem: spec.defaultStem,
      isPalmasMode: spec.isPalmasMode,
      isUnisonGroup: Boolean(pup.isUnisonGroup),
      measures: buildPercussionPartMeasures({
        pupitre: pup,
        measureMetas,
        decodedPreset: decoded,
        isLeftHanded,
        preRollEnabled,
      }),
    });
  }

  return parts;
}
