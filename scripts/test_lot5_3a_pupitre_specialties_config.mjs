/**
 * Suite de tests unitaires — Lot 5.3-A : Moteur de Sous-rôles par Pupitre
 * Vérifie la rétrocompatibilité Samambaia, les préréglages multi-univers,
 * le miroir lecture/écriture membre, la persistance d'une désactivation explicite
 * et la parité stricte 1:1 entre src/locales/fr.js et src/locales/pt.js.
 */
import assert from 'node:assert/strict';
import {
  normalizePupitreKey,
  buildRoleAbbr,
  slugifyRoleId,
  resolvePupitreSpecialtiesMap,
  sanitizePupitreSpecialtiesForSave,
  readMemberPupitreRoles,
  buildMemberPupitreRolesPatch,
  getInitialRolesOnMemberValidation
} from '../src/utils/pupitreSpecialtiesUtils.js';
import { getUniverseDefaultPupitreSpecialties } from '../src/constants/universeDefaults.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🧪 Lot 5.3-A — Tests du moteur de sous-rôles par pupitre\n');

// 1. Normalisation des clés canoniques
test('normalizePupitreKey unifie casse, accents et singulier/pluriel des familles connues', () => {
  assert.equal(normalizePupitreKey('Alfaia'), 'alfaias');
  assert.equal(normalizePupitreKey('Alfaias'), 'alfaias');
  assert.equal(normalizePupitreKey('Caixa'), 'caixas');
  assert.equal(normalizePupitreKey('Caixas'), 'caixas');
  assert.equal(normalizePupitreKey('Caixa & Tarol'), 'caixas');
  assert.equal(normalizePupitreKey('Surdo'), 'surdos');
  assert.equal(normalizePupitreKey('Surdos'), 'surdos');
  assert.equal(normalizePupitreKey('Repinique'), 'repiniques');
  assert.equal(normalizePupitreKey('Repiniques'), 'repiniques');
  assert.equal(normalizePupitreKey('Repique'), 'repiniques');
  assert.equal(normalizePupitreKey('Berimbau'), 'berimbaus');
  assert.equal(normalizePupitreKey('Berimbaus'), 'berimbaus');
  assert.equal(normalizePupitreKey('Gonguê'), 'gongue');
  assert.equal(normalizePupitreKey('Sementes'), 'sementes');
  assert.equal(buildRoleAbbr('Marcante'), 'Marc.');
  assert.equal(buildRoleAbbr('Mor'), 'Mor');
  assert.equal(slugifyRoleId('Meião', ['meião']), 'meiao_2');
});

// 2. Repli rétrocompatible Samambaia sans champ pupitreSpecialties en base
const samambaiaLegacyDoc = {
  universeId: 'maracatu',
  instrumentsDisponibles: ['Alfaia', 'Caixa', 'Tarol', 'Gonguê', 'Agbê', 'Mineiro', 'Timbal', 'Chant', 'Danse'],
  linkedInstruments: [{ name: 'Sementes', instruments: ['Agbê', 'Mineiro'] }]
};
const samambaiaMap = resolvePupitreSpecialtiesMap(samambaiaLegacyDoc);

test('Samambaia legacy sans pupitreSpecialties résout Alfaia, Caixas et Sementes correctement', () => {
  assert.equal(samambaiaMap.alfaias.enabled, true);
  assert.equal(samambaiaMap.alfaias.defaultOnValidate, 'marcante');
  assert.equal(samambaiaMap.alfaias.allowNeutralOnStage, false);
  assert.deepEqual(
    samambaiaMap.alfaias.roles.map((r) => r.id),
    ['marcante', 'meião', 'repique']
  );

  assert.equal(samambaiaMap.caixas.enabled, true);
  assert.equal(samambaiaMap.caixas.defaultOnValidate, null);
  assert.equal(samambaiaMap.caixas.allowNeutralOnStage, true);
  assert.deepEqual(
    samambaiaMap.caixas.roles.map((r) => r.id),
    ['caixa', 'tarol']
  );

  assert.equal(samambaiaMap.sementes.enabled, false);
  assert.equal(samambaiaMap.gongue.enabled, false);
  assert.equal(samambaiaMap.timbal.enabled, false);
  assert.equal(samambaiaMap.chant.enabled, false);
});

