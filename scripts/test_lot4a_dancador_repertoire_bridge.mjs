import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildDancadorUrl,
  canEditDancadorFromOrganizador,
} from '../src/utils/dancadorLauncher.js';
import {
  extractChoreoStepIds,
  getChoreoRepertoirePieceId,
  getChoreoTitle,
  normalizeDancadorChoreography,
} from '../src/utils/dancadorChoreoNormalizer.js';
import { buildPieceDanceAndPostureQuestions } from '../src/utils/danceQuizBuilder.js';
import { buildResolutionDictionaries } from '../src/utils/repertoireDictionaries.js';
import { resolvePieceLiveTechnicalData } from '../src/utils/repertoireMatcher.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

console.log('TEST SUITE : LOT 4A — LANCEUR DANÇADOR OPTION B, NORMALISEUR /choreographies & TOLÉRANCE DE CASSE\n');

// 1. Droits d'édition Option B (canEditDancadorFromOrganizador)
assert.equal(canEditDancadorFromOrganizador({ isMestre: true, isSimulated: false }), true);
assert.equal(canEditDancadorFromOrganizador({ isMestre: true, isSimulated: true }), false);
assert.equal(canEditDancadorFromOrganizador({ profileData: { role: 'mestre', isSimulated: true } }), false);
assert.equal(canEditDancadorFromOrganizador({ profileData: { role: 'admin' } }), true);
assert.equal(canEditDancadorFromOrganizador({ profileData: { role: 'sysadmin' } }), true);
assert.equal(canEditDancadorFromOrganizador({ profileData: { role: 'membre', canWriteDansador: true } }), true);
assert.equal(canEditDancadorFromOrganizador({ profileData: { role: 'membre', tags: ['Référent Danse'] } }), true);
assert.equal(canEditDancadorFromOrganizador({ profileData: { role: 'membre', tags: ['Mestra de Dança'] } }), true);
assert.equal(canEditDancadorFromOrganizador({ profileData: { role: 'membre', tags: ['Alfaia'] } }), false);
assert.equal(canEditDancadorFromOrganizador({ profileData: null, isMestre: false }), false);

// 2. buildDancadorUrl : paramètres étendus, normalisation minuscule et omission des vides
const editUrl = buildDancadorUrl({
  choreoId: 'ch_1',
  groupId: 'Nacao-Sol',
  pieceId: 'piece_9',
  presetId: 'preset_42',
  audioMasterId: 'nacao-sol_preset_42',
  mode: 'edit',
});
assert.equal(
  editUrl,
  'https://dancador.o-girador.com?choreoId=ch_1&groupId=nacao-sol&pieceId=piece_9&presetId=preset_42&audioMasterId=nacao-sol_preset_42&mode=edit'
);

const studentUrl = buildDancadorUrl({ choreoId: 'ch_1', groupId: 'Nacao-Sol', pieceId: 'piece_9', mode: 'student' });
assert.equal(studentUrl, 'https://dancador.o-girador.com?choreoId=ch_1&groupId=nacao-sol&pieceId=piece_9&mode=student');

const createUrl = buildDancadorUrl({ pieceId: 'piece_9', presetId: 'preset_42', groupId: 'Nacao-Sol', mode: 'edit' });
assert.equal(createUrl, 'https://dancador.o-girador.com?groupId=nacao-sol&pieceId=piece_9&presetId=preset_42&mode=edit');

const stepUrl = buildDancadorUrl({ stepId: 'st_7', groupId: 'Nacao-Sol', pieceId: 'piece_9', mode: 'student' });
assert.equal(stepUrl, 'https://dancador.o-girador.com/player/step/st_7?groupId=nacao-sol&pieceId=piece_9&mode=student');

// 3. Normaliseur /choreographies (schéma réel Dançador + repli legacy)
const realDancadorDoc = {
  id: 'choreo_real_1',
  title: 'Cortejo de Oxum',
  blocks: [
    { pasId: 'step_abebe', start: 0 },
    { pasId: 'step_onda', start: 4 },
    { pasId: 'step_abebe', start: 8 },
  ],
  repertoirePieceId: 'piece_oxum',
  presetId: 'preset_oxum',
};
const normalizedReal = normalizeDancadorChoreography(realDancadorDoc);
assert.equal(normalizedReal.title, 'Cortejo de Oxum');
assert.equal(normalizedReal.nom, 'Cortejo de Oxum');
assert.equal(normalizedReal.blocksCount, 3);
assert.deepStrictEqual(normalizedReal.stepIds, ['step_abebe', 'step_onda']);
assert.equal(normalizedReal.repertoirePieceId, 'piece_oxum');
assert.equal(normalizedReal.presetId, 'preset_oxum');

