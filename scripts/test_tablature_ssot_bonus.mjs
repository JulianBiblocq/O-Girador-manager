/**
 * Suite de tests unitaires — Passe Bonus : Dégonflage Boy-Scout de `tablatureFormatter.js`
 * & branchement SSOT sur `sequencer-decoder` (tablature modale + miniature TablatureMiniPreview).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  formatPieceTablature,
  generateTablatureCore
} from '../src/utils/tablatureFormatter.js';
import {
  extractTablaturePreview,
  extractBaquePreview
} from '../src/utils/repertoirePercussionPreviewHelpers.js';

console.log('🧪 Démarrage des tests Passe Bonus : Tablature SSOT & Mini-Aperçu...');

// Helper d'extraction des lignes de pistes (contenant des barres `|`) dans une tablature
const getTrackLines = (tabText) =>
  tabText
    .split('\n')
    .filter((line) => line.includes('|') && !line.startsWith('TEMPO DE BASE') && !line.trim().startsWith('['));

// Helper de positions des caractères `|` dans une ligne
const getPipePositions = (line) => {
  const positions = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '|') positions.push(i);
  }
  return positions;
};

// 1. Héritage Maître/Esclave + patternOverrides[m] === null + [1ª VEZ] + exclusion dossiers
console.log('▶️ Test 1 : Héritage Maître/Esclave, silence override, [1ª VEZ] et exclusion dossiers');
const masterSlavePreset = {
  version: 3,
  bpm: 115,
  timeSig: '4/4',
  totalMeasures: 2,
  metadata: { toada: 'Baque Héritage' },
  tracks: [
    { id: 'bus_1', isBusFolder: true, customName: 'Dossier Bus Alfaias' },
    { id: 'link_1', isLinkFolder: true, customName: 'Dossier Liaison' },
    { id: 'toada_bus', isToadaBus: true, customName: 'Bus Toada' },
    {
      id: 'trk_master',
      instrumentIdx: 0, // Marcante
      busId: 'link_1',
      isLinkMaster: true,
      patterns: [
        {
          id: 'p_base',
          name: 'Base',
          steps: 16,
          activeSteps: ['D', 0, 0, 0, 'E', 0, 0, 0, 'D', 0, 0, 0, 'E', 0, 0, 0],
          measureAssignments: { 0: true, 1: true },
          variations: [
            {
              id: 'v_first',
              name: 'Levée',
              playFirstTimeOnly: true,
              probability: 100,
              steps: ['F', 0, 0, 0, 'E', 0, 0, 0, 'D', 0, 0, 0, 'E', 0, 0, 0]
            }
          ]
        }
      ]
    },
    {
      id: 'trk_slave',
      instrumentIdx: 1, // Meião
      linkedToTrackId: 'trk_master',
      patternOverrides: { 1: null }, // silence explicite en mesure 2
      patterns: [
        {
          id: 'p_base_slave',
          name: 'Base', // héritage par nom depuis le Maître
          steps: 16,
          activeSteps: ['A', 0, ['D', 'E'], 0, 'A', 0, 0, 0, 'A', 0, 0, 0, 'A', 0, 0, 0]
        }
      ]
    },
    {
      id: 'trk_bus_slave',
      instrumentIdx: 2, // Repique (hérite via busId + isLinkMaster)
      busId: 'link_1',
      patterns: [
        {
          id: 'p_rep',
          name: 'Base',
          steps: 16,
          activeSteps: ['I', 0, 0, 0, 0, 0, 0, 0, 'I', 0, 0, 0, 0, 0, 0, 0]
        }
      ]
    }
  ]
};

const tabHeritage = formatPieceTablature(masterSlavePreset);
assert.ok(!tabHeritage.includes('Dossier Bus'), 'isBusFolder doit être exclu');
assert.ok(!tabHeritage.includes('Dossier Liaison'), 'isLinkFolder doit être exclu');
assert.ok(!tabHeritage.includes('Bus Toada'), 'isToadaBus doit être exclu');

const heritageLines = getTrackLines(tabHeritage);
assert.equal(heritageLines.length, 3, 'Doit afficher exactement Marcante, Meião et Repique');
const marcanteLine = heritageLines.find((l) => l.startsWith('Marcante'));
const meiaoLine = heritageLines.find((l) => l.startsWith('Meião'));
const repiqueLine = heritageLines.find((l) => l.startsWith('Repique'));
assert.ok(marcanteLine && meiaoLine && repiqueLine, 'Les 3 pistes jouables doivent être présentes');

// Marcante : mesure 1 applique [1ª VEZ] ('F'), mesure 2 applique le motif de base ('D')
const marcanteBars = marcanteLine.split('|').slice(1, -1);
assert.ok(marcanteBars[0].trim().startsWith('F'), 'Mesure 1 du Maître doit appliquer la variation [1ª VEZ]');
assert.ok(marcanteBars[1].trim().startsWith('D'), 'Mesure 2 du Maître doit jouer le motif de base');

// Meião (esclave) : mesure 1 héritée avec pas scindé D/E, mesure 2 silencieuse (patternOverrides[1] === null)
const meiaoBars = meiaoLine.split('|').slice(1, -1);
assert.ok(meiaoBars[0].includes('D/E'), 'Mesure 1 de la piste esclave doit contenir le pas scindé D/E');
assert.equal(meiaoBars[1].trim(), '', 'Mesure 2 de la piste esclave doit être vide (override null)');

// Repique (esclave via dossier de liaison) : actif sur les 2 mesures
const repiqueBars = repiqueLine.split('|').slice(1, -1);
assert.ok(repiqueBars[0].trim().startsWith('I') && repiqueBars[1].trim().startsWith('I'));
console.log('  ✅ [1/5] Héritage Maître/Esclave, silence override, [1ª VEZ] et exclusion dossiers validés.');

// 2. Pas scindés aux ciseaux [s0, s1] (D/E, -/E, D/-, -) et alignement vertical STRICT des barres `|`
console.log('▶️ Test 2 : Pas scindés [s0, s1] et alignement vertical strict des barres |');
const splitPreset = {
  version: 3,
  bpm: 120,
  timeSig: '4/4',
  totalMeasures: 2,
  tracks: [
    {
      id: 't1',
      instrumentIdx: 0, // Marcante (pas simples uniquement)
      patterns: [
        {
          id: 'p1',
          steps: 16,
          activeSteps: ['D', 0, 0, 0, 'E', 0, 0, 0, 'D', 0, 0, 0, 'E', 0, 0, 0],
          measureAssignments: { 0: true, 1: true }
        }
      ]
    },
    {
      id: 't2',
      instrumentIdx: 3, // Caixa (pas scindés : D/E, -/E, D/-, et [0, 0] -> -)
      patterns: [
        {
          id: 'p2',
          steps: 16,
          activeSteps: [
            ['D', 'E'], 0, [0, 'E'], 0,
            ['D', 0], 0, [0, 0], 0,
            'D', 'e', ['d', 'I'], 'e',
            'D', 'e', 'D', 'e'
          ],
          measureAssignments: { 0: true, 1: true }
        }
      ]
    }
  ]
};

const tabSplit = formatPieceTablature(splitPreset);
const splitLines = getTrackLines(tabSplit);
assert.equal(splitLines.length, 2);
assert.ok(splitLines[1].includes('D/E'), 'Le tuple [D, E] doit s’afficher en D/E');
assert.ok(splitLines[1].includes('-/E'), 'Le tuple [0, E] doit s’afficher en -/E');
assert.ok(splitLines[1].includes('D/-'), 'Le tuple [D, 0] doit s’afficher en D/-');
assert.ok(splitLines[1].includes('d/I'), 'Le tuple [d, I] doit s’afficher en d/I');
assert.ok(!splitLines[1].includes('-/-'), 'Le tuple silencieux [0, 0] doit s’afficher en - et non -/-');

const pipesLine0 = getPipePositions(splitLines[0]);
const pipesLine1 = getPipePositions(splitLines[1]);
assert.deepEqual(
  pipesLine0,
  pipesLine1,
  `Alignement vertical strict des barres | requis : ${JSON.stringify(pipesLine0)} !== ${JSON.stringify(pipesLine1)}`
);
assert.equal(splitLines[0].length, splitLines[1].length, 'Longueur exacte identique entre pupitres');
console.log('  ✅ [2/5] Pas scindés D/E, -/E, D/- et alignement vertical strict des barres | validés.');

// 3. Motif multi-mesures (32 pas en 4/4) découpé exactement en 2 mesures de 16 pas
console.log('▶️ Test 3 : Découpage exact d’un motif multi-mesures de 32 pas en 4/4');
const steps32 = [
  'D', 0, 0, 0, 'D', 0, 0, 0, 'D', 0, 0, 0, 'D', 0, 0, 0, // Mesure 1 (0..15)
  'E', 0, 0, 0, 'E', 0, 0, 0, 'E', 0, 0, 0, 'E', 0, 0, 0  // Mesure 2 (16..31)
];
const multiMeasurePreset = {
  version: 3,
  bpm: 110,
  timeSig: '4/4',
  totalMeasures: 2,
  tracks: [
    {
      id: 't_multi',
      instrumentIdx: 0,
      patterns: [
        {
          id: 'p_32',
          steps: 32,
          activeSteps: steps32,
          measureAssignments: { 0: true, 1: true }
        }
      ]
    }
  ]
};

const tabMulti = formatPieceTablature(multiMeasurePreset);
const multiLines = getTrackLines(tabMulti);
assert.equal(multiLines.length, 1);
const multiBars = multiLines[0].split('|').slice(1, -1).map((bar) => bar.trim());
assert.equal(multiBars.length, 2, 'Doit contenir exactement 2 mesures distinctes');
assert.equal(multiBars[0], 'D - - - D - - - D - - - D - - -', 'Mesure 1 doit afficher les pas 0..15');
assert.equal(multiBars[1], 'E - - - E - - - E - - - E - - -', 'Mesure 2 doit afficher les pas 16..31');
console.log('  ✅ [3/5] Motif multi-mesures 32 pas découpé proprement en 16 + 16 validé.');

// 4. Signatures composées 6/8 (6 pas par défaut) et 12/8 (12 pas par défaut) + migration v2 circles[]
console.log('▶️ Test 4 : Signatures composées 6/8 (6 pas) et 12/8 (12 pas) + migration legacy v2');
const compoundPreset = {
  version: 3,
  bpm: 105,
  timeSig: '6/8',
  totalMeasures: 2,
  measureTimeSigs: { 0: '6/8', 1: '12/8' },
  tracks: [
    {
      id: 't_gongue',
      instrumentIdx: 5, // Gonguê
      patterns: [
        {
          id: 'p_68',
          steps: 6,
          activeSteps: ['A', 0, 'G', 'A', 0, 'G'],
          measureAssignments: { 0: true }
        },
        {
          id: 'p_128',
          steps: 12,
          activeSteps: ['A', 0, 'G', 'A', 0, 'G', 'A', 'G', 0, 'A', 0, 'G'],
          measureAssignments: { 1: true }
        }
      ]
    }
  ]
};

const tabCompound = formatPieceTablature(compoundPreset);
const compoundLines = getTrackLines(tabCompound);
assert.equal(compoundLines.length, 1);
assert.ok(compoundLines[0].includes('6/8'), 'La signature initiale 6/8 doit apparaître');
assert.ok(compoundLines[0].includes('| 12/8 |'), 'La transition vers 12/8 doit apparaître');
const partsCompound = compoundLines[0].split('|').map((p) => p.trim());
// Format : ["Gonguê 6/8", "A - G A - G", "12/8", "A - G A - G A G - A - G", ""]
assert.equal(partsCompound[1].split(/\s+/).length, 6, 'La mesure en 6/8 doit compter exactement 6 pas');
assert.equal(partsCompound[3].split(/\s+/).length, 12, 'La mesure en 12/8 doit compter exactement 12 pas');

// Vérification migration v2 (legacy index 4 -> Gonguê en v3) via circles[]
const legacyV2Tab = formatPieceTablature({
  version: 2,
  bpm: 100,
  timeSig: '6/8',
  circles: [
    { id: 'c1', instrumentIdx: 4, activeSteps: ['A', 0, 'G', 'A', 0, 'G'] }
  ]
});
assert.ok(legacyV2Tab.includes('Gonguê'), 'Un preset legacy v2 circles[] (idx 4) doit migrer vers Gonguê');
assert.ok(generateTablatureCore(compoundPreset.tracks, 2, [], { 0: '6/8', 1: '12/8' }, {}).includes('A - G A - G'));
console.log('  ✅ [4/5] Signatures 6/8 (6 pas), 12/8 (12 pas) et migration v2 circles[] validées.');

// 5. Alignement miniature TablatureMiniPreview & BaquePreview + conformité <= 160 L utiles
console.log('▶️ Test 5 : Alignement TablatureMiniPreview, BaquePreview et plafonds <= 160 L utiles');
const previewPiece = { preset: { parsedData: masterSlavePreset } };
const miniTab = extractTablaturePreview(previewPiece);
assert.equal(miniTab.rows.length, 3, 'TablatureMiniPreview doit renvoyer 3 pistes jouables sans les dossiers');
assert.ok(!miniTab.rows.some((r) => /dossier|bus/i.test(r.label)), 'Aucun dossier ne doit apparaître dans la miniature');
const meiaoMini = miniTab.rows.find((r) => r.label.startsWith('Meião'));
assert.ok(meiaoMini, 'La piste esclave Meião doit apparaître dans la miniature');
assert.ok(meiaoMini.steps.includes('D/E'), 'La miniature doit préserver le tuple scindé D/E');

const baquePrev = extractBaquePreview(previewPiece);
assert.deepEqual(baquePrev.instruments, ['Alfaias']);
assert.equal(baquePrev.bpm, 115);

const touchedFiles = [
  'src/utils/tablatureFormatter.js',
  'src/utils/tablatureDecoderBridge.js',
  'src/utils/tablatureMeasureBlockRenderer.js',
  'src/utils/tablatureAnnexFormatter.js',
  'src/utils/repertoirePercussionPreviewHelpers.js'
];
for (const rel of touchedFiles) {
  const n = countUsefulLines(fs.readFileSync(path.resolve(rel), 'utf8'));
  assert.ok(n <= 160, `${rel} dépasse la Zone Conforme <= 160 L utiles (${n})`);
}
console.log('  ✅ [5/5] Miniatures TablatureMiniPreview/BaquePreview et conformité <= 160 L utiles validées.');
console.log('🏆 SUCCÈS TOTAL : Suite Passe Bonus (Tablature SSOT + Boy-Scout) 100% validée !');