// 3. Rôles initiaux à la validation d'un membre
test("getInitialRolesOnMemberValidation retourne ['marcante'] pour Alfaia et [] pour Caixas / Sementes", () => {
  assert.deepEqual(getInitialRolesOnMemberValidation('Alfaia', samambaiaMap), ['marcante']);
  assert.deepEqual(getInitialRolesOnMemberValidation('Alfaias', samambaiaMap), ['marcante']);
  assert.deepEqual(getInitialRolesOnMemberValidation('Caixas', samambaiaMap), []);
  assert.deepEqual(getInitialRolesOnMemberValidation('Sementes', samambaiaMap), []);
});

// 4. Lecture / écriture membre rétrocompatible Alfaia (y compris meiao <-> meião)
test('readMemberPupitreRoles & buildMemberPupitreRolesPatch synchronisent Alfaia sans perte', () => {
  const legacyAlfaiaMember = { competencesAlfaia: ['marcante', 'meiao'] };
  assert.deepEqual(
    readMemberPupitreRoles(legacyAlfaiaMember, 'Alfaia', samambaiaMap),
    ['marcante', 'meião']
  );

  const oldInstrumentMember = { instrument: 'Alfaia Repique' };
  assert.deepEqual(
    readMemberPupitreRoles(oldInstrumentMember, 'Alfaia', samambaiaMap),
    ['repique']
  );

  const patch = buildMemberPupitreRolesPatch(
    legacyAlfaiaMember,
    'Alfaias',
    ['meiao', 'repique', 'inconnu'],
    samambaiaMap
  );
  assert.deepEqual(patch.specialitesPupitres.alfaias, ['meião', 'repique']);
  assert.deepEqual(patch.competencesAlfaia, ['meião', 'repique']);

  const merged = { ...legacyAlfaiaMember, ...patch };
  assert.deepEqual(readMemberPupitreRoles(merged, 'Alfaia', samambaiaMap), ['meião', 'repique']);
});

// 5. Lecture / écriture membre rétrocompatible Caixas (simple, multiple et vide)
test('readMemberPupitreRoles & buildMemberPupitreRolesPatch synchronisent Caixas (simple, multiple, vide)', () => {
  const legacyTarolMember = { sousInstrument: 'Tarol', attributionCaixa: 'Tarol', attributionCaixas: 'tarol' };
  assert.deepEqual(readMemberPupitreRoles(legacyTarolMember, 'Caixas', samambaiaMap), ['tarol']);

  const legacyEmptyMember = { sousInstrument: '', attributionCaixa: '', attributionCaixas: '' };
  assert.deepEqual(readMemberPupitreRoles(legacyEmptyMember, 'Caixas', samambaiaMap), []);

  // Sélection simple Caixa
  const singlePatch = buildMemberPupitreRolesPatch(legacyEmptyMember, 'Caixas', ['caixa'], samambaiaMap);
  assert.deepEqual(singlePatch.specialitesPupitres.caixas, ['caixa']);
  assert.equal(singlePatch.sousInstrument, 'Caixa');
  assert.equal(singlePatch.attributionCaixa, 'Caixa');
  assert.equal(singlePatch.attributionCaixas, 'caixa');

  // Sélection multiple ['caixa', 'tarol'] : conservée sans perte dans specialitesPupitres, legacy vidé
  const multiPatch = buildMemberPupitreRolesPatch(legacyTarolMember, 'Caixas', ['caixa', 'tarol'], samambaiaMap);
  assert.deepEqual(multiPatch.specialitesPupitres.caixas, ['caixa', 'tarol']);
  assert.equal(multiPatch.sousInstrument, '');
  assert.equal(multiPatch.attributionCaixa, '');
  assert.equal(multiPatch.attributionCaixas, '');
  assert.deepEqual(
    readMemberPupitreRoles({ ...legacyTarolMember, ...multiPatch }, 'Caixas', samambaiaMap),
    ['caixa', 'tarol']
  );

  // Sélection vide [] : état neutre préservé
  const emptyPatch = buildMemberPupitreRolesPatch(legacyTarolMember, 'Caixas', [], samambaiaMap);
  assert.deepEqual(emptyPatch.specialitesPupitres.caixas, []);
  assert.equal(emptyPatch.sousInstrument, '');
  assert.equal(emptyPatch.attributionCaixa, '');
  assert.equal(emptyPatch.attributionCaixas, '');
  assert.deepEqual(
    readMemberPupitreRoles({ ...legacyTarolMember, ...emptyPatch }, 'Caixas', samambaiaMap),
    []
  );
});

