import fs from 'fs';
import path from 'path';
import assert from 'assert';
import {
  normalizeString,
  findMatchingPreset,
  findMatchingToada,
  findMatchingCultureDoc,
  findMatchingChoreography,
  buildResolutionDictionaries,
  resolvePieceLiveTechnicalData,
  getPieceTablature
} from '../src/utils/repertoireMatcher.js';

console.log("===============================================================");
console.log("🧪 DÉBUT DU TEST : ARCHITECTURE RÉACTIVE DU RÉPERTOIRE (LIAISON VIVANTE)");
console.log("===============================================================\n");

const baseDir = process.cwd();

// --- Test 1 : Normalisation de chaînes (accents, ponctuation, casse) ---
console.log("▶️ Test 1 : Normalisation de chaîne (normalizeString)");
assert.strictEqual(normalizeString("Baque de Luanda"), "baquedeluanda");
assert.strictEqual(normalizeString("Convenção nº 2 (4)"), "convencaon24");
assert.strictEqual(normalizeString("  Étoile / Forró !  "), "etoileforro");
console.log("  ✅ [PASS] normalizeString valide.");

// --- Test 2 : Appariement automatique et non destructif ---
console.log("\n▶️ Test 2 : Appariement automatique par identifiant et par titre");
const mockPresets = [
  { id: 'seq_101', titre: 'Fatras', audioUrl: 'https://storage/audio1.mp3', parsedData: { bpm: 120, pistes: [] } },
  { id: 'seq_102', displayTitle: 'Virada Baque_Sol', parsedData: { bpm: 130 } }
];

const match1 = findMatchingPreset('Fatras', mockPresets);
assert.strictEqual(match1?.id, 'seq_101', "Recherche par titre Fatras doit trouver seq_101");

const match2 = findMatchingPreset({ sequenceurId: 'seq_102', titre: 'Inconnu' }, mockPresets);
assert.strictEqual(match2?.id, 'seq_102', "Recherche par ID direct doit primer sur le titre");

const mockToadas = [
  { id: 'song_55', titre: 'Fatras de Noël', audioUrl: 'https://varal/toada.mp3' }
];
const matchToada = findMatchingToada('fatras de noel', mockToadas);
assert.strictEqual(matchToada?.id, 'song_55', "Recherche de Toada normalisée doit fonctionner");

const mockChoreos = [
  { id: 'choreo_99', nom: 'Virada Baque_Sol', sequenceurId: 'seq_102' }
];
const matchChoreo = findMatchingChoreography({ sequenceurId: 'seq_102' }, mockChoreos);
assert.strictEqual(matchChoreo?.id, 'choreo_99', "Recherche de chorégraphie par sequenceurId doit matcher");
console.log("  ✅ [PASS] Fonctions d'appariement validées.");

// --- Test 3 : Résolution vivante mémoïsée & calcul paresseux de la tablature ---
console.log("\n▶️ Test 3 : Résolution vivante mémoïsée & calcul paresseux (lazy)");
const dicts = buildResolutionDictionaries({
  catalogRhythms: mockPresets,
  toadasList: mockToadas,
  cultureDocsList: [],
  choreographies: mockChoreos
});

const pieceSample = {
  id: 'piece_1',
  titre: 'Fatras',
  sequenceurId: 'seq_101',
  notes: 'Consignes de répétition'
};

const resolved = resolvePieceLiveTechnicalData(pieceSample, dicts);
assert.strictEqual(resolved.hasSequencer, true, "hasSequencer doit être vrai");
assert.strictEqual(resolved.hasAudio, true, "hasAudio doit être vrai car hérité du preset");
assert.strictEqual(resolved.activeAudioUrl, 'https://storage/audio1.mp3', "Audio doit provenir du preset");
assert.strictEqual(resolved.hasTablature, true, "hasTablature doit être vrai");

// Vérification du calcul paresseux : getPieceTablature génère la tablature au clic
const tabText = getPieceTablature(resolved);
assert(typeof tabText === 'string', "getPieceTablature doit retourner une chaîne");
console.log("  ✅ [PASS] Résolution vivante et calcul paresseux de tablature validés.");

// --- Test 4 : Contrôle statique de RepertoirePieceModal.jsx ---
console.log("\n▶️ Test 4 : Contrôle statique de RepertoirePieceModal.jsx");
const modalPath = path.join(baseDir, 'src/components/mestre/RepertoirePieceModal.jsx');
const modalCode = fs.readFileSync(modalPath, 'utf8');

assert(modalCode.includes('repertoireMatcher'), "RepertoirePieceModal doit importer repertoireMatcher");
assert(modalCode.includes('useRepertoireVaralDocs'), "RepertoirePieceModal doit utiliser useRepertoireVaralDocs");
assert(modalCode.includes('sequenceurId: matchedSeqId || null'), "sequenceurId doit valoir null si vide");
assert(modalCode.includes('cleanFirestorePayload'), "Le payload doit être assaini avec cleanFirestorePayload");
console.log("  ✅ [PASS] RepertoirePieceModal respecte l'architecture réactive.");

// --- Test 5 : Contrôle statique de l'architecture réactive (MestreRepertoireView -> hooks & tiroirs) ---
console.log("\n▶️ Test 5 : Contrôle statique de MestreRepertoireView et de ses hooks/tiroirs");
const viewCode = fs.readFileSync(path.join(baseDir, 'src/components/mestre/MestreRepertoireView.jsx'), 'utf8');
const catalogCode = fs.readFileSync(path.join(baseDir, 'src/hooks/useRepertoireCatalog.js'), 'utf8');
const modalsHookCode = fs.readFileSync(path.join(baseDir, 'src/hooks/useMestreRepertoireModals.js'), 'utf8');
const pupitrePanelCode = fs.readFileSync(path.join(baseDir, 'src/components/repertoire/RepertoirePupitrePanel.jsx'), 'utf8');
const trainDrawerCode = fs.readFileSync(path.join(baseDir, 'src/components/repertoire/PupitreTrainDrawer.jsx'), 'utf8');
const ecosystemUrlsCode = fs.readFileSync(path.join(baseDir, 'src/constants/ecosystemUrls.js'), 'utf8');

assert(
  viewCode.includes('useRepertoireCatalog') &&
  catalogCode.includes('buildResolutionDictionaries') &&
  catalogCode.includes('resolvePieceLiveTechnicalData'),
  "MestreRepertoireView doit utiliser useRepertoireCatalog construisant les dictionnaires mémoïsés et résolvant les morceaux"
);
assert(
  viewCode.includes('useMestreRepertoireModals') &&
  viewCode.includes('onOpenTablature={modalCtrl.handleOpenTablature}') &&
  modalsHookCode.includes('getPieceTablature'),
  "MestreRepertoireView doit câbler handleOpenTablature -> getPieceTablature via useMestreRepertoireModals"
);
assert(
  viewCode.includes('<RepertoirePupitrePanel') &&
  pupitrePanelCode.includes('<PupitreTrainDrawer') &&
  trainDrawerCode.includes('launchDancador') &&
  ecosystemUrlsCode.includes('https://dancador.o-girador.com'),
  "Le tiroir PupitreTrainDrawer doit proposer le lien Dançador via launchDancador -> ecosystemUrls (https://dancador.o-girador.com)"
);
console.log("  ✅ [PASS] Architecture réactive vivante et passerelle Dançador validées.");

console.log("\n===============================================================");
console.log("🏆 SUCCÈS TOTAL : TOUTES LES ASSERTIONS DU RÉPERTOIRE RÉACTIF SONT VALIDÉES !");
console.log("===============================================================\n");