const legacyDoc = {
  id: 'choreo_legacy_1',
  nom: 'Ancienne Danse',
  elements: [{ type: 'step', stepId: 'step_old' }, { type: 'formation', stepId: 'form_1' }],
};
assert.equal(getChoreoTitle(legacyDoc), 'Ancienne Danse');
assert.deepStrictEqual(extractChoreoStepIds(legacyDoc), ['step_old']);
assert.equal(getChoreoRepertoirePieceId(realDancadorDoc), 'piece_oxum');

// 4. Appariement Répertoire + Quiz Danse sur schéma réel Dançador
const dicts = buildResolutionDictionaries({ choreographies: [realDancadorDoc] });
const resolvedPiece = resolvePieceLiveTechnicalData({ id: 'piece_oxum', titre: 'Alvorada Dourada' }, dicts);
assert.equal(resolvedPiece.activeChoreography?.id, 'choreo_real_1');
assert.equal(resolvedPiece.hasChoreography, true);

const quizQs = buildPieceDanceAndPostureQuestions(
  { id: 'piece_oxum', titre: 'Alvorada Dourada' },
  {
    allChoreographies: [realDancadorDoc],
    stepsData: [{ id: 'step_abebe', nom: 'Pas Abebé' }, { id: 'step_onda', nom: 'Ondulation Royale' }],
  }
);
assert.ok(quizQs.length >= 1, 'Le quiz doit être généré depuis un document Dançador lié par repertoirePieceId');
assert.equal(quizQs[0].correctAnswer, 'Pas Abebé');

// 5. Contrôles statiques : tolérance de casse useDancadorData, câblage Option B & EventRevisionDanceTab
const hookSrc = readText('src/hooks/useDancadorData.js');
assert.ok(hookSrc.includes('buildDancadorGroupCaseVariants'));
assert.ok(hookSrc.includes("subscribeField('tenantId')"));
assert.ok(hookSrc.includes("subscribeField('groupId')"));
assert.ok(hookSrc.includes('isDemoMode()') && hookSrc.includes('isBlockedByOnboardingSas'));

const drawerSrc = readText('src/components/repertoire/PupitreTrainDrawer.jsx');
assert.ok(drawerSrc.includes('canEditDancadorFromOrganizador'));
assert.ok(drawerSrc.includes("mode: canEditDancador ? 'edit' : 'student'"));
assert.ok(drawerSrc.includes('btnCreateDancadorChoreo'));
assert.ok(drawerSrc.includes('getChoreoTitle'));

const agendaTabSrc = readText('src/components/event-details/revision/EventRevisionDanceTab.jsx');
assert.ok(agendaTabSrc.includes('normalizeDancadorChoreography'));
assert.ok(agendaTabSrc.includes("mode: 'student'"));
assert.ok(agendaTabSrc.includes('pieceId: linkedPieceId'));

// 6. Parité i18n FR | PT-BR & Règle 0
for (const key of ['btnCreateDancadorChoreo', 'tooltipCreateDancadorChoreo']) {
  assert.ok(fr.repertoire[key] && String(fr.repertoire[key]).trim(), `Clé FR manquante : repertoire.${key}`);
  assert.ok(pt.repertoire[key] && String(pt.repertoire[key]).trim(), `Clé PT manquante : repertoire.${key}`);
}
const forbiddenRule0 = new RegExp(`O Girador Dança|Dançad'${'Or'}`, 'i');
for (const rel of [
  'src/utils/dancadorLauncher.js',
  'src/utils/dancadorChoreoNormalizer.js',
  'src/components/repertoire/PupitreTrainDrawer.jsx',
  'src/components/event-details/revision/EventRevisionDanceTab.jsx',
]) {
  assert.ok(!forbiddenRule0.test(readText(rel)), `Violation Règle 0 dans ${rel}`);
}

console.log('✅ Lot 4A Organizador : toutes les assertions passent !');
