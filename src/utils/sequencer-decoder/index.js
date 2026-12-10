/**
 * Façade canonique du décodeur Sequenciador (`sequencer-decoder`) pour Organizador.
 * Module pur (0 dépendance React/DOM) aligné sur `/presets/{presetId}`.
 */
import { migrateSequencerPreset } from './sequencerVersionMigrator.js';
import {
  DIVISIONS_PER_QUARTER,
  DIVISIONS_PER_TICK,
  expandSequencerTimeline
} from './sequencerTimelineExpander.js';
import {
  resolveSequencerSignalsFromPreset,
  resolveAlfaiaEquipment,
  extractSequencerStructure
} from './sequencerSignalsAndEquipment.js';

export { CANONICAL_INSTRUMENTS } from './sequencerVersionMigrator.js';
export { DIVISIONS_PER_QUARTER, DIVISIONS_PER_TICK };
export { resolveSequencerSignalsFromPreset, resolveAlfaiaEquipment, extractSequencerStructure };

/**
 * Décode intégralement un document preset ou un `parsedData` Sequenciador
 * pour le graveur multi-pupitres, la détection percussive et les Signes du Mestre.
 */
export function decodeSequencerPresetForScore(presetDocOrParsedData, { signalsCatalog = [] } = {}) {
  const parsedData = presetDocOrParsedData?.parsedData || presetDocOrParsedData || null;
  if (!parsedData || typeof parsedData !== 'object') {
    return {
      version: 3,
      metadata: {},
      totalMeasures: 0,
      divisionsPerQuarter: DIVISIONS_PER_QUARTER,
      divisionsPerTick: DIVISIONS_PER_TICK,
      baseBpm: 120,
      baseTimeSig: '4/4',
      tracks: [],
      measures: [],
      signals: [],
      alfaiaEquipment: { global: 'macaneta', byRole: { marcante: null, meiao: null, repique: null }, byTrackId: {}, hasBacalhau: false, hasFina: false },
      songSections: [],
      songMarkers: [],
      loopRegion: { isLoopRegionActive: false, loopStartMeasure: null, loopEndMeasure: null, loopMode: null },
      hasPercussionScore: false
    };
  }

  const migrated = migrateSequencerPreset(presetDocOrParsedData);
  const timeline = expandSequencerTimeline(migrated, parsedData);
  const signals = resolveSequencerSignalsFromPreset(parsedData, signalsCatalog);
  const alfaiaEquipment = resolveAlfaiaEquipment(presetDocOrParsedData, timeline);
  const structure = extractSequencerStructure(parsedData);

  return {
    version: migrated.version,
    metadata: migrated.metadata,
    ...timeline,
    signals,
    alfaiaEquipment,
    ...structure,
    hasPercussionScore: Boolean(timeline.hasPercussionHits)
  };
}

/**
 * Indique si un preset Sequenciador contient au moins une piste percussive avec des frappes actives.
 */
export function hasActivePercussionInPreset(presetDocOrParsedData) {
  if (!presetDocOrParsedData) return false;
  return decodeSequencerPresetForScore(presetDocOrParsedData).hasPercussionScore;
}
