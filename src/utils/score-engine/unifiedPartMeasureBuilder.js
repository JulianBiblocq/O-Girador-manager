/**
 * Construction des métadonnées alignées par mesure et des portées vocales & percussives
 * en base canonique `DIVISIONS = 144` pour `unifiedScoreModelBuilder.js`.
 */
import { getMeasureGeometry } from '../sequencer-decoder/sequencerBarGeometry.js';
import { quantizeMeasureStepsToFigures } from '../vocal-score/rhythmQuantizerToFigures.js';
import { resolveWholeMeasureRestFigure } from '../vocal-score/compoundMeterVocalHelper.js';
import { quantizePercussionMeasure } from '../percussion-score/percussionRhythmQuantizer.js';
import { finalizePercussionSustainState } from '../percussion-score/percussionSustainHelper.js';
import {
  resolvePercussionMeasureSourceIndex,
  extractPercussionPickupEvents,
  buildMeasureSignalsMap,
  buildMeasureSectionsMap,
} from './unifiedTimelineAligner.js';

/**
 * Construit le tableau `measureMetas` synchronisant anacrouse M0, pauses Baque,
 * signatures, BPM, sections et Signes du Mestre sur toute la durée du morceau.
 */
export function buildAlignedMeasureMetas({
  vocalModel,
  decoded,
  piece,
  baseBpm,
  baseTimeSig,
  hasPercussion,
}) {
  const hasPickup = Boolean(vocalModel?.measures?.[0]?.isPickup);
  const vocalMain = vocalModel ? (hasPickup ? vocalModel.measures.slice(1) : vocalModel.measures) : [];
  const percMain = hasPercussion ? (decoded?.measures || []) : [];
  const totalMain = Math.max(vocalMain.length, percMain.length);
  const signalsMap = buildMeasureSignalsMap(piece, decoded);
  const sectionsMap = buildMeasureSectionsMap(decoded);

  const measureMetas = [];
  if (hasPickup) {
    const v0 = vocalModel.measures[0];
    measureMetas.push({
      measureNumber: 0,
      mainIndex: -1,
      isPickup: true,
      timeSig: baseTimeSig,
      beats: vocalModel.beatsPerMeasure,
      beatType: vocalModel.beatType,
      measureDivisions: v0.measureDivisions144,
      bpm: baseBpm,
      isBaquePause: false,
      pauseLabel: '',
      isUnison: Boolean(v0.isUnison),
      chords: [],
      sectionName: null,
      signals: signalsMap.get(0) || [],
    });
  }

  for (let k = 0; k < totalMain; k++) {
    const vMeas = vocalMain[k] || null;
    const pMeas = percMain[k] || null;
    const rawSig = (!vocalModel || !vMeas) && pMeas?.timeSig ? pMeas.timeSig : baseTimeSig;
    const geom = getMeasureGeometry(rawSig);
    measureMetas.push({
      measureNumber: k + 1,
      mainIndex: k,
      isPickup: false,
      timeSig: geom.timeSig,
      beats: geom.numerator,
      beatType: geom.denominator,
      measureDivisions: geom.measureDivisions,
      bpm: pMeas?.bpm || baseBpm,
      bpmTransition: pMeas?.bpmTransition || null,
      isBaquePause: Boolean(vMeas?.isBaquePause),
      pauseLabel: vMeas?.pauseLabel || '',
      isUnison: Boolean(vMeas?.isUnison),
      chords: vMeas?.chords || [],
      sectionName: sectionsMap.get(k) || null,
      signals: signalsMap.get(k + 1) || [],
    });
  }

  return { measureMetas, hasPickup };
}

/**
 * Construit les mesures quantifiées (base `144`) d'une portée vocale (`puxador` ou `coro`).
 */
export function buildVocalPartMeasures({ vocalMeasures, hasPickup, measureMetas, keyFifths, clef, role }) {
  const mainVocal = hasPickup ? vocalMeasures.slice(1) : vocalMeasures;
  return measureMetas.map((meta) => {
    const vMeas = meta.isPickup ? vocalMeasures[0] : mainVocal[meta.mainIndex];
    if (vMeas) {
      const steps = role === 'puxador' ? vMeas.puxSteps : vMeas.corSteps;
      const rhythmOnly = Boolean(role === 'puxador' ? vMeas.puxRhythmOnly : vMeas.corRhythmOnly);
      const figs = quantizeMeasureStepsToFigures(steps, vMeas.beatsCount, keyFifths, clef, rhythmOnly, {
        beatType: meta.beatType,
        stepsPerUnit: vMeas.stepsPerUnit,
        isPickup: meta.isPickup,
      }).map((f) => ({
        ...f,
        isWholeMeasureRest: meta.isPickup ? false : Boolean(f.isWholeMeasureRest),
        durationDiv: Math.round(f.divisions144 ?? f.divisions12 * 12),
      }));
      return { measureNumber: meta.measureNumber, isPickup: meta.isPickup, figures: figs };
    }

    const restSpec = resolveWholeMeasureRestFigure(meta.beats, meta.beatType);
    return {
      measureNumber: meta.measureNumber,
      isPickup: false,
      figures: [
        {
          isRest: true,
          isWholeMeasureRest: true,
          ...restSpec,
          durationDiv: meta.measureDivisions,
          beatIndex: 0,
          beamGroupId: null,
        },
      ],
    };
  });
}

/**
 * Construit les mesures quantifiées (base `144`) d'une portée percussive alignée sur `measureMetas`.
 */
export function buildPercussionPartMeasures({ pupitre, measureMetas, decodedPreset, isLeftHanded, preRollEnabled }) {
  const percMeasures = decodedPreset?.measures || [];
  const sustainState = { kind: null, wedge: null, lastNote: null };
  const out = [];

  for (const meta of measureMetas) {
    const geom = getMeasureGeometry(meta.timeSig);
    if (meta.isPickup) {
      const pickupEvents = extractPercussionPickupEvents(pupitre, meta.measureDivisions, geom, preRollEnabled);
      const notes = quantizePercussionMeasure(pickupEvents, geom, pupitre.instrumentId, {
        isLeftHanded,
        isPalmasOnly: pupitre.isPalmasOnly,
        isPickup: true,
        pickupDivisions: meta.measureDivisions,
        sustainState,
      });
      out.push({ measureNumber: 0, isPickup: true, notes });
      continue;
    }

    const srcIdx = resolvePercussionMeasureSourceIndex(meta.mainIndex, percMeasures.length, decodedPreset);
    const bar = srcIdx >= 0 ? percMeasures[srcIdx]?.trackBars?.[pupitre.trackId] : null;
    const notes = quantizePercussionMeasure(bar?.events || [], geom, pupitre.instrumentId, {
      isLeftHanded,
      isPalmasOnly: pupitre.isPalmasOnly,
      isPickup: false,
      beatResolutions: bar?.beatResolutions || null,
      sustainState,
    });
    out.push({ measureNumber: meta.measureNumber, isPickup: false, notes });
  }

  finalizePercussionSustainState(sustainState);
  return out;
}
