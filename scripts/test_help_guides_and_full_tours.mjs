/**
 * Suite de certification — Fiches d'aide bilingues, 4 Parcours Guidés Multi-Onglets,
 * WelcomeTourModal i18n et Finitions Visuelles Étape 2.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { POLE_GUIDES } from '../src/config/poleGuides.js';
import { FULL_TOURS_DEFINITIONS, getAvailableFullTours } from '../src/config/fullToursConfig.js';
import { computePoleTourLayout } from '../src/utils/poleTourPositionUtils.js';
import { buildDemoAssociationSeed } from '../src/demo/seeds/demoAssociationSeed.js';
import { buildDemoUsersSeed } from '../src/demo/seeds/demoUsersSeed.js';
import { buildDemoPedagogySeed } from '../src/demo/seeds/demoPedagogySeed.js';
import { buildDemoVaralSeed } from '../src/demo/seeds/demoVaralSeed.js';
import { buildPieceRevisionQuestions } from '../src/utils/pieceRevisionQuizBuilder.js';
import { generateQuizFromSheet, generateQuizFromSong } from '../src/utils/quizGenerator.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

const srcFiles = walkFiles(path.join(REPO_ROOT, 'src'));
const domTargets = new Set();
for (const filePath of srcFiles) {
  const txt = fs.readFileSync(filePath, 'utf8');
  for (const m of txt.matchAll(/data-tour=(?:"([^"]+)"|'([^']+)')/g)) {
    domTargets.add(m[1] || m[2]);
  }
}

// 1. 100 % des targets POLE_GUIDES & fullToursConfig résolus dans src/**/*.jsx (0 cible cassée)
const missingGuideTargets = [];
for (const [guideId, guide] of Object.entries(POLE_GUIDES)) {
  if (!Array.isArray(guide?.targets)) continue;
  for (const target of guide.targets) {
    if (!domTargets.has(target)) {
      missingGuideTargets.push(`${guideId} -> ${target}`);
    }
  }
}
assert.deepEqual(missingGuideTargets, [], `Cibles POLE_GUIDES introuvables dans le DOM : ${missingGuideTargets.join(', ')}`);

const missingTourTargets = [];
for (const tour of FULL_TOURS_DEFINITIONS) {
  assert.ok(tour.title?.fr && tour.title?.pt, `Titre bilingue requis pour ${tour.id}`);
  assert.ok(tour.description?.fr && tour.description?.pt, `Description bilingue requise pour ${tour.id}`);
  for (const step of tour.steps) {
    assert.ok(step.fr && step.pt, `Texte FR/PT requis sur ${tour.id}:${step.tab}`);
    if (!domTargets.has(step.target)) {
      missingTourTargets.push(`${tour.id}:${step.tab} -> ${step.target}`);
    }
  }
}
assert.deepEqual(missingTourTargets, [], `Cibles fullToursConfig introuvables dans le DOM : ${missingTourTargets.join(', ')}`);

// 2. Guides nettoyés, guides ajoutés & orphelin supprimé
assert.equal('mestre-sequenceur' in POLE_GUIDES, false, 'mestre-sequenceur orphelin doit être supprimé');
assert.equal(fs.existsSync(path.join(REPO_ROOT, 'src/components/pedagogy/MonParcoursGuideBanner.jsx')), false, 'MonParcoursGuideBanner.jsx doit être supprimé');
assert.ok(POLE_GUIDES['config-badges'] && POLE_GUIDES['mon-parcours'] && POLE_GUIDES.atelier, 'Guides config-badges, mon-parcours et atelier requis');
assert.equal(/code\s*PIN/i.test(JSON.stringify(POLE_GUIDES['config-security'])), false, 'config-security ne doit plus mentionner le code PIN');
assert.ok(/EUR\/BRL/.test(POLE_GUIDES['config-identity'].description.fr), 'config-identity doit mentionner EUR/BRL');
assert.ok(/Section Danse/i.test(POLE_GUIDES['config-profile'].description.fr), 'config-profile doit mentionner Section Danse');
assert.ok(/15\s*s/.test(JSON.stringify(POLE_GUIDES.forum)), 'forumGuide doit mentionner la dictée vocale 15 s');
assert.ok(/1\s*clic/i.test(JSON.stringify(POLE_GUIDES['export-annu'])), 'export-annu doit mentionner la validation 1 clic');
assert.ok(/Nations et Mestres/i.test(JSON.stringify(POLE_GUIDES['varal-manager'])), 'varal-manager doit mentionner Nations et Mestres');

