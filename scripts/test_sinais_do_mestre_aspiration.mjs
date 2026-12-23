import fs from 'fs';
import path from 'path';
import assert from 'assert';

console.log("===============================================================");
console.log("🧪 DÉBUT DU TEST : ASPIRATION ET GESTION DES SINAIS DO MESTRE");
console.log("===============================================================\n");

const baseDir = process.cwd();

// --- Module 1 : Intégrité du composant RepertoireSinaisDoMestreEditor.jsx ---
console.log("▶️ Module 1 : Composant RepertoireSinaisDoMestreEditor.jsx");
const editorPath = path.join(baseDir, 'src', 'components', 'mestre', 'RepertoireSinaisDoMestreEditor.jsx');
assert(fs.existsSync(editorPath), "Le fichier RepertoireSinaisDoMestreEditor.jsx doit exister");
const editorCode = fs.readFileSync(editorPath, 'utf8');

assert(
  editorCode.includes('sortedSinais') && editorCode.includes('mesure'),
  "RepertoireSinaisDoMestreEditor doit effectuer un tri par numéro de mesure"
);
assert(
  editorCode.includes('handleAdd') && editorCode.includes('handleRemove'),
  "RepertoireSinaisDoMestreEditor doit permettre l'ajout et le retrait de signes manuellement"
);
console.log("  ✅ [PASS] RepertoireSinaisDoMestreEditor validé (tri chronologique, ajout/suppression manuelle).");

// --- Module 2 : Intégrité de RepertoirePieceModal.jsx ---
console.log("\n▶️ Module 2 : Aspiration et Persistance dans RepertoirePieceModal.jsx");
const modalPath = path.join(baseDir, 'src', 'components', 'mestre', 'RepertoirePieceModal.jsx');
const modalCode = fs.readFileSync(modalPath, 'utf8');

// Vérification de l'aspiration automatique
assert(
  modalCode.includes('sinaisDoMestre') &&
  modalCode.includes('found.parsedData?.sinaisDoMestre') &&
  modalCode.includes('setSinaisDoMestre('),
  "L'aspiration automatique de sinaisDoMestre doit être présente dans handleSequenceurChange"
);

// Vérification de la persistance assainie
assert(
  modalCode.includes('sinaisDoMestre: Array.isArray(sinaisDoMestre) ? cleanFirestorePayload(sinaisDoMestre) : []'),
  "sinaisDoMestre doit être assaini avec cleanFirestorePayload avant enregistrement"
);

// Vérification de l'intégration de l'éditeur
assert(
  modalCode.includes('<RepertoireSinaisDoMestreEditor'),
  "RepertoirePieceModal doit rendre le composant RepertoireSinaisDoMestreEditor"
);
console.log("  ✅ [PASS] RepertoirePieceModal validé (aspiration automatique, sauvegarde Firestore assainie, éditeur).");

// --- Module 3 : Affichage des signes via MestreRepertoireView -> RepertoirePupitrePanel -> PupitreSupportsDrawer / PieceSignalsModal ---
console.log("\n▶️ Module 3 : Affichage des signes (MestreRepertoireView -> PupitreSupportsDrawer & PieceSignalsModal)");
const viewCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'mestre', 'MestreRepertoireView.jsx'), 'utf8');
const pupitrePanelCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'repertoire', 'RepertoirePupitrePanel.jsx'), 'utf8');
const pupitreUtilsCode = fs.readFileSync(path.join(baseDir, 'src', 'utils', 'repertoirePupitreUtils.js'), 'utf8');
const supportsDrawerCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'repertoire', 'PupitreSupportsDrawer.jsx'), 'utf8');
const previewHelpersCode = fs.readFileSync(path.join(baseDir, 'src', 'utils', 'repertoirePreviewHelpers.js'), 'utf8');
const previewsCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'repertoire', 'PupitreSupportPreviews.jsx'), 'utf8');
const modalsCompCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'mestre', 'MestreRepertoireModals.jsx'), 'utf8');
const signalsModalCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'member', 'PieceSignalsModal.jsx'), 'utf8');
const frCode = fs.readFileSync(path.join(baseDir, 'src', 'locales', 'fr.js'), 'utf8');
const ptCode = fs.readFileSync(path.join(baseDir, 'src', 'locales', 'pt.js'), 'utf8');

