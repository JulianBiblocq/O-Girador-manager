import fs from 'fs';
import path from 'path';
import assert from 'assert';

console.log("===============================================================");
console.log("🧪 DÉBUT DU TEST : PASSERELLE VIDÉO, HISTOIRE & VARAL CULTURE");
console.log("===============================================================\n");

const baseDir = process.cwd();

// --- Module 1 : Intégrité de CreateCultureFicheModal.jsx ---
console.log("▶️ Module 1 : Validation de CreateCultureFicheModal.jsx");
const modalPath = path.join(baseDir, 'src', 'components', 'mestre', 'CreateCultureFicheModal.jsx');
assert(fs.existsSync(modalPath), "Le fichier CreateCultureFicheModal.jsx doit exister");
const modalCode = fs.readFileSync(modalPath, 'utf8');

// Vérification de la délégation vers buildQuickCultureFicheDoc (chapitres & groupId racine)
const cultureTableUtilsPath = path.join(baseDir, 'src', 'components', 'pedagogy', 'cultureFichesTableUtils.js');
assert(fs.existsSync(cultureTableUtilsPath), "cultureFichesTableUtils.js doit exister");
const cultureTableUtilsCode = fs.readFileSync(cultureTableUtilsPath, 'utf8');

assert(
  modalCode.includes('buildQuickCultureFicheDoc') && modalCode.includes('cultureFichesTableUtils'),
  "CreateCultureFicheModal doit importer et appeler buildQuickCultureFicheDoc"
);
assert(
  cultureTableUtilsCode.includes('chapitres: [') &&
  cultureTableUtilsCode.includes('sousTitre:') &&
  cultureTableUtilsCode.includes('texte:'),
  "La structure des chapitres dans buildQuickCultureFicheDoc doit être un tableau d'objets avec sousTitre et texte"
);
assert(
  cultureTableUtilsCode.includes('groupId,') || cultureTableUtilsCode.includes('groupId:'),
  "Le document généré par buildQuickCultureFicheDoc doit contenir groupId à sa racine"
);

// Vérification du nettoyage anti-undefined
assert(
  modalCode.includes('cleanFirestorePayload'),
  "Le nettoyage anti-undefined doit être appliqué sur le payload"
);

// Vérification de la collection 'documents'
assert(
  modalCode.includes("collection(db, 'documents')"),
  "La cible de stockage doit être la collection racine 'documents'"
);

// Vérification de la liaison sur le morceau de répertoire
assert(
  modalCode.includes('cultureDocId: docRef.id'),
  "L'identifiant de la fiche culture doit être automatiquement lié au morceau (cultureDocId)"
);
console.log("  ✅ [PASS] CreateCultureFicheModal validé (chapitres, groupId racine, clean anti-undefined, liaison auto).");

// --- Module 2 : Intégrité de RepertoirePieceModal.jsx ---
console.log("\n▶️ Module 2 : Validation de RepertoirePieceModal.jsx");
const pieceModalPath = path.join(baseDir, 'src', 'components', 'mestre', 'RepertoirePieceModal.jsx');
const pieceModalCode = fs.readFileSync(pieceModalPath, 'utf8');

// Vérification de l'aspiration automatique
assert(
  pieceModalCode.includes('presetVideo') &&
  pieceModalCode.includes('setVideoUrl('),
  "L'aspiration de la vidéo YouTube doit être présente dans handleSequenceurChange"
);

assert(
  pieceModalCode.includes('presetHistoire') &&
  pieceModalCode.includes('setHistoire('),
  "L'aspiration de l'histoire/contexte doit être présente dans handleSequenceurChange"
);

// Vérification de la persistance Firestore assainie
assert(
  pieceModalCode.includes("videoUrl: (videoUrl || '').trim() || null"),
  "videoUrl doit être assaini contre les undefined"
);
assert(
  pieceModalCode.includes("contexteHistorique: (histoire || '').trim() || null"),
  "contexteHistorique doit être assaini contre les undefined"
);
assert(
  pieceModalCode.includes("histoire: (histoire || '').trim() || null"),
  "histoire doit être assaini contre les undefined"
);

// Vérification de la présence de la passerelle Varal Culture dans l'UI
assert(
  pieceModalCode.includes('CreateCultureFicheModal'),
  "RepertoirePieceModal doit intégrer CreateCultureFicheModal"
);
console.log("  ✅ [PASS] RepertoirePieceModal validé (aspiration vidéo/histoire, nettoyage Firestore, modale passerelle).");