// 3. Filtrage RBAC Double Vue strict des 4 parcours complets
const demoAssoc = buildDemoAssociationSeed()[0];
const demoUsers = buildDemoUsersSeed();
const mestre = demoUsers.find((u) => u.id === 'demo_mestre_nachuva');
const gaelle = demoUsers.find((u) => u.id === 'demo_tresoriere_gaelle');
const yann = demoUsers.find((u) => u.id === 'demo_membre_yann');
const secSim = { id: 'sim_sec', role: 'membre', tags: ['secretaire'], isSystemAdmin: false, isSimulated: true };
const stdSim = { id: 'sim_std', role: 'membre', tags: [], isSystemAdmin: false, isSimulated: true };

const yannTours = getAvailableFullTours({ profileData: yann, permissionsMatrice: demoAssoc.permissionsMatrice, tagsDisponibles: demoAssoc.tagsDisponibles }).map((t) => t.id);
assert.deepEqual(yannTours, ['member-first-steps'], `Yann-Bento ne doit voir que member-first-steps (reçu: ${yannTours.join(', ')})`);

const stdSimTours = getAvailableFullTours({ profileData: stdSim, permissionsMatrice: demoAssoc.permissionsMatrice, tagsDisponibles: demoAssoc.tagsDisponibles, isMasterKeyActive: true }).map((t) => t.id);
assert.deepEqual(stdSimTours, ['member-first-steps'], 'Simulation adhérent simple doit neutraliser breakGlass et n’afficher que member-first-steps');

const gaelleTours = getAvailableFullTours({ profileData: gaelle, permissionsMatrice: demoAssoc.permissionsMatrice, tagsDisponibles: demoAssoc.tagsDisponibles }).map((t) => t.id);
assert.deepEqual(gaelleTours, ['member-first-steps', 'treasurer-season-flow'], `Gaëlle-Dandara doit voir member-first-steps + treasurer-season-flow (reçu: ${gaelleTours.join(', ')})`);

const secTours = getAvailableFullTours({ profileData: secSim, permissionsMatrice: demoAssoc.permissionsMatrice, tagsDisponibles: demoAssoc.tagsDisponibles }).map((t) => t.id);
assert.deepEqual(secTours, ['member-first-steps', 'manager-event-lifecycle'], `Secrétaire doit voir member-first-steps + manager-event-lifecycle (reçu: ${secTours.join(', ')})`);

const mestreTours = getAvailableFullTours({ profileData: mestre, permissionsMatrice: demoAssoc.permissionsMatrice, tagsDisponibles: demoAssoc.tagsDisponibles }).map((t) => t.id);
assert.equal(mestreTours.length, 4, `Mestre doit voir les 4 parcours complets (reçu: ${mestreTours.join(', ')})`);

// 4. Parité 1:1 FR === PT-BR & WelcomeTourModal i18n
function flattenKeys(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flattenKeys(v, full));
    else out[full] = v;
  }
  return out;
}
const frFlat = flattenKeys(fr);
const ptFlat = flattenKeys(pt);
assert.deepEqual(Object.keys(frFlat).sort(), Object.keys(ptFlat).sort(), 'Parité stricte des clés FR === PT-BR requise');

const welcomeSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/components/guided-tour/WelcomeTourModal.jsx'), 'utf8');
assert.equal(/Bienvenue chez|Répétitions & Concerts|Maracatus du Nordeste/.test(welcomeSrc), false, 'WelcomeTourModal.jsx ne doit contenir aucun texte FR en dur');