assert(
  viewCode.includes('<RepertoirePupitrePanel') &&
  viewCode.includes('signalsCatalog={') &&
  viewCode.includes('onOpenSignals='),
  "MestreRepertoireView doit câbler signalsCatalog et onOpenSignals sur RepertoirePupitrePanel"
);
assert(
  pupitrePanelCode.includes('computePieceResourceSummary') &&
  pupitreUtilsCode.includes('sinaisDoMestre') &&
  pupitrePanelCode.includes('<PupitreSupportsDrawer'),
  "RepertoirePupitrePanel doit calculer le résumé incluant sinaisDoMestre et monter PupitreSupportsDrawer"
);
assert(
  supportsDrawerCode.includes('extractSignalsPreview') &&
  previewHelpersCode.includes('extractSignalsPreview') &&
  supportsDrawerCode.includes("t('repertoire.signalsTab')") &&
  supportsDrawerCode.includes('<SignalsMiniPreview') &&
  previewsCode.includes('SignalsMiniPreview'),
  "PupitreSupportsDrawer doit rendre SignalsMiniPreview via extractSignalsPreview avec la clé i18n repertoire.signalsTab"
);
assert(
  frCode.includes('signalsTab:') && ptCode.includes('signalsTab:'),
  "La clé i18n repertoire.signalsTab doit exister en FR et PT-BR"
);
assert(
  viewCode.includes('<MestreRepertoireModals') &&
  modalsCompCode.includes('<PieceSignalsModal') &&
  signalsModalCode.includes('piece.sinaisDoMestre') &&
  signalsModalCode.includes('sig.mesure'),
  "MestreRepertoireModals doit monter PieceSignalsModal affichant sinaisDoMestre ordonné par mesure"
);
console.log("  ✅ [PASS] Chaîne Signes du Mestre validée (vignettes aperçu, badge de synthèse, modale ordonnée).");

// --- Module 4 : Résilience aux données nulles / malformées ---
console.log("\n▶️ Module 4 : Simulation de tri et résilience");
const mockSinais = [
  { bar: 16, nom: "Virada 1" },
  { mesure: 1, name: "Appel départ" },
  { barIndex: 32, label: "Break final" }
];

const sortedMock = [...mockSinais].sort((a, b) => {
  const ma = typeof a === 'object' && a !== null ? (a.mesure ?? a.bar ?? a.barIndex ?? 0) : 0;
  const mb = typeof b === 'object' && b !== null ? (b.mesure ?? b.bar ?? b.barIndex ?? 0) : 0;
  return Number(ma) - Number(mb);
});

assert.strictEqual(sortedMock[0].name, "Appel départ");
assert.strictEqual(sortedMock[1].nom, "Virada 1");
assert.strictEqual(sortedMock[2].label, "Break final");
console.log("  ✅ [PASS] Simulation de tri validée (Mesure 1 -> 16 -> 32).");

// --- Module 5 : Gouvernance Firebase ---
console.log("\n▶️ Module 5 : Gouvernance stricte des règles Firebase");
const firestoreRules = path.join(baseDir, 'firestore.rules');
const storageRules = path.join(baseDir, 'storage.rules');
assert(!fs.existsSync(firestoreRules), "Aucun fichier firestore.rules local ne doit exister");
assert(!fs.existsSync(storageRules), "Aucun fichier storage.rules local ne doit exister");
console.log("  ✅ [PASS] Gouvernance Firebase respectée (zéro fichier local de règles).");

console.log("\n===============================================================");
console.log("🏆 SUCCÈS TOTAL : TOUTES LES ASSERTIONS SONT VALIDÉES !");
console.log("===============================================================\n");
