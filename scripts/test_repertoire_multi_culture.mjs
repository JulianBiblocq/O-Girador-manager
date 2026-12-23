import fs from 'fs';
import path from 'path';
import assert from 'assert';
import {
  findMatchingCultureDoc,
  buildResolutionDictionaries,
  resolvePieceLiveTechnicalData
} from '../src/utils/repertoireMatcher.js';

console.log("===============================================================");
console.log("🧪 DÉBUT DU TEST : MULTI-LIAISON DES FICHES CULTURE (RÉPERTOIRE)");
console.log("===============================================================\n");

const baseDir = process.cwd();

// --- Test 1 : findMatchingCultureDoc supporte cultureDocIds et cultureDocId ---
console.log("▶️ Test 1 : findMatchingCultureDoc avec cultureDocIds et cultureDocId");
const mockCultureList = [
  { id: 'cult_1', titre: 'Obaluaê', texte: 'Divinité de la terre et de la guérison.' },
  { id: 'cult_2', titre: 'Nação Porto Rico', texte: 'Fondée en 1916 à Recife.' },
  { id: 'cult_3', titre: 'Maracatu de Baque Virado', texte: 'Tradition afro-brésilienne.' }
];

// A. Via tableau cultureDocIds
const matchArray = findMatchingCultureDoc({ cultureDocIds: ['cult_2', 'cult_1'] }, mockCultureList);
assert.strictEqual(matchArray?.id, 'cult_2', "Doit trouver le premier id du tableau cultureDocIds");

// B. Via ancien cultureDocId unique
const matchLegacy = findMatchingCultureDoc({ cultureDocId: 'cult_3' }, mockCultureList);
assert.strictEqual(matchLegacy?.id, 'cult_3', "Doit trouver via cultureDocId historique");

// C. Via titre normalisé
const matchTitle = findMatchingCultureDoc('Obaluae', mockCultureList);
assert.strictEqual(matchTitle?.id, 'cult_1', "Doit trouver par titre sans accent");
console.log("  ✅ [PASS] findMatchingCultureDoc validé.");

// --- Test 2 : Résolution dynamique multi-fiches dans resolvePieceLiveTechnicalData ---
console.log("\n▶️ Test 2 : Résolution dynamique multi-fiches dans resolvePieceLiveTechnicalData");
const dicts = buildResolutionDictionaries({
  catalogRhythms: [],
  toadasList: [],
  cultureDocsList: mockCultureList,
  choreographies: []
});

// A. Morceau avec plusieurs fiches culturelles
const pieceMulti = {
  id: 'piece_opanije',
  titre: 'Opanijé',
  cultureDocIds: ['cult_1', 'cult_2']
};
const resMulti = resolvePieceLiveTechnicalData(pieceMulti, dicts);
assert.strictEqual(resMulti.hasCulture, true, "hasCulture doit valoir true");
assert.strictEqual(Array.isArray(resMulti.activeCultureDocs), true, "activeCultureDocs doit être un tableau");
assert.strictEqual(resMulti.activeCultureDocs.length, 2, "Doit avoir résolu 2 fiches culture");
assert.strictEqual(resMulti.activeCultureDocs[0].id, 'cult_1');
assert.strictEqual(resMulti.activeCultureDocs[1].id, 'cult_2');
assert.strictEqual(resMulti.activeCultureDoc?.id, 'cult_1', "activeCultureDoc doit pointer sur la première pour rétrocompatibilité");
assert(resMulti.activeHistoire.includes('Obaluaê') || resMulti.activeHistoire.includes('guérison'), "L'histoire active doit intégrer les textes culturels");
assert(resMulti.activeHistoire.includes('1916') || resMulti.activeHistoire.includes('Recife'), "L'histoire active doit agréger les fiches culturelles");

// B. Morceau rétrocompatible avec ancien champ cultureDocId
const pieceLegacy = {
  id: 'piece_baque',
  titre: 'Baque Luanda',
  cultureDocId: 'cult_3'
};
const resLegacy = resolvePieceLiveTechnicalData(pieceLegacy, dicts);
assert.strictEqual(resLegacy.hasCulture, true, "hasCulture doit valoir true pour ancien cultureDocId");
assert.strictEqual(resLegacy.activeCultureDocs.length, 1, "Doit résoudre 1 fiche culture");
assert.strictEqual(resLegacy.activeCultureDocs[0].id, 'cult_3');
assert.strictEqual(resLegacy.activeCultureDoc?.id, 'cult_3');

// C. Morceau sans fiche culturelle
const pieceNone = {
  id: 'piece_none',
  titre: 'Morceau Inconnu'
};
const resNone = resolvePieceLiveTechnicalData(pieceNone, dicts);
assert.strictEqual(resNone.hasCulture, false, "hasCulture doit valoir false sans fiche");
assert.strictEqual(resNone.activeCultureDocs.length, 0);
assert.strictEqual(resNone.activeCultureDoc, null);
console.log("  ✅ [PASS] Résolution vivante multi-fiches et rétrocompatibilité validées.");

