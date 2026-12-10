/**
 * Suite de tests unitaires — Lot 1 / 3 : Protocole Boy-Scout, Décodeur Canonique Sequenciador
 * (`src/utils/sequencer-decoder/`) et activation `Partition` sur les morceaux instrumentaux.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  normalizeString,
  findMatchingPreset,
  buildResolutionDictionaries,
  resolvePieceLiveTechnicalData
} from '../src/utils/repertoireMatcher.js';
import {
  isTestOrE2ESequence,
  processSequencerDoc,
  buildSortedSequencerCatalog
} from '../src/utils/sequencerDocProcessor.js';
import { parseSequencerJson, detectAlfaiaSticks } from '../src/utils/sequencerParser.js';
import {
  COMFORT_OPTIONS,
  normalizeComfortLevel,
  getComfortOption,
  computePieceResourceSummary
} from '../src/utils/repertoirePupitreUtils.js';
import {
  CANONICAL_INSTRUMENTS,
  DIVISIONS_PER_QUARTER,
  DIVISIONS_PER_TICK,
  decodeSequencerPresetForScore,
  resolveSequencerSignalsFromPreset,
  resolveAlfaiaEquipment
} from '../src/utils/sequencer-decoder/index.js';
import {
  migrateSequencerPreset,
  normalizeScaleArray
} from '../src/utils/sequencer-decoder/sequencerVersionMigrator.js';
import { getMeasureGeometry } from '../src/utils/sequencer-decoder/sequencerTimelineExpander.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

console.log('🧪 Démarrage des tests Lot 1 : Décodeur Canonique Sequenciador & Branchements...');

// 1. Catalogue 13 instruments, migration v<3, circles[] et normalisation volumes/decays
assert.equal(CANONICAL_INSTRUMENTS.length, 13);
assert.equal(CANONICAL_INSTRUMENTS[0].id, 'marcante');
assert.equal(CANONICAL_INSTRUMENTS[4].id, 'tarol');
assert.equal(CANONICAL_INSTRUMENTS[5].id, 'gongue');
assert.equal(CANONICAL_INSTRUMENTS[9].family, 'apito');
assert.equal(CANONICAL_INSTRUMENTS[10].family, 'voice');
assert.equal(CANONICAL_INSTRUMENTS[12].id, 'toada');

const legacyV2 = migrateSequencerPreset({
  version: 2,
  bpm: 108,
  circles: [
    {
      id: 'c1',
      instrumentIdx: 4, // legacy 4 -> gongue (5) en v3
      customName: 'Cloche Principale',
      activeSteps: ['A', 0, ['G', 'a'], 0],
      stepVolumes: [0.8, 0, [0.9, 0.4], 0],
      stepDecays: [1, 0, [0.5, 0.25], 0]
    },
    {
      id: 'c2',
      instrumentIdx: 9, // legacy 9 -> puxador (10) en v3
      activeSteps: ['C4', 0, 0, 0]
    }
  ]
});
assert.equal(legacyV2.rawTracks[0].instrumentId, 'gongue');
assert.equal(legacyV2.rawTracks[0].displayName, 'Cloche Principale');
assert.deepEqual(legacyV2.rawTracks[0].patterns[0].volumes, [80, 0, [90, 40], 0]);
assert.deepEqual(legacyV2.rawTracks[0].patterns[0].decays, [100, 0, [50, 25], 0]);
assert.equal(legacyV2.rawTracks[1].instrumentId, 'puxador');
assert.equal(legacyV2.rawTracks[1].defaultDecay, 10);
assert.deepEqual(normalizeScaleArray([70, [100, 50]], 70, false), [70, [100, 50]]);
console.log('  ✅ [1/6] Migration v<3, circles[] et normalisation volumes/decays validés.');

// 2. Géométrie rythmique canonique (144/noire, binaire vs composé, multi-mesures, pas scindés)
assert.equal(DIVISIONS_PER_QUARTER, 144);
assert.equal(DIVISIONS_PER_TICK, 6);
const geom44 = getMeasureGeometry('4/4');
assert.equal(geom44.ticksPerBeat, 24);
assert.equal(geom44.divisionsPerBeat, 144);
assert.equal(geom44.defaultSubdivisions, 4);
assert.equal(geom44.measureDivisions, 576);

const geom68 = getMeasureGeometry('6/8');
assert.equal(geom68.ticksPerBeat, 36);
assert.equal(geom68.divisionsPerBeat, 216);
assert.equal(geom68.defaultSubdivisions, 3);
assert.equal(geom68.nominalBarSteps, 6);
assert.equal(geom68.measureDivisions, 432);

const geom128 = getMeasureGeometry('12/8');
assert.equal(geom128.beatsCount, 4);
assert.equal(geom128.ticksPerBeat, 36);
assert.equal(geom128.defaultSubdivisions, 3);
assert.equal(geom128.nominalBarSteps, 12);

// 3. Héritage Maître/Esclave, conteneurs non jouables, variations [1ª VEZ] / 100%, multi-mesures & split [s0, s1]
const masterSteps32 = Array(32).fill(0);
masterSteps32[0] = ['D', 'e']; // pas scindé sur mesure 1
masterSteps32[16] = 'E';       // 1er pas de la mesure 2 (motif multi-mesures 32 pas)
const masterFirstTimeSteps = Array(16).fill(0);
masterFirstTimeSteps[0] = 'F';

const slaveSteps = Array(16).fill(0);
slaveSteps[2] = [0, 'A'];      // 2e moitié seule d'un pas scindé + frappe fina 'A'
const slaveAltSteps = Array(16).fill(0);
slaveAltSteps[0] = 'I';        // bacalhau

const complexPreset = {
  version: 3,
  bpm: 110,
  timeSig: '4/4',
  totalMeasures: 4,
  measureTimeSigs: { 0: '4/4', 3: '6/8' },
  measureBpms: { 0: 110, 2: 124 },
  measureBpmTransitions: { 2: 'ramp' },
  measureAllowVariations: { 1: false },
  isLoopRegionActive: true,
  loopStartMeasure: 1,
  loopEndMeasure: 3,
  loopMode: 'section',
  songSections: [
    { id: 's0', name: 'Baque', level: 0, startMeasure: 0, endMeasure: 3 },
    { id: 's1', name: 'Virada', level: 1, startMeasure: 2, endMeasure: 2 }
  ],
  songMarkers: [{ id: 'm1', name: 'Reprise', measure: 2 }],
  preRollSettings: {
    enabled: true,
    measuresCount: 2,
    startSignalMeasure1Id: 'sig_embedded',
    startSignalMeasure2Id: 'sig_rhythm'
  },
  measureSignals: [null, 'sig_firestore', 'Pictures/sign-virada.png', null],
  mestreSignals: [{ id: 'sig_embedded', name: 'Appel Embed', description: 'Départ', imageUrl: 'https://img/embed.png' }],
  metadata: {
    rhythmSignals: [{ id: 'sig_rhythm', name: 'Appel Rhythm', description: 'Pré-roll 2', imageUrl: 'https://img/rhythm.png' }]
  },
  tracks: [
    { id: 'bus_1', isBusFolder: true, customName: 'Alfaias Bus' },
    { id: 'link_1', isLinkFolder: true, customName: 'Liaison Alfaias' },
    { id: 'toada_bus', isToadaBus: true, customName: 'Toada Bus' },
    {
      id: 'trk_master',
      instrumentIdx: 0, // marcante
      busId: 'link_1',
      isLinkMaster: true,
      patterns: [
        {
          id: 'p_baque',
          name: 'Baque Base',
          steps: 32,
          activeSteps: masterSteps32,
          volumes: [[90, 60]],
          measureAssignments: { 0: true, 1: true, 2: true, 3: true },
          variations: [
            { id: 'v_1st', name: 'Levée', playFirstTimeOnly: true, probability: 100, steps: masterFirstTimeSteps, stepVolumes: [0.95] }
          ]
        }
      ]
    },
    {
      id: 'trk_slave',
      instrumentIdx: 1, // meiao
      linkedToTrackId: 'trk_master',
      patternOverrides: { 1: null, 2: 'p_alt' }, // m=1 silence explicite, m=2 override vers p_alt
      preRollActiveSteps: ['D', 0, 0, 0],
      patterns: [
        {
          id: 'p_baque_slave',
          name: 'Baque Base', // correspondance par nom avec le Maître !
          steps: 16,
          activeSteps: slaveSteps,
          beatResolutions: [4, 3, 4, 6]
        },
        {
          id: 'p_alt',
          name: 'Virada Bacalhau',
          steps: 16,
          activeSteps: slaveAltSteps
        }
      ]
    },
    {
      id: 'trk_repique',
      instrumentIdx: 2, // repique
      busId: 'link_1',
      patterns: [
        { id: 'p_rep', name: 'Baque Base', steps: 16, activeSteps: ['D', 0, 'A', 0] }
      ]
    }
  ]
};

const signalsCatalog = [
  { id: 'sig_firestore', name: 'Arrasto', consigne: 'Ralentir', imageUrl: 'https://img/arrasto.png' }
];
const decoded = decodeSequencerPresetForScore(complexPreset, { signalsCatalog });

// Conteneurs non jouables filtrés : il reste exactement 3 pistes jouables
assert.equal(decoded.tracks.length, 3);
assert.equal(decoded.totalMeasures, 4);
assert.equal(decoded.hasPercussionScore, true);

// Mesure 0 du Maître : [1ª VEZ] appliquée (`F`, volume normalisé 0.95 -> 95)
const m0Master = decoded.measures[0].trackBars.trk_master;
assert.equal(m0Master.appliedVariation?.playFirstTimeOnly, true);
assert.equal(m0Master.events.length, 1);
assert.equal(m0Master.events[0].symbol, 'F');
assert.equal(m0Master.events[0].volume, 95);

// Mesure 1 du Maître : 2e mesure du motif 32 pas -> stepOffset = 16 -> frappe 'E' à startDiv 0
const m1Master = decoded.measures[1].trackBars.trk_master;
assert.equal(m1Master.stepOffset, 16);
assert.equal(m1Master.events[0].symbol, 'E');
assert.equal(m1Master.events[0].startDiv, 0);

// Mesure 2 du Maître : boucle du motif 32 pas (blockOffset=2 -> 2%2=0 -> stepOffset=0) -> pas scindé ['D','e']
const m2Master = decoded.measures[2].trackBars.trk_master;
assert.equal(decoded.measures[2].bpm, 124);
assert.equal(decoded.measures[2].bpmTransition, 'ramp');
assert.equal(m2Master.events.length, 2);
assert.equal(m2Master.events[0].symbol, 'D');
assert.equal(m2Master.events[0].startDiv, 0);
assert.equal(m2Master.events[0].durationDiv, 18);
assert.equal(m2Master.events[0].volume, 90);
assert.equal(m2Master.events[1].symbol, 'e');
assert.equal(m2Master.events[1].startDiv, 18);
assert.equal(m2Master.events[1].durationDiv, 18);
assert.equal(m2Master.events[1].volume, 60);

// Mesure 3 en 6/8 (composé) : 2 temps ternaires de 216 div, 3 subdivisions par défaut
assert.equal(decoded.measures[3].timeSig, '6/8');
assert.equal(decoded.measures[3].defaultSubdivisions, 3);
assert.equal(decoded.measures[3].divisionsPerBeat, 216);

// Piste esclave : m=0 hérite par nom (avec pas scindé [0, 'A'] sur step 2 -> startDiv 72+18 = 90), m=1 silence explicite, m=2 override 'p_alt' ('I')
const m0Slave = decoded.measures[0].trackBars.trk_slave;
assert.equal(m0Slave.source, 'inherited');
assert.deepEqual(m0Slave.beatResolutions, [4, 3, 4, 6]);
assert.equal(m0Slave.events.length, 1);
assert.equal(m0Slave.events[0].symbol, 'A');
assert.equal(m0Slave.events[0].startDiv, 90);
assert.equal(m0Slave.events[0].durationDiv, 18);
assert.equal(m0Slave.events[0].splitIndex, 1);

const m1Slave = decoded.measures[1].trackBars.trk_slave;
assert.equal(m1Slave.source, 'override_silence');
assert.equal(m1Slave.events.length, 0);

const m2Slave = decoded.measures[2].trackBars.trk_slave;
assert.equal(m2Slave.source, 'override');
assert.equal(m2Slave.events[0].symbol, 'I');
console.log('  ✅ [2-3/6] Héritage Maître/Esclave, variations déterministes, géométrie 144/noire et pas scindés validés.');

// 4. Signes du Mestre (preRollSettings + measureSignals + priorité 4 niveaux) & Équipement Alfaia & Structure
assert.equal(decoded.signals.length, 4);
assert.equal(decoded.signals[0].signalId, 'sig_embedded');
assert.equal(decoded.signals[0].isPreRoll, true);
assert.equal(decoded.signals[1].signalId, 'sig_rhythm');
assert.equal(decoded.signals[2].signalId, 'sig_firestore');
assert.equal(decoded.signals[2].mesure, 2);
assert.equal(decoded.signals[2].name, 'Arrasto');
assert.equal(decoded.signals[3].mesure, 3);
assert.equal(decoded.signals[3].imageUrl, 'Pictures/sign-virada.png');

assert.equal(decoded.alfaiaEquipment.global, 'bacalhau');
assert.equal(decoded.alfaiaEquipment.byRole.marcante, 'macaneta');
assert.equal(decoded.alfaiaEquipment.byRole.meiao, 'bacalhau');
assert.equal(decoded.alfaiaEquipment.byRole.repique, 'fina');

assert.equal(decoded.songSections.length, 2);
assert.equal(decoded.songSections[1].level, 1);
assert.equal(decoded.songMarkers[0].name, 'Reprise');
assert.equal(decoded.loopRegion.isLoopRegionActive, true);
assert.equal(decoded.loopRegion.loopEndMeasure, 3);

// Délégation detectAlfaiaSticks (preset structuré + chaîne brute legacy)
const sticksFromPreset = detectAlfaiaSticks(complexPreset, { pieceTitle: 'Baque Test' });
assert.equal(sticksFromPreset.hasBacalhau, true);
assert.equal(sticksFromPreset.equipment, 'bacalhau');
assert.equal(detectAlfaiaSticks('D E D E').hasBacalhau, false);
assert.equal(detectAlfaiaSticks('D I E D').hasBacalhau, true);
assert.equal(resolveAlfaiaEquipment({ alfaiaEquipment: 'fina', tracks: [] }).global, 'fina');
console.log('  ✅ [4/6] Signes du Mestre, équipement Alfaia et structure globale validés.');

// 5. Branchements Répertoire : priorité signaux, hasPercussionScore, hasScore instrumental, ré-exports Boy-Scout
const processedDoc = processSequencerDoc(
  { id: 'preset_inst_1', data: () => ({ name: 'Baque Instrumental', data: JSON.stringify(complexPreset) }) },
  'presets'
);
assert.equal(processedDoc.hasPercussionScore, true);
assert.equal(isTestOrE2ESequence({ id: 'e2e_test_1', name: 'Demo' }), true);
assert.equal(buildSortedSequencerCatalog(new Map([['a', processedDoc]])).length, 1);

const dicts = buildResolutionDictionaries({
  catalogRhythms: [processedDoc],
  signalsCatalog
});
const instrumentalPiece = resolvePieceLiveTechnicalData(
  { id: 'piece_inst', titre: 'Baque Instrumental', sequenceurId: 'preset_inst_1' },
  dicts
);
assert.equal(instrumentalPiece.hasPercussionScore, true);
assert.equal(instrumentalPiece.activeSinaisDoMestre.length, 4);
assert.equal(instrumentalPiece.activeSinaisDoMestre[2].name, 'Arrasto');

// Arbitrage Mestre prioritaire sur le fallback preset
const overriddenPiece = resolvePieceLiveTechnicalData(
  {
    id: 'piece_ov',
    titre: 'Baque Arbitré',
    sequenceurId: 'preset_inst_1',
    sinaisDoMestre: [{ mesure: 1, signalId: 'custom_mestre', name: 'Arbitrage Mestre' }]
  },
  dicts
);
assert.equal(overriddenPiece.activeSinaisDoMestre.length, 1);
assert.equal(overriddenPiece.activeSinaisDoMestre[0].signalId, 'custom_mestre');

// Preset voix seule -> hasPercussionScore === false
const voiceOnlyPreset = {
  id: 'preset_voice_only',
  parsedData: {
    tracks: [{ id: 'v1', instrumentIdx: 10, patterns: [{ id: 'p1', activeSteps: ['C4'], measureAssignments: { 0: true } }] }]
  }
};
const voiceOnlyPiece = resolvePieceLiveTechnicalData(
  { id: 'p_v', titre: 'Chant Seul', sequenceurId: 'preset_voice_only' },
  buildResolutionDictionaries({ catalogRhythms: [voiceOnlyPreset] })
);
assert.equal(voiceOnlyPiece.hasPercussionScore, false);

// Activation du bouton Partition (`hasScore`) sur morceau purement instrumental
const instSummary = computePieceResourceSummary(instrumentalPiece, { mode: 'member' });
assert.equal(instSummary.hasToada, false);
assert.equal(instSummary.hasScore, true);
assert.equal(instSummary.hasSupports, true);
assert.equal(normalizeComfortLevel(3), 'alaise');
assert.equal(getComfortOption('referent')?.icon, '👑');
assert.equal(COMFORT_OPTIONS.length, 4);
assert.equal(normalizeString('Baque Virado!'), 'baquevirado');
assert.equal(findMatchingPreset('Baque Instrumental', [processedDoc])?.id, 'preset_inst_1');
assert.equal(parseSequencerJson({ info: { unisonAlfaias: true }, tracks: [] }).unisonAlfaias, true);
assert.equal(resolveSequencerSignalsFromPreset(null).length, 0);
console.log('  ✅ [5/6] Branchements Répertoire (signaux, hasPercussionScore, hasScore instrumental) validés.');

// 6. Parité i18n FR / PT-BR, plomberie props et plafond <= 150 L utiles
assert.ok(fr.repertoire.scoreInstrumentalDetectedNotice && pt.repertoire.scoreInstrumentalDetectedNotice);
assert.ok(fr.repertoire.cardScoreInstrumentalLabel && pt.repertoire.cardScoreInstrumentalLabel);

const modalSrc = fs.readFileSync(path.resolve('src/components/repertoire/ToadaScoreSheetModal.jsx'), 'utf8');
const drawerSrc = fs.readFileSync(path.resolve('src/components/repertoire/PupitreSupportsDrawer.jsx'), 'utf8');
const miniCardSrc = fs.readFileSync(path.resolve('src/components/repertoire/PupitreScoreMiniCard.jsx'), 'utf8');
const vocalBarSrc = fs.readFileSync(path.resolve('src/components/repertoire/RepertoireVocalActionsBar.jsx'), 'utf8');

assert.ok(drawerSrc.includes('signalsCatalog={signalsCatalog}') && drawerSrc.includes('userInstrument={userInstrument}'));
assert.ok(miniCardSrc.includes('signalsCatalog={signalsCatalog}') && miniCardSrc.includes('userProfile={profileData}'));
assert.ok(vocalBarSrc.includes('piece?.hasPercussionScore') && vocalBarSrc.includes('signalsCatalog={signalsCatalog}'));
assert.ok(modalSrc.includes('scoreInstrumentalDetectedNotice') && modalSrc.includes('displayState.showModeSwitcher'));

const checkedFiles = [
  'src/utils/repertoireMatcher.js',
  'src/utils/repertoireFinders.js',
  'src/utils/repertoireDictionaries.js',
  'src/utils/repertoireMediaResolver.js',
  'src/hooks/useSequencerFirestoreData.js',
  'src/utils/sequencerDocProcessor.js',
  'src/utils/sequencerStorageLoader.js',
  'src/utils/sequencerParser.js',
  'src/utils/alfaiaEquipmentResolver.js',
  'src/utils/repertoirePupitreUtils.js',
  'src/utils/repertoireComfortUtils.js',
  'src/hooks/useRepertoireCatalog.js',
  'src/components/repertoire/RepertoireVocalActionsBar.jsx',
  'src/components/repertoire/PupitreSupportsDrawer.jsx',
  'src/components/repertoire/PupitreScoreMiniCard.jsx',
  'src/components/repertoire/ToadaScoreSheetModal.jsx',
  'src/components/repertoire/ToadaScoreSheetActions.jsx',
  'src/utils/sequencer-decoder/index.js',
  'src/utils/sequencer-decoder/sequencerInstrumentCatalog.js',
  'src/utils/sequencer-decoder/sequencerVersionMigrator.js',
  'src/utils/sequencer-decoder/sequencerMasterResolver.js',
  'src/utils/sequencer-decoder/sequencerTrackInheritance.js',
  'src/utils/sequencer-decoder/sequencerBarGeometry.js',
  'src/utils/sequencer-decoder/sequencerStepExpander.js',
  'src/utils/sequencer-decoder/sequencerTimelineExpander.js',
  'src/utils/sequencer-decoder/sequencerStructureAndEquipment.js',
  'src/utils/sequencer-decoder/sequencerSignalsAndEquipment.js'
];
for (const rel of checkedFiles) {
  const n = countUsefulLines(fs.readFileSync(path.resolve(rel), 'utf8'));
  assert.ok(n <= 150, `${rel} dépasse 150 L utiles (${n})`);
}
console.log('  ✅ [6/6] Parité FR/PT-BR, plomberie props et plafond <= 150 L utiles validés.');
console.log('🏆 SUCCÈS TOTAL : Suite Lot 1 (Boy-Scout + Décodeur Sequenciador + Partition instrumentale) 100% validée !');