// 6. Désactivation explicite par un admin respectée (non écrasée par fallback)
test('Désactivation explicite (enabled: false) sur Alfaia et Caixas est persistée et respectée', () => {
  const edited = {
    ...samambaiaMap,
    alfaias: { ...samambaiaMap.alfaias, enabled: false },
    caixas: { ...samambaiaMap.caixas, enabled: false }
  };
  const savedPayload = sanitizePupitreSpecialtiesForSave(edited);
  const reloaded = resolvePupitreSpecialtiesMap({
    ...samambaiaLegacyDoc,
    pupitreSpecialties: savedPayload
  });
  assert.equal(reloaded.alfaias.enabled, false);
  assert.equal(reloaded.caixas.enabled, false);
  assert.deepEqual(getInitialRolesOnMemberValidation('Alfaia', reloaded), []);
});

// 7. Préréglages multi-univers
test('Préréglages multi-univers couvrent batucada, samba, sambareggae et capoeira', () => {
  const batucada = getUniverseDefaultPupitreSpecialties('batucada');
  assert.equal(batucada.surdos.enabled, true);
  assert.equal(batucada.surdos.allowNeutralOnStage, true);
  assert.equal(batucada.surdos.defaultOnValidate, null);
  assert.equal(batucada.repiniques.enabled, true);

  const samba = getUniverseDefaultPupitreSpecialties('samba');
  assert.equal(samba.surdos.roles.length, 3);
  assert.equal(samba.repiniques.roles.length, 3);

  const sambareggae = getUniverseDefaultPupitreSpecialties('sambareggae');
  assert.equal(sambareggae.surdos.roles.length, 3);

  const capoeira = getUniverseDefaultPupitreSpecialties('capoeira');
  assert.deepEqual(
    capoeira.berimbaus.roles.map((r) => r.id),
    ['gunga', 'medio', 'viola']
  );
});

// 8. Parité stricte 1:1 entre src/locales/fr.js et src/locales/pt.js
function collectLeafKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

test('Parité stricte 1:1 entre src/locales/fr.js et src/locales/pt.js (dont pupitreSpecialties)', () => {
  const frKeys = new Set(collectLeafKeys(fr));
  const ptKeys = new Set(collectLeafKeys(pt));
  const missingInPt = [...frKeys].filter((k) => !ptKeys.has(k));
  const missingInFr = [...ptKeys].filter((k) => !frKeys.has(k));
  assert.deepEqual(missingInPt, [], `Clés manquantes dans pt.js : ${missingInPt.join(', ')}`);
  assert.deepEqual(missingInFr, [], `Clés manquantes dans fr.js : ${missingInFr.join(', ')}`);

  const expectedSectionKeys = [
    'cardTitle',
    'cardDescription',
    'drawerTitle',
    'noSubRoles',
    'activeCount',
    'activeWithDefault',
    'enableToggle',
    'rolesListLabel',
    'labelPlaceholder',
    'abbrPlaceholder',
    'deleteRole',
    'newRolePlaceholder',
    'newAbbrPlaceholder',
    'addRole',
    'defaultOnValidateLabel',
    'defaultNoneOption',
    'allowNeutralLabel',
    'allowNeutralHelp'
  ];
  for (const key of expectedSectionKeys) {
    assert.ok(fr.settings?.organization?.pupitreSpecialties?.[key], `Clé FR manquante: ${key}`);
    assert.ok(pt.settings?.organization?.pupitreSpecialties?.[key], `Clé PT manquante: ${key}`);
  }
});

console.log(`\n🎉 Tous les tests Lot 5.3-A sont passés (${passed}/${passed}) !`);
