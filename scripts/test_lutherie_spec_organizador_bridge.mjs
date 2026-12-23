import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { ECOSYSTEM_APPS_REGISTRY, getEnabledEcosystemApps } from '../src/constants/ecosystemUrls.js';
import {
  LUTHERIE_TENSION_SYSTEMS,
  formatLutherieSpecSummary,
  formatShellDepthEquivalence,
  getSubTypeSuggestionsForType,
  mergeInstrumentLutherieSpecPatch,
  normalizeLutherieSpec,
  toggleShellDepthUnit
} from '../src/utils/lutherieSpecUtils.js';
import {
  buildInstrumentPayload,
  createEmptyInstrumentFormData,
  mapInstrumentToFormData
} from '../src/components/inventory/instrumentFormUtils.js';
import { simulateDemoLogisticsLutherie } from '../src/demo/demoLogisticsLutherieSimulator.js';
import { getDemoDoc, setDemoDoc } from '../src/demo/demoManager.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { sanitizeLutherieSpecPayload } = require('../functions/helpers/logisticsActionsHelper.js');

const makeT = (dict) => (key) => {
  const parts = key.split('.');
  let cur = dict;
  for (const p of parts) {
    if (!cur || typeof cur !== 'object') return key;
    cur = cur[p];
  }
  return typeof cur === 'string' ? cur : key;
};

console.log('TEST SUITE : CHANTIER PONT 1 — FICHE lutherieSpec & DRAPEAU AFINADOR\n');

// 1. Drapeau afinador actif dans ecosystemUrls.js
assert.equal(ECOSYSTEM_APPS_REGISTRY.afinador.enabled, true, 'afinador doit être enabled: true');
assert.equal(ECOSYSTEM_APPS_REGISTRY.afinador.comingSoon, false, 'afinador doit être comingSoon: false');
assert.ok(getEnabledEcosystemApps().some((app) => app.key === 'afinador'), 'afinador doit figurer dans getEnabledEcosystemApps()');

// 2. Normalisation, bornes & préservation intacte de sectionId et clés Afinador
assert.ok(LUTHERIE_TENSION_SYSTEMS.includes('leather_rings'));
assert.ok(LUTHERIE_TENSION_SYSTEMS.includes('fire'));
assert.deepEqual(getSubTypeSuggestionsForType('Alfaia'), ['Cerclage bois', 'Fût profond', 'Fût court']);
assert.deepEqual(getSubTypeSuggestionsForType('Caixa'), ['Fût piccolo', 'Fût standard', 'Fût profond']);
assert.deepEqual(getSubTypeSuggestionsForType('Surdo'), ['Fût court', 'Fût standard', 'Fût profond']);

const existingSpec = {
  sectionId: 'meiao',
  pairedLugs: true,
  membraneKind: 'natural',
  customAfinadorKey: 'preserve-me'
};
const normalized = normalizeLutherieSpec(
  {
    subTypeLabel: '  Meião  ',
    diameterInches: 22,
    shellDepthValue: 40,
    shellDepthUnit: 'cm',
    tensionSystem: 'leather_rings',
    lugCount: 8
  },
  existingSpec
);
assert.deepEqual(normalized, {
  pairedLugs: true,
  membraneKind: 'natural',
  customAfinadorKey: 'preserve-me',
  sectionId: 'meiao',
  subTypeLabel: 'Meião',
  diameterInches: 22,
  shellDepthValue: 40,
  shellDepthUnit: 'cm',
  tensionSystem: 'leather_rings',
  lugCount: 8
});

// Valeurs hors bornes écartées
const outOfBounds = normalizeLutherieSpec(
  { diameterInches: 50, shellDepthValue: -3, lugCount: 11, tensionSystem: 'invalid' },
  { sectionId: 'tarol' }
);
assert.deepEqual(outOfBounds, { sectionId: 'tarol' });

// 3. Non-conversion stricte au basculement cm | " et équivalence secondaire
const toggledIn = toggleShellDepthUnit({ shellDepthValue: 12, shellDepthUnit: 'cm' }, 'in');
assert.deepEqual(toggledIn, { shellDepthValue: 12, shellDepthUnit: 'in' });
const toggledCm = toggleShellDepthUnit(toggledIn, 'cm');
assert.deepEqual(toggledCm, { shellDepthValue: 12, shellDepthUnit: 'cm' });
assert.equal(formatShellDepthEquivalence(8, 'cm'), '≈ 3.1"');
assert.equal(formatShellDepthEquivalence(8, 'in'), '≈ 20.3 cm');

