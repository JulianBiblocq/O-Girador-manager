import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  getPhysicalFamiliesForUniverse,
  getPhysicalFamilyMeta,
  isPhysicalFamilyTunable,
  normalizePhysicalInstrumentFamily
} from '../src/constants/physicalInstrumentFamilies.js';
import {
  findMatchingLogisticsKit,
  getKitCompletionText,
  getPhysicalInventoryFamilies
} from '../src/components/inventory/inventoryConstants.js';
import { normalizeLutherieSpec } from '../src/utils/lutherieSpecUtils.js';
import {
  applyLutherieClipboard,
  buildDuplicatedInstrumentFormData,
  extractLutherieClipboard,
  readLutherieClipboard,
  saveLutherieClipboard
} from '../src/components/inventory/instrumentFormUtils.js';
import { buildBaptizedInstrumentPayload } from '../src/components/inventory/baptismPayloadUtils.js';
import { buildDemoLogisticsSeed } from '../src/demo/seeds/demoLogisticsSeed.js';
import { buildDemoLutherieSeed } from '../src/demo/seeds/demoLutherieSeed.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { sanitizeLutherieSpecPayload } = require('../functions/helpers/logisticsActionsHelper.js');

console.log('TEST SUITE : LOT 1A — FAMILLES PHYSIQUES, LUTHERIE SPEC, PRESSE-PAPIER & BAPTÊME\n');

// 1. Familles physiques sur les 5 univers, normalisation non destructive & tolérance kits
const universes = ['maracatu', 'batucada', 'sambareggae', 'samba', 'capoeira'];
for (const u of universes) {
  const list = getPhysicalFamiliesForUniverse(u);
  assert.ok(list.includes('Accessoire'), `${u} doit inclure Accessoire`);
  assert.ok(list.includes('Autre'), `${u} doit inclure Autre`);
}
assert.equal(normalizePhysicalInstrumentFamily('Surdo 1'), 'Surdo');
assert.equal(normalizePhysicalInstrumentFamily('Alfaia Marcante'), 'Alfaia');
assert.equal(normalizePhysicalInstrumentFamily('Berimbau Gunga'), 'Berimbau');
assert.equal(normalizePhysicalInstrumentFamily('Timbal'), 'Timbal');
assert.equal(normalizePhysicalInstrumentFamily('Fût standard'), 'Fût standard');
assert.equal(normalizePhysicalInstrumentFamily('Stand alfaia'), 'Accessoire');
assert.equal(getPhysicalFamilyMeta('Alfaia').requiresDiameterInches, true);
assert.equal(getPhysicalFamilyMeta('Tamborim').defaultDiameters[0], 6);
assert.equal(isPhysicalFamilyTunable('Accessoire'), false);
assert.equal(isPhysicalFamilyTunable('Apito'), false);
assert.equal(isPhysicalFamilyTunable('Agbê'), false);
assert.equal(isPhysicalFamilyTunable('Alfaia'), true);

// Préservation d'un type historique existant dans la liste résolue
const withLegacy = getPhysicalInventoryFamilies('batucada', 'Surdo 2');
assert.ok(withLegacy.includes('Surdo 2') && withLegacy.includes('Surdo'));
assert.equal(withLegacy[withLegacy.length - 1], 'Autre');

// Tolérance des kits logistiques
const kits = [{ pupitre: 'Surdos', accessories: ['sangle', 'mailloche'] }];
assert.ok(findMatchingLogisticsKit('Surdo 1', kits));
assert.equal(getKitCompletionText({ type: 'Surdo', kitChecklist: ['sangle', 'mailloche'] }, kits), 'Complet');

// 2. Parité exacte normalizeLutherieSpec (client) === sanitizeLutherieSpecPayload (Cloud Function)
const cases = [
  [{ diameterInches: 22, membraneKind: 'natural', naturalSkinPrep: 'wet' }, null, { instrumentType: 'Alfaia' }],
  [{ diameterInches: 14, membraneKind: 'synthetic', naturalSkinPrep: 'wet' }, { naturalSkinPrep: 'dry' }, { instrumentType: 'Caixa' }],
  [{ membraneKind: '', diameterInches: '', lugCount: '', isTunable: 'yes' }, { sectionId: 'tarol', membraneKind: 'natural' }, { instrumentType: 'Tarol' }],
  [{ membraneKind: 'invalid' }, { sectionId: 'keep-me' }, { instrumentType: 'Surdo' }],
  [null, null, { instrumentType: 'Accessoire' }],
  [{ subTypeLabel: 'Sifflet métal' }, { isTunable: true }, { instrumentType: 'Apito' }],
  [{ diameterInches: 18 }, { isTunable: false, sectionId: 'surdo-1' }, { instrumentType: 'Surdo' }],
  [{ diameterInches: 12, tensionSystem: 'single_rod', lugCount: 6, isTunable: true }, null, { instrumentType: 'Tarol' }]
];
for (const [raw, existing, opts] of cases) {
  assert.deepEqual(
    normalizeLutherieSpec(raw, existing, opts),
    sanitizeLutherieSpecPayload(raw, existing, opts),
    `Divergence client/serveur pour ${JSON.stringify({ raw, existing, opts })}`
  );
}
assert.equal(normalizeLutherieSpec({ membraneKind: 'synthetic', naturalSkinPrep: 'wet' }, null, { instrumentType: 'Caixa' }).naturalSkinPrep, undefined);
assert.equal(normalizeLutherieSpec({ membraneKind: '' }, { membraneKind: 'natural' }, { instrumentType: 'Caixa' }), null);
assert.deepEqual(normalizeLutherieSpec(null, null, { instrumentType: 'Accessoire' }), { isTunable: false });