// --- Module 3 : Chaîne MestreRepertoireView -> RepertoirePupitrePanel -> PupitreVideosDrawer / Slots / Modals ---
console.log("\n▶️ Module 3 : Validation de MestreRepertoireView et de l'architecture Split Layout");
const viewPath = path.join(baseDir, 'src', 'components', 'mestre', 'MestreRepertoireView.jsx');
const viewCode = fs.readFileSync(viewPath, 'utf8');
const pupitrePanelCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'repertoire', 'RepertoirePupitrePanel.jsx'), 'utf8');
const videosDrawerCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'repertoire', 'PupitreVideosDrawer.jsx'), 'utf8');
const videoPlayerCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'repertoire', 'PupitreVideoPlayer.jsx'), 'utf8');
const mediaResolverCode = fs.readFileSync(path.join(baseDir, 'src', 'utils', 'repertoireMediaResolver.js'), 'utf8');
const slotsCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'mestre', 'MestreRepertoireSlots.jsx'), 'utf8');
const modalsHookCode = fs.readFileSync(path.join(baseDir, 'src', 'hooks', 'useMestreRepertoireModals.js'), 'utf8');
const modalsCompCode = fs.readFileSync(path.join(baseDir, 'src', 'components', 'mestre', 'MestreRepertoireModals.jsx'), 'utf8');
const frCode = fs.readFileSync(path.join(baseDir, 'src', 'locales', 'fr.js'), 'utf8');
const ptCode = fs.readFileSync(path.join(baseDir, 'src', 'locales', 'pt.js'), 'utf8');

// Vérification du lecteur YouTube responsive dans le tiroir actif PupitreVideosDrawer -> PupitreVideoPlayer
assert(
  viewCode.includes('<RepertoirePupitrePanel') &&
  pupitrePanelCode.includes('<PupitreVideosDrawer') &&
  videosDrawerCode.includes('<PupitreVideoPlayer') &&
  videoPlayerCode.includes('parseYouTubeMedia') &&
  videoPlayerCode.includes('aspect-video'),
  "La chaîne MestreRepertoireView -> RepertoirePupitrePanel -> PupitreVideosDrawer -> PupitreVideoPlayer doit intégrer le lecteur YouTube responsive"
);

// Vérification de l'encart Contexte & Histoire via repertoireMediaResolver + MestreCreateCultureCard
assert(
  mediaResolverCode.includes('contexteHistorique') && mediaResolverCode.includes('activeHistoire'),
  "repertoireMediaResolver doit résoudre contexteHistorique en activeHistoire"
);
assert(
  viewCode.includes('<MestreCreateCultureCard') &&
  slotsCode.includes('piece.activeHistoire') &&
  slotsCode.includes("t('mestre.repertoire.createCultureFromContextTitle')"),
  "MestreRepertoireView doit monter MestreCreateCultureCard affichant activeHistoire et la clé i18n createCultureFromContextTitle"
);
assert(
  frCode.includes('createCultureFromContextTitle:') && ptCode.includes('createCultureFromContextTitle:'),
  "La clé i18n createCultureFromContextTitle doit exister en FR et PT-BR"
);

// Vérification du déclencheur et de la modale CreateCultureFicheModal via useMestreRepertoireModals + MestreRepertoireModals
assert(
  viewCode.includes("modalCtrl.openModal('cultureCreate'") &&
  viewCode.includes('<MestreRepertoireModals') &&
  modalsHookCode.includes('cultureCreate') &&
  modalsCompCode.includes('<CreateCultureFicheModal'),
  "MestreRepertoireView doit câbler cultureCreate via useMestreRepertoireModals et MestreRepertoireModals -> CreateCultureFicheModal"
);
console.log("  ✅ [PASS] Architecture Répertoire validée (lecteur YouTube responsive, encart histoire, modale passerelle).");

// --- Module 4 : Gouvernance des règles Firebase ---
console.log("\n▶️ Module 4 : Gouvernance stricte des règles Firebase");
const firestoreRules = path.join(baseDir, 'firestore.rules');
const storageRules = path.join(baseDir, 'storage.rules');
assert(!fs.existsSync(firestoreRules), "Aucun fichier firestore.rules local ne doit exister");
assert(!fs.existsSync(storageRules), "Aucun fichier storage.rules local ne doit exister");
console.log("  ✅ [PASS] Gouvernance Firebase respectée (aucun fichier local de règles).");

console.log("\n===============================================================");
console.log("🏆 SUCCÈS TOTAL : TOUTES LES SPÉCIFICATIONS SONT VALIDÉES !");
console.log("===============================================================\n");