// --- Test 3 : Contrôle statique de RepertoirePieceModal.jsx & RepertoireCulturePicker.jsx ---
console.log("\n▶️ Test 3 : Contrôle statique de RepertoirePieceModal.jsx & RepertoireCulturePicker.jsx");
const modalPath = path.join(baseDir, 'src/components/mestre/RepertoirePieceModal.jsx');
const modalCode = fs.readFileSync(modalPath, 'utf8');
const pickerCode = fs.readFileSync(path.join(baseDir, 'src/components/mestre/RepertoireCulturePicker.jsx'), 'utf8');
const frCode = fs.readFileSync(path.join(baseDir, 'src/locales/fr.js'), 'utf8');
const ptCode = fs.readFileSync(path.join(baseDir, 'src/locales/pt.js'), 'utf8');

assert(modalCode.includes('selectedCultureIds'), "RepertoirePieceModal doit gérer l'état selectedCultureIds");
assert(modalCode.includes('cultureDocIds: Array.from'), "RepertoirePieceModal doit persister cultureDocIds dédoublonné");
assert(
  modalCode.includes('<RepertoireCulturePicker') &&
  pickerCode.includes("t('mestre.repertoire.detachCultureSheetTitle')") &&
  pickerCode.includes("t('repertoire.fieldCultureDocs')") &&
  pickerCode.includes("t('repertoire.addCultureDocPlaceholder')"),
  "RepertoirePieceModal doit câbler RepertoireCulturePicker avec les clés i18n d'ajout/détachement"
);
assert(
  frCode.includes('detachCultureSheetTitle:') && ptCode.includes('detachCultureSheetTitle:') &&
  frCode.includes('fieldCultureDocs:') && ptCode.includes('fieldCultureDocs:') &&
  frCode.includes('addCultureDocPlaceholder:') && ptCode.includes('addCultureDocPlaceholder:'),
  "Les clés i18n multi-culture doivent exister en FR et PT-BR"
);
console.log("  ✅ [PASS] RepertoirePieceModal & RepertoireCulturePicker respectent la saisie multi-fiches.");

// --- Test 4 : Contrôle statique de la chaîne MestreRepertoireView -> PupitreSupportsDrawer -> PieceCultureModal ---
console.log("\n▶️ Test 4 : Contrôle statique de la chaîne multi-fiches Culture");
const viewCode = fs.readFileSync(path.join(baseDir, 'src/components/mestre/MestreRepertoireView.jsx'), 'utf8');
const pupitrePanelCode = fs.readFileSync(path.join(baseDir, 'src/components/repertoire/RepertoirePupitrePanel.jsx'), 'utf8');
const pupitreUtilsCode = fs.readFileSync(path.join(baseDir, 'src/utils/repertoirePupitreUtils.js'), 'utf8');
const supportsDrawerCode = fs.readFileSync(path.join(baseDir, 'src/components/repertoire/PupitreSupportsDrawer.jsx'), 'utf8');
const previewHelpersCode = fs.readFileSync(path.join(baseDir, 'src/utils/repertoirePreviewHelpers.js'), 'utf8');
const modalsHookCode = fs.readFileSync(path.join(baseDir, 'src/hooks/useMestreRepertoireModals.js'), 'utf8');
const modalsCompCode = fs.readFileSync(path.join(baseDir, 'src/components/mestre/MestreRepertoireModals.jsx'), 'utf8');
const cultureModalCode = fs.readFileSync(path.join(baseDir, 'src/components/member/PieceCultureModal.jsx'), 'utf8');

assert(
  viewCode.includes('onOpenCulture={modalCtrl.handleOpenCulture}') &&
  viewCode.includes('<RepertoirePupitrePanel') &&
  viewCode.includes('<MestreRepertoireModals'),
  "MestreRepertoireView doit câbler onOpenCulture sur RepertoirePupitrePanel et monter MestreRepertoireModals"
);
assert(
  pupitrePanelCode.includes('computePieceResourceSummary') &&
  pupitreUtilsCode.includes('activeCultureDocs') &&
  pupitrePanelCode.includes('<PupitreSupportsDrawer') &&
  supportsDrawerCode.includes('extractCulturePreview') &&
  previewHelpersCode.includes('activeCultureDocs') &&
  supportsDrawerCode.includes('culture.totalCount > 1') &&
  supportsDrawerCode.includes('onOpenCulture('),
  "PupitreSupportsDrawer doit exploiter activeCultureDocs, afficher le badge multi-fiches et appeler onOpenCulture"
);
assert(
  modalsHookCode.includes('handleOpenCulture') &&
  modalsCompCode.includes('<PieceCultureModal') &&
  modalsCompCode.includes('cultureDocs=') &&
  cultureModalCode.includes('docsList.length > 1'),
  "MestreRepertoireModals doit transmettre les fiches multiples à PieceCultureModal"
);
console.log("  ✅ [PASS] Chaîne multi-fiches Culture validée de bout en bout.");

console.log("\n===============================================================");
console.log("🏆 SUCCÈS TOTAL : TOUTES LES ASSERTIONS MULTI-CULTURE SONT VALIDÉES !");
console.log("===============================================================\n");