// 3. Micro-presse-papier lutherie & duplication incrémentale
const sourceForm = {
  nom: 'Alfaia 22" #01', type: 'Alfaia', modelId: 'm_alfaia', etat: 'Bon',
  proprietaire: 'Association', localisationPhysique: 'user_1', status: 'Emprunté', borrowedBy: 'user_1',
  assignations: ['user_1'], historiqueMouvements: [{ action: 'prêt' }], kitChecklist: ['sangle'],
  regimeMiseADisposition: 'cotisation', cautionRequise: true,
  caution: { montant: 180, statut: 'recue', type: 'cheque', referencePiece: 'CHQ-1', encaisse: true },
  lutherieSpec: { sectionId: 'sec_src', diameterInches: 22, tensionSystem: 'rope', lugCount: 8, membraneKind: 'natural' }
};
const clip = extractLutherieClipboard(sourceForm);
saveLutherieClipboard('group_test', clip);
assert.deepEqual(readLutherieClipboard('group_test'), clip);

const targetForm = {
  nom: 'Caixa cible', type: 'Caixa', modelId: 'old', etat: 'À réparer',
  proprietaire: 'user_2', localisationPhysique: 'Local', status: 'En stock', borrowedBy: '',
  assignations: ['user_2'], historiqueMouvements: [{ action: 'init' }], kitChecklist: ['baguettes'],
  regimeMiseADisposition: 'pret_gratuit', cautionRequise: false,
  caution: { montant: 100, statut: 'non_requise', referencePiece: '' },
  lutherieSpec: { sectionId: 'sec_caixa', diameterInches: 14 }
};
const pasted = applyLutherieClipboard(targetForm, clip);
assert.equal(pasted.nom, 'Caixa cible');
assert.equal(pasted.etat, 'À réparer');
assert.equal(pasted.proprietaire, 'user_2');
assert.deepEqual(pasted.assignations, ['user_2']);
assert.deepEqual(pasted.kitChecklist, ['baguettes']);
assert.equal(pasted.caution.montant, 100);
assert.equal(pasted.type, 'Alfaia');
assert.equal(pasted.modelId, 'm_alfaia');
assert.equal(pasted.lutherieSpec.sectionId, undefined);
assert.equal(pasted.lutherieSpec.diameterInches, 22);

const dup = buildDuplicatedInstrumentFormData(sourceForm);
assert.equal(dup.nom, 'Alfaia 22" #02');
assert.equal(dup.status, 'En stock');
assert.equal(dup.borrowedBy, '');
assert.deepEqual(dup.assignations, []);
assert.deepEqual(dup.historiqueMouvements, []);
assert.deepEqual(dup.kitChecklist, []);
assert.equal(dup.caution.statut, 'en_attente');
assert.equal(dup.caution.referencePiece, '');
assert.equal(dup.caution.encaisse, false);
assert.equal(dup.lutherieSpec.sectionId, undefined);
assert.equal(buildDuplicatedInstrumentFormData({ ...sourceForm, nom: 'Sans numéro' }).nom, '');

// 4. Baptême, seeds démo & clés i18n FR | PT-BR
const baptized = buildBaptizedInstrumentPayload({
  groupId: 'grp_a',
  model: { id: 'm1', nom: 'Alfaia 20', type: 'Alfaia', diameterInches: 20, lutherieSpec: { tensionSystem: 'rope', lugCount: 8 } },
  formData: { nom: 'Alfaia #07', kitAccessoires: 'Mailloches, Sangle' },
  settingsData: { universeId: 'maracatu' }
});
assert.equal(baptized.modelId, 'm1');
assert.equal(baptized.diameterInches, 20);
assert.equal(baptized.lutherieSpec.diameterInches, 20);
assert.equal(baptized.lutherieSpec.tensionSystem, 'rope');

const luthSeed = buildDemoLutherieSeed();
const logSeed = buildDemoLogisticsSeed();
assert.ok(luthSeed.instrument_models.every((m) => !('diametrePouces' in m) && !('nbTirants' in m)));
assert.ok(logSeed.inventory.every((i) => ['Alfaia', 'Caixa', 'Tarol', 'Gonguê', 'Agbê'].includes(i.type)));
assert.ok(logSeed.inventory.some((i) => i.type === 'Tarol' && i.lutherieSpec?.diameterInches === 12));

const newKeys = [
  'familyAccessoire', 'lutherieMembraneLabel', 'lutherieMembraneUnspecified',
  'lutherieMembraneNatural', 'lutherieMembraneSynthetic', 'lutherieCopySpecsBtn',
  'lutherieSpecsCopied', 'lutheriePasteSpecsBtn', 'saveAndDuplicateBtn', 'lutherieDiameterQuickHint'
];
for (const k of newKeys) {
  assert.ok(fr.inventory[k] && String(fr.inventory[k]).trim(), `Clé FR manquante: inventory.${k}`);
  assert.ok(pt.inventory[k] && String(pt.inventory[k]).trim(), `Clé PT manquante: inventory.${k}`);
}
console.log('✅ Lot 1A : toutes les assertions de contrat passent !');
