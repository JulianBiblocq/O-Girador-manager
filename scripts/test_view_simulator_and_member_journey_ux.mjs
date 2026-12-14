/**
 * Suite de tests unitaires & d'intégration locale :
 * 1. Chaîne Badges -> permissionsMatrice -> ViewSimulator -> pôles délégués (Samambaia + Démo v8)
 * 2. Zéro crash sur les 4 personas du seed Démo v8 sans aucun patch sessionStorage
 * 3. Cohérence données Démo (Répertoire 4/4, Le Zap 5 messages, Vestiaire 4/4, Samedi réel, Avatars variés)
 * 4. Parité i18n stricte 1:1 (FR === PT-BR) et 0 `alert(` dans tout `src/`
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { POLES_CONFIG } from '../src/config/appPolesConfig.js';
import { resolveEffectiveUserTags } from '../src/utils/tagUtils.js';
import { canAccessPole, canAccessTabPermission, canAccessMestre, isSuperAdminProfile } from '../src/utils/permissionUtils.js';
import { computeAppPoleAccessFlags } from '../src/utils/appPoleAccessFlags.js';
import { canManageForumChannelsClient } from '../src/utils/commsStudioVitrineAccessUtils.js';
import { buildDemoAssociationSeed } from '../src/demo/seeds/demoAssociationSeed.js';
import { buildDemoUsersSeed } from '../src/demo/seeds/demoUsersSeed.js';
import { buildDemoPedagogySeed } from '../src/demo/seeds/demoPedagogySeed.js';
import { buildDemoCommsSeed } from '../src/demo/seeds/demoCommsSeed.js';
import { buildDemoEventsPollsAndReunionsSeed } from '../src/demo/seeds/demoEventsPollsSeed.js';
import { buildDemoTreasurySeed } from '../src/demo/seeds/demoTreasurySeed.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const ADMIN_POLE_IDS = POLES_CONFIG.map((p) => p.id).filter((id) => id !== 'accueil' && id !== 'mon-espace');

function getUnlockedAdminPoles(profile, permissionsMatrice, tagsDisponibles, breakGlassActive = false) {
  const effectiveBreakGlass = profile?.isSimulated ? false : breakGlassActive;
  const userTags = resolveEffectiveUserTags(profile?.tags || [], tagsDisponibles);
  return ADMIN_POLE_IDS.filter((poleId) => {
    const poleObj = POLES_CONFIG.find((p) => p.id === poleId);
    if (canAccessPole(poleId, profile, permissionsMatrice, userTags, effectiveBreakGlass, tagsDisponibles)) {
      return true;
    }
    return Boolean(
      poleObj?.tabs?.some((tab) =>
        canAccessTabPermission(tab.id, poleId, profile, permissionsMatrice, userTags, effectiveBreakGlass, tagsDisponibles)
      )
    );
  });
}

// =============================================================================
// 1. MATRICE RÉELLE SAMAMBAIA — SIMULATION PAR BADGE & PAR MEMBRE PRÉCIS
// =============================================================================
const samambaiaTags = [
  { id: 'Présidente', nomM: 'Président', nomF: 'Présidente', inheritsFrom: ['C.A', 'Bureau'] },
  { id: 'Trésorier', nomM: 'Trésorier', nomF: 'Trésorière', inheritsFrom: ['C.A', 'Bureau'] },
  { id: 'Secrétaire', nomM: 'Secrétaire', nomF: 'Secrétaire', inheritsFrom: ['C.A', 'Bureau'] },
  'C.A',
  { id: 'Bureau', nomM: 'Bureau', nomF: 'Bureau', inheritsFrom: ['C.A'] },
  { id: 'Logisticien', nomM: 'Logisticien', nomF: 'Logisticienne', inheritsFrom: [] },
  { id: 'Diffuseur', nomM: 'Diffuseur', nomF: 'Diffuseuse', inheritsFrom: [] },
  { id: 'Costumier', nomM: 'Costumier', nomF: 'Costumière', inheritsFrom: [] },
  { id: 'Luthier', nomM: 'Luthier', nomF: 'Luthière', inheritsFrom: [] },
  { id: 'Communicant', nomM: 'Communicant', nomF: 'Communicante', inheritsFrom: [] },
  { id: 'Webmaster', nomM: 'Webmaster', nomF: 'Webmaster', inheritsFrom: [] },
  { id: 'Mestre', nomM: 'Mestre', nomF: 'Mestra', inheritsFrom: [] }
];

const samambaiaMatrice = {
  gouvernance: ['C.A'],
  secretariat: ['Secrétaire', 'Présidente'],
  tresorerie: ['Trésorier'],
  diffusion: ['Diffuseur'],
  'gigs-pipeline': ['Trésorier'],
  logistique: ['Logisticien'],
  'orders-manager': ['Trésorier', 'Logisticien'],
  lutherie: ['Luthier'],
  costumerie: ['Costumier'],
  studio: ['Communicant'],
  newsletter: ['Communicant', 'Bureau'],
  'annonces-publish': ['Bureau'],
  pedagogie: ['Mestre'],
  mestre: ['Mestre'],
  vitrine: ['Webmaster'],
  'vitrine-edit': ['Webmaster'],
  config: ['Bureau'],
  'secretariat-reports': [],
  'reports-exports': []
};

// 1a. Simulation par Badge : Présidente (et variante masculine Président + objet { id, name })
for (const tagVariant of ['Présidente', 'Président', { id: 'Présidente', name: 'Présidente' }]) {
  const simPres = { id: 'sim-tag', role: 'membre', tags: [tagVariant], isSystemAdmin: false, isSimulated: true };
  assert.equal(isSuperAdminProfile(simPres), false, 'SuperAdmin doit être false en simulation');
  const unlocked = getUnlockedAdminPoles(simPres, samambaiaMatrice, samambaiaTags, true);
  assert.deepEqual(
    unlocked.sort(),
    ['config', 'gouvernance', 'secretariat', 'studio'],
    `Badge ${JSON.stringify(tagVariant)} doit ouvrir exactement config, gouvernance, secretariat, studio (reçu: ${unlocked.join(', ')})`
  );
  assert.equal(unlocked.includes('lutherie'), false);
  assert.equal(unlocked.includes('costumerie'), false);
  assert.equal(unlocked.includes('mestre'), false);
  assert.equal(unlocked.includes('tresorerie'), false);
}

// 1b. Simulation par Badge : Trésorier / Trésorière
for (const tagVariant of ['Trésorier', 'Trésorière', 'Tresorier']) {
  const simTres = { id: 'sim-tag', role: 'membre', tags: [tagVariant], isSystemAdmin: false, isSimulated: true };
  const unlocked = getUnlockedAdminPoles(simTres, samambaiaMatrice, samambaiaTags, true);
  assert.ok(unlocked.includes('tresorerie'), `Trésorier (${tagVariant}) doit voir Trésorerie`);
  assert.ok(unlocked.includes('gouvernance'), `Trésorier (${tagVariant}) doit voir Gouvernance via C.A`);
  assert.ok(unlocked.includes('diffusion'), `Trésorier (${tagVariant}) doit voir Diffusion via gigs-pipeline`);
  assert.ok(unlocked.includes('logistique'), `Trésorier (${tagVariant}) doit voir Logistique via orders-manager`);
  assert.equal(unlocked.includes('lutherie'), false, 'Trésorier ne doit pas voir Lutherie');
  assert.equal(unlocked.includes('costumerie'), false, 'Trésorier ne doit pas voir Costumerie');
  assert.equal(unlocked.includes('mestre'), false, 'Trésorier ne doit pas voir Mestria');
  assert.equal(unlocked.includes('pedagogie'), false, 'Trésorier ne doit pas voir Pédagogie');
}

// 1c. Simulation par Badge : Secrétaire (et variante sans accent Secretaire)
for (const tagVariant of ['Secrétaire', 'Secretaire']) {
  const simSec = { id: 'sim-tag', role: 'membre', tags: [tagVariant], isSystemAdmin: false, isSimulated: true };
  const unlocked = getUnlockedAdminPoles(simSec, samambaiaMatrice, samambaiaTags, true);
  assert.ok(unlocked.includes('secretariat'), 'Secrétaire doit voir Secrétariat');
  assert.ok(unlocked.includes('gouvernance'), 'Secrétaire doit voir Gouvernance');
  assert.equal(unlocked.includes('tresorerie'), false, 'Secrétaire ne doit pas voir Trésorerie');
  assert.equal(unlocked.includes('mestre'), false, 'Secrétaire ne doit pas voir Mestria');
}

// 1d. Simulation par Membre précis (Samambaia : role 'membre' + tags ['Présidente'])
const simMemberPres = {
  id: 'samambaia_member_pres',
  role: 'membre',
  tags: ['Présidente'],
  isSystemAdmin: false,
  isSimulated: true
};
const memberPresUnlocked = getUnlockedAdminPoles(simMemberPres, samambaiaMatrice, samambaiaTags, true);
assert.ok(memberPresUnlocked.length > 0 && memberPresUnlocked.length < 12, 'Membre Présidente doit déverrouiller ses pôles délégués sans ouvrir les 12');
assert.ok(memberPresUnlocked.includes('secretariat') && memberPresUnlocked.includes('gouvernance'));

// 1e. Simulation Adhérent standard : 0 pôle admin
const simStandard = { id: 'sim-std', role: 'membre', tags: [], isSystemAdmin: false, isSimulated: true };
assert.deepEqual(
  getUnlockedAdminPoles(simStandard, samambaiaMatrice, samambaiaTags, true),
  [],
  'Adhérent standard ne doit déverrouiller aucun pôle admin'
);

// 1f. Piège des tableaux vides dans permissionsMatrice
const emptyPoleMatrice = {
  tresorerie: [],
  gouvernance: [],
  secretariat: [],
  'export-annu': ['Présidente']
};
const presOnEmpty = { id: 'u1', role: 'membre', tags: ['Présidente'], isSimulated: true };
assert.equal(
  canAccessPole('gouvernance', presOnEmpty, emptyPoleMatrice, ['Présidente'], false, samambaiaTags),
  true,
  'Pôle vide sans sous-onglet restreint doit rester accessible au badge canonique Présidente'
);
assert.equal(
  canAccessTabPermission('export-annu', 'secretariat', presOnEmpty, emptyPoleMatrice, ['Présidente'], false, samambaiaTags),
  true,
  'Pôle vide avec sous-onglet délégué doit déverrouiller le sous-onglet pour Présidente'
);

// =============================================================================
// 2. SEED DÉMO v8 — 4 PERSONAS SANS PATCH sessionStorage
// =============================================================================
const demoAssoc = buildDemoAssociationSeed()[0];
const demoUsers = buildDemoUsersSeed();
const demoMatrice = demoAssoc.permissionsMatrice;
const demoTags = demoAssoc.tagsDisponibles;

// Format string[] strict sur permissionsMatrice
for (const [k, v] of Object.entries(demoMatrice)) {
  assert.ok(Array.isArray(v), `permissionsMatrice.${k} doit être un tableau string[]`);
  for (const entry of v) {
    assert.equal(typeof entry, 'string', `permissionsMatrice.${k} ne doit contenir que des chaînes`);
  }
}

const mestre = demoUsers.find((u) => u.id === 'demo_mestre_nachuva');
const gaelle = demoUsers.find((u) => u.id === 'demo_tresoriere_gaelle');
const yann = demoUsers.find((u) => u.id === 'demo_membre_yann');
const loic = demoUsers.find((u) => u.id === 'demo_new_loic');

assert.ok(mestre && gaelle && yann && loic, 'Les 4 personas Démo doivent exister');

// Aucun crash sur canAccessMestre / computeAppPoleAccessFlags pour les 4 personas
for (const p of [mestre, gaelle, yann, loic]) {
  assert.doesNotThrow(() => canAccessMestre(p, demoMatrice, resolveEffectiveUserTags(p.tags, demoTags), false, demoTags));
  const checkTab = (tabId, poleId) =>
    canAccessTabPermission(tabId, poleId, p, demoMatrice, resolveEffectiveUserTags(p.tags, demoTags), false, demoTags);
  assert.doesNotThrow(() =>
    computeAppPoleAccessFlags({
      profileData: p,
      permissionsMatrice: demoMatrice,
      userTags: resolveEffectiveUserTags(p.tags, demoTags),
      tagsDisponibles: demoTags,
      isMasterKeyActive: false,
      isSystemOrSuperAdminOrMestre: p.role === 'mestre',
      checkTabAccess: checkTab,
      polesConfig: POLES_CONFIG
    })
  );
}

// Gaëlle-Dandara (role: 'bureau', tags: ['bureau', 'tresorier', 'danseur']) -> UNIQUEMENT gouvernance + tresorerie
const gaellePoles = getUnlockedAdminPoles(gaelle, demoMatrice, demoTags, false);
assert.deepEqual(
  gaellePoles.sort(),
  ['gouvernance', 'tresorerie'],
  `Gaëlle-Dandara doit voir uniquement gouvernance et tresorerie (reçu: ${gaellePoles.join(', ')})`
);

// Yann-Bento -> 0 pôle admin + pas le droit d'administrer les salons Porte-Voix
assert.deepEqual(getUnlockedAdminPoles(yann, demoMatrice, demoTags, false), [], 'Yann-Bento doit voir 0 pôle admin');
assert.equal(
  canManageForumChannelsClient({
    profileData: yann,
    permissionsMatrice: demoMatrice,
    tagsDisponibles: demoTags,
    effectiveUserTags: resolveEffectiveUserTags(yann.tags, demoTags),
    targetGroupId: yann.groupId,
    breakGlassActive: false
  }),
  false,
  'Yann-Bento ne doit pas pouvoir créer/gérer des salons Porte-Voix'
);

// Mestre da Ria -> tous les 12 pôles admin
const mestrePoles = getUnlockedAdminPoles(mestre, demoMatrice, demoTags, false);
assert.equal(mestrePoles.length, 12, `Mestre da Ria doit voir les 12 pôles admin (reçu: ${mestrePoles.length})`);

// =============================================================================
// 3. COHÉRENCE DES DONNÉES DÉMO (Répertoire, Le Zap, Vestiaire, Samedi, Frais, Avatars)
// =============================================================================
const pedSeed = buildDemoPedagogySeed();
assert.equal(pedSeed.repertoire.length, 4);
assert.ok(pedSeed.repertoire.every((p) => p.statutSaison === 'saison'), 'Les 4 morceaux doivent avoir statutSaison === "saison"');

const commsSeed = buildDemoCommsSeed();
const zapMsgs = commsSeed.conversation_messages.filter((m) => m.conversationId === `general_${demoAssoc.id}`);
assert.equal(zapMsgs.length, 5);
assert.ok(zapMsgs.every((m) => typeof m.content === 'string' && m.content.trim().length > 0), 'Les 5 messages Le Zap doivent renseigner content');

assert.equal(yann.tailleTshirt, 'L');
assert.equal(yann.taillePantalon, '42');
assert.equal(Object.values(yann.userCostumeChecklist?.demo_costume_batuque || {}).filter(Boolean).length, 4, 'Yann-Bento doit avoir 4/4 pièces costume');

const uniqueAvatars = new Set(demoUsers.map((u) => u.photoURL));
assert.equal(uniqueAvatars.size, demoUsers.length, 'Chaque membre du Trombinoscope Démo doit avoir un avatar distinct');

const pollsSeed = buildDemoEventsPollsAndReunionsSeed();
const satSlot = pollsSeed.pollAndReunionEvents.find((e) => e.id === 'demo_poll_slot_1');
const sunSlot = pollsSeed.pollAndReunionEvents.find((e) => e.id === 'demo_poll_slot_2');
assert.equal(new Date(satSlot.dateDebut).getDay(), 6, 'Option Samedi doit tomber un vrai samedi');
assert.equal(new Date(sunSlot.dateDebut).getDay(), 0, 'Option Dimanche doit tomber un vrai dimanche');

const treasurySeed = buildDemoTreasurySeed();
const yannClaim = treasurySeed.expense_claims.find((c) => c.userId === 'demo_membre_yann');
assert.ok(yannClaim && yannClaim.saison && yannClaim.motif, 'La note de frais de Yann-Bento doit renseigner saison et motif');

// =============================================================================
// 4. PARITÉ I18N STRICTE 1:1 (FR === PT-BR) & 0 `alert(` DANS TOUT `src/`
// =============================================================================
function flattenKeys(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out.push(...flattenKeys(v, full));
    } else {
      out.push(full);
    }
  }
  return out.sort();
}

const frKeys = flattenKeys(fr);
const ptKeys = flattenKeys(pt);
const missingInPt = frKeys.filter((k) => !ptKeys.includes(k));
const missingInFr = ptKeys.filter((k) => !frKeys.includes(k));
assert.deepEqual(missingInPt, [], `Clés manquantes dans pt.js : ${missingInPt.slice(0, 10).join(', ')}`);
assert.deepEqual(missingInFr, [], `Clés manquantes dans fr.js : ${missingInFr.slice(0, 10).join(', ')}`);

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

const alertOffenders = [];
for (const filePath of walkFiles(path.join(REPO_ROOT, 'src'))) {
  const src = fs.readFileSync(filePath, 'utf8');
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  if (/(?:^|[^\w.$])(?:window\.)?alert\s*\(/.test(clean)) {
    alertOffenders.push(path.relative(REPO_ROOT, filePath));
  }
}
assert.deepEqual(alertOffenders, [], `Appels alert() interdits détectés dans : ${alertOffenders.join(', ')}`);

console.log(`✅ [test_view_simulator_and_member_journey_ux] 100 % PASS | i18n FR===PT (${frKeys.length} clés) | 0 alert() | Samambaia + Démo v8 certifiés`);