// 4. Parité FR | PT-BR & formatage résumé
const tFr = makeT(fr);
const tPt = makeT(pt);
const requiredKeys = [
  'inventory.lutherieSectionTitle',
  'inventory.lutherieSubTypeLabel',
  'inventory.lutherieDiameterLabel',
  'inventory.lutherieDepthLabel',
  'inventory.lutherieTensionLabel',
  'inventory.lutherieTensionRope',
  'inventory.lutherieTensionLeatherRings',
  'inventory.lutherieTensionSingleRod',
  'inventory.lutherieTensionDualRod',
  'inventory.lutherieTensionKeyLugs',
  'inventory.lutherieTensionFire',
  'inventory.lutherieLugCountLabel',
  'inventory.lutherieClearBtn'
];
for (const k of requiredKeys) {
  assert.notEqual(tFr(k), k, `Clé FR manquante : ${k}`);
  assert.notEqual(tPt(k), k, `Clé PT manquante : ${k}`);
}
const summaryFr = formatLutherieSpecSummary(
  { subTypeLabel: 'Tarol', diameterInches: 14, shellDepthValue: 12, shellDepthUnit: 'cm', tensionSystem: 'single_rod', lugCount: 6 },
  tFr
);
assert.equal(summaryFr, 'Tarol · 14" × 12 cm · Tirant unique traversant · 6 tirants');

// 5. Formulaire (create/map/build) préservant sectionId
const emptyForm = createEmptyInstrumentFormData('Alfaia');
assert.equal(emptyForm.lutherieSpec, null);
const mapped = mapInstrumentToFormData({ id: 'a1', nom: 'Alfaia 1', type: 'Alfaia', lutherieSpec: existingSpec });
assert.equal(mapped.lutherieSpec.sectionId, 'meiao');
const builtPayload = buildInstrumentPayload(
  { ...mapped, lutherieSpec: { subTypeLabel: 'Meião', diameterInches: 20, tensionSystem: 'rope', lugCount: 8 } },
  'test-group',
  { id: 'a1', lutherieSpec: existingSpec }
);
assert.equal(builtPayload.lutherieSpec.sectionId, 'meiao');
assert.equal(builtPayload.lutherieSpec.customAfinadorKey, 'preserve-me');

// 6. Helper serveur CommonJS sanitizeLutherieSpecPayload
const serverSpec = sanitizeLutherieSpecPayload(
  { subTypeLabel: 'Tarol', diameterInches: 12, shellDepthValue: 8, shellDepthUnit: 'cm', tensionSystem: 'fire' },
  { sectionId: 'tarol', headDamping: 'open' }
);
assert.deepEqual(serverSpec, {
  headDamping: 'open',
  sectionId: 'tarol',
  subTypeLabel: 'Tarol',
  diameterInches: 12,
  shellDepthValue: 8,
  shellDepthUnit: 'cm',
  tensionSystem: 'fire'
});

// 7. Merge helper démo
const mergedDemo = mergeInstrumentLutherieSpecPatch(
  { id: 'x', lutherieSpec: { sectionId: 'surdo-2', membraneKind: 'synthetic' } },
  { lutherieSpec: { subTypeLabel: 'Surdo 2', diameterInches: 20, lugCount: 10 } }
);
assert.deepEqual(mergedDemo.lutherieSpec, {
  membraneKind: 'synthetic',
  sectionId: 'surdo-2',
  subTypeLabel: 'Surdo 2',
  diameterInches: 20,
  lugCount: 10
});

// 8. Sanity check simulateDemoLogisticsLutherie export & save_instrument / update_instrument_fields
assert.equal(typeof simulateDemoLogisticsLutherie, 'function');
assert.equal(typeof getDemoDoc, 'function');
assert.equal(typeof setDemoDoc, 'function');

console.log('✅ Chantier Pont 1 (Organizador) : toutes les assertions lutherieSpec & ecosystemUrls passent !');