// 5. Zéro alert() sur tout src/
const alertOffenders = [];
for (const filePath of srcFiles) {
  const clean = fs.readFileSync(filePath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  if (/(?:^|[^\w.$])(?:window\.)?alert\s*\(/.test(clean)) alertOffenders.push(path.relative(REPO_ROOT, filePath));
}
assert.deepEqual(alertOffenders, [], `Appels alert() détectés : ${alertOffenders.join(', ')}`);

// 6. Finitions Étape 2 : Mostrador gallery & QCM Démo Baque de Luanda >= 3 questions
assert.ok(Array.isArray(demoAssoc.publicTheme?.galleryPhotos) && demoAssoc.publicTheme.galleryPhotos.length >= 3, 'Mostrador Démo doit contenir >= 3 vignettes galleryPhotos');

const pedSeed = buildDemoPedagogySeed();
const varalSeed = buildDemoVaralSeed();
const luandaPiece = pedSeed.repertoire.find((p) => p.id === 'demo_rep_luanda');
const luandaQuestions = buildPieceRevisionQuestions(
  luandaPiece,
  { allSongs: varalSeed, allSheetsData: varalSeed, userInstrument: 'Alfaia Marcante' },
  {},
  { generateQuizFromSheet, generateQuizFromSong }
);
assert.ok(luandaQuestions.length >= 3, `Baque de Luanda doit générer >= 3 questions QCM (reçu: ${luandaQuestions.length})`);

// 7. Plafonds de lignes utiles & Mode Cliquet
const ceilings = [
  ['src/components/guided-tour/PoleTourOverlay.jsx', 140],
  ['src/components/guided-tour/TourPopoverCard.jsx', 125],
  ['src/components/guided-tour/TourPopoverFooter.jsx', 125],
  ['src/hooks/usePoleTourTracker.js', 120],
  ['src/config/fullToursConfig.js', 145],
  ['src/hooks/useMultiStepTour.js', 120],
  ['src/components/guided-tour/GuidedToursLauncherModal.jsx', 145],
  ['src/components/guided-tour/GuidedToursHost.jsx', 145],
  ['src/components/guided-tour/InfoPoleBannerBody.jsx', 145],
  ['src/config/welcomeTourSteps.js', 145],
  ['src/utils/poleTourPositionUtils.js', 145],
  ['src/utils/poleTourDomUtils.js', 145],
  ['src/App.jsx', 2147],
  ['src/components/LayoutShell.jsx', 1118],
  ['src/components/InfoPoleBanner.jsx', 303],
  ['src/components/PublicHome.jsx', 686]
];
for (const [rel, maxUseful] of ceilings) {
  const useful = countUsefulLines(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
  assert.ok(useful <= maxUseful, `${rel} dépasse son plafond (${useful} > ${maxUseful})`);
}

// 8. Bornage viewport infaillible sur cible géante (1440x900, cardHeight=290)
const giantLayout = computePoleTourLayout({
  targetFound: true,
  targetRect: { top: 140, bottom: 1300 },
  cardSize: { width: 390, height: 290 },
  viewport: { width: 1440, height: 900 },
  fixedBannerHeight: 0
});
const giantTop = parseFloat(giantLayout.popoverStyle.top);
assert.ok(giantTop >= 16 && giantTop + 290 <= 884, `Clamp cible géante hors bornes (top=${giantTop})`);
assert.equal(giantLayout.placementClass, 'popover-inset', 'Cible géante doit basculer en encart intérieur haut');

const bannerLayout = computePoleTourLayout({
  targetFound: true,
  targetRect: { top: 140, bottom: 1300 },
  cardSize: { width: 390, height: 290 },
  viewport: { width: 1440, height: 900 },
  fixedBannerHeight: 44
});
const bannerTop = parseFloat(bannerLayout.popoverStyle.top);
assert.ok(bannerTop >= 60 && bannerTop + 290 <= 884, `Clamp avec bannières fixes hors bornes (top=${bannerTop})`);
assert.equal(bannerLayout.popoverStyle.transform, undefined, 'Aucun translateY/transform ne doit être appliqué');

// 9. Zéro anglicisme « toggle » dans guides/parcours et zéro « (ton|votre|son) aisance »
const guideTextFiles = [
  ...walkFiles(path.join(REPO_ROOT, 'src/config/pole-guides')),
  path.join(REPO_ROOT, 'src/config/fullToursConfig.js'),
  path.join(REPO_ROOT, 'src/config/welcomeTourSteps.js')
];
for (const filePath of guideTextFiles) {
  const txt = fs.readFileSync(filePath, 'utf8');
  assert.equal(/\b(toggle|switch|dropdown|pop-?up)\b/i.test(txt), false, `Anglicisme détecté dans ${path.relative(REPO_ROOT, filePath)}`);
}
const aisanceTextFiles = [
  ...walkFiles(path.join(REPO_ROOT, 'src/config')),
  path.join(REPO_ROOT, 'src/locales/fr.js')
];
for (const filePath of aisanceTextFiles) {
  const txt = fs.readFileSync(filePath, 'utf8');
  assert.equal(/\b(ton|votre|son)\s+aisance\b/i.test(txt), false, `Formulation « (ton|votre|son) aisance » détectée dans ${path.relative(REPO_ROOT, filePath)}`);
}

console.log(`✅ [test_help_guides_and_full_tours] 100 % PASS | ${domTargets.size} cibles DOM | 4 parcours RBAC Double Vue | QCM Luanda=${luandaQuestions.length}Q | ${Object.keys(frFlat).length} clés i18n FR===PT | Clamp géant top=${giantTop}px`);
