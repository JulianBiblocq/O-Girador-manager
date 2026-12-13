/**
 * Suite de tests automatisés — Lot 7.1-B :
 * - Nouvel Onboarding sans bouton « Réinscription » & conformité `firestore.rules`
 * - Évolution Saison N+1 dans « Mon Profil » découplée de `estAncienMembre`
 * - Validation 1 clic Bureau & Callable `manageMemberLifecycle` (RBAC, BFS `inheritsFrom`, anti-escalade)
 * - Purge SaaS `'amandine'/'irene'`, gardes `uid || isDemoMode()`, Mode Démo & parité 1:1 FR <-> PT-BR
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { buildOnboardingUserPayload } from '../src/utils/onboardingPayloadUtils.js';
import { collectOnboardingMissingFields } from '../src/utils/onboardingValidationUtils.js';
import { resolveMemberArtisticProfile } from '../src/utils/memberArtisticProfileUtils.js';
import { resolvePedagogicalRoles } from '../src/utils/memberUtils.js';
import { initDemoSession, setDemoDoc, getDemoDoc, getDemoProfileData, exitDemoMode } from '../src/demo/demoManager.js';
import { simulateDemoCallable } from '../src/demo/functionsDemoAdapter.js';
import { PENDING_ORIENTATION_SENTINEL } from '../src/services/memberLifecycleService.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { handleManageMemberLifecycle } = require('../functions/helpers/memberLifecycleCallableHelper.js');

const ROOT = process.cwd();
let passed = 0;

async function test(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

/** Fabrique une base Firestore en mémoire compatible avec Firebase Admin v14. */
function createMockDb(seed = {}) {
  const store = new Map();
  let autoCounter = 1;
  for (const [col, docs] of Object.entries(seed)) {
    const colMap = new Map();
    for (const [id, data] of Object.entries(docs)) {
      colMap.set(id, structuredClone(data));
    }
    store.set(col, colMap);
  }
  const getCol = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  };
  const applyDotUpdate = (obj, patch) => {
    const next = structuredClone(obj);
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === 'object' && v.constructor?.name === 'DeleteTransform') {
        delete next[k];
      } else if (k.includes('.')) {
        const [head, ...rest] = k.split('.');
        next[head] = { ...(next[head] || {}), [rest.join('.')]: v };
      } else {
        next[k] = v;
      }
    }
    return next;
  };
  const makeDocRef = (colName, id) => ({
    id,
    async get() {
      const col = getCol(colName);
      return { exists: col.has(id), id, data: () => structuredClone(col.get(id)) };
    },
    async set(data, opts = {}) {
      const col = getCol(colName);
      col.set(id, opts.merge && col.has(id) ? { ...col.get(id), ...structuredClone(data) } : structuredClone(data));
    },
    async update(patch) {
      const col = getCol(colName);
      if (!col.has(id)) throw new Error(`Missing doc ${colName}/${id}`);
      col.set(id, applyDotUpdate(col.get(id), patch));
    },
    async delete() {
      getCol(colName).delete(id);
    }
  });
  return {
    store,
    collection(colName) {
      return {
        doc(id) {
          return makeDocRef(colName, id || `auto_${autoCounter++}`);
        },
        where(field, op, val) {
          return {
            async get() {
              const docs = [];
              for (const [id, data] of getCol(colName).entries()) {
                if (op === '==' && data[field] === val) {
                  docs.push({ id, data: () => structuredClone(data), ref: makeDocRef(colName, id) });
                }
              }
              return { docs };
            }
          };
        }
      };
    }
  };
}

function collectLeaves(obj, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(obj || {})) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) collectLeaves(v, p, out);
    else out.set(p, v);
  }
  return out;
}

const safeLower = (v) => String(v || '').trim().toLowerCase();

function checkIsCleanSelfCreatedUserPayload(d) {
  const isFalsyOrNull = (v) => v === undefined || v === false || v === null;
  const isEmptyList = (v) => v === undefined || v === null || (Array.isArray(v) && v.length === 0);
  return (
    isFalsyOrNull(d.isSystemAdmin) &&
    ['membre', 'visiteur', 'eleve'].includes(d.role ?? 'membre') &&
    safeLower(d.roleOfficiel ?? '') === '' &&
    isEmptyList(d.tags) &&
    ['unpaid', 'pending', '', null].includes(d.paymentStatus === undefined ? 'unpaid' : d.paymentStatus) &&
    isFalsyOrNull(d.cotisationAjour) &&
    isFalsyOrNull(d.isCotisationExoneree) &&
    isFalsyOrNull(d.canViewAll) &&
    isFalsyOrNull(d.isArchived) &&
    isFalsyOrNull(d.archived) &&
    isFalsyOrNull(d.hasAccessLogistique) &&
    ['active', 'pending'].includes(d.statutActuel ?? 'active') &&
    [true, false, null].includes(d.adhesionBase === undefined ? true : d.adhesionBase) &&
    isFalsyOrNull(d.canWriteSequenciador) &&
    isFalsyOrNull(d.canWriteDansador) &&
    isFalsyOrNull(d.canWriteCantador) &&
    isFalsyOrNull(d.canWriteOrchestrador) &&
    isEmptyList(d.selectedOptions)
  );
}

console.log('🧪 Lot 7.1-B — Onboarding sans Réinscription, Validation 1 clic, manageMemberLifecycle & Hygiène SaaS\n');

// ---------------------------------------------------------------------------
// 1. Nouvel Onboarding sans bouton Réinscription & Conformité firestore.rules
// ---------------------------------------------------------------------------
await test('1.1 Zéro bouton Réinscription dans OnboardingPublicBlock.jsx et zéro fichier orphelin OnboardingReturningMemberBox.jsx', () => {
  const pubSrc = fs.readFileSync(path.join(ROOT, 'src/components/onboarding/OnboardingPublicBlock.jsx'), 'utf8');
  assert.equal(pubSrc.includes('OnboardingReturningMemberBox'), false);
  assert.equal(/réinscription/i.test(pubSrc), false);
  assert.equal(pubSrc.includes('estAncienMembre'), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'src/components/onboarding/OnboardingReturningMemberBox.jsx')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'src/components/onboarding/OnboardingInstrumentEntryBox.jsx')), true);
});

await test('1.2 Parcours Je débute vs J\'ai déjà un pupitre (Surdo) & conformité 100 % firestore.rules', () => {
  const rulesSrc = fs.readFileSync(path.resolve(ROOT, '../o-girador-orquestrador/firestore.rules'), 'utf8');
  assert.ok(rulesSrc.includes('function isCleanSelfCreatedUserPayload(d)'));

  const beginnerPayload = buildOnboardingUserPayload({
    formData: { firstName: 'Léo', lastName: 'Novice', pratiquePercussion: true, pratiqueDanse: false, hasDeclaredPupitre: false, instrumentDeclare: '' },
    user: { uid: 'u-beg', email: 'leo@test.com' },
    verifiedGroupId: 'sambabulles'
  });
  assert.equal(beginnerPayload.isNew, true);
  assert.equal(beginnerPayload.status, 'pending');
  assert.equal(beginnerPayload.statutActuel, 'pending');
  assert.equal(beginnerPayload.instrumentDeclare, '');
  assert.equal(beginnerPayload.instrumentPrincipal, 'En attente');
  assert.equal(checkIsCleanSelfCreatedUserPayload(beginnerPayload), true);

  const declaredPayload = buildOnboardingUserPayload({
    formData: { firstName: 'Maya', lastName: 'Batteuse', pratiquePercussion: true, pratiqueDanse: false, hasDeclaredPupitre: true, instrumentDeclare: 'Surdo' },
    user: { uid: 'u-dec', email: 'maya@test.com' },
    verifiedGroupId: 'sambabulles'
  });
  assert.equal(declaredPayload.isNew, true);
  assert.equal(declaredPayload.status, 'pending');
  assert.equal(declaredPayload.statutActuel, 'pending');
  assert.equal(declaredPayload.instrumentDeclare, 'Surdo');
  assert.equal(declaredPayload.instrumentPrincipal, 'En attente');
  assert.equal(checkIsCleanSelfCreatedUserPayload(declaredPayload), true);

  // Validation obligatoire du pupitre déclaré lorsque hasDeclaredPupitre === true
  const missing = collectOnboardingMissingFields({
    formData: { firstName: 'Maya', lastName: 'Batteuse', pratiquePercussion: true, hasDeclaredPupitre: true, instrumentDeclare: '' },
    hasDanceSection: true
  });
  assert.equal(missing.some((m) => m.key === 'instrumentDeclare'), true);
});

await test('1.3 Mon Profil : membre actif avec instrumentPrincipal Caixa (estAncienMembre: false) accède au souhait d\'évolution + volontaireAncienInstrument', () => {
  const activeCaixaMember = {
    instrumentPrincipal: 'Caixa',
    instrument: 'Caixa',
    estAncienMembre: false,
    pratiquePercussion: true,
    pratiqueDanse: false
  };
  const artistic = resolveMemberArtisticProfile(activeCaixaMember);
  assert.equal(artistic.hasValidatedPercussion, true);
  assert.equal(artistic.validatedPercussion, 'Caixa');

  const wishesSectionSrc = fs.readFileSync(path.join(ROOT, 'src/components/profile/ProfileInstrumentWishesSection.jsx'), 'utf8');
  const wishesCodeOnly = wishesSectionSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(wishesCodeOnly.includes('hasValidatedPercussion'));
  assert.ok(wishesCodeOnly.includes('volontaireAncienInstrument'));
  assert.equal(wishesCodeOnly.includes('estAncienMembre'), false);
});

// ---------------------------------------------------------------------------
// 2. Validation 1 clic Bureau & Callable manageMemberLifecycle (RBAC + Anti-escalade)
// ---------------------------------------------------------------------------
const seededDbData = {
  associations: {
    asso_a: {
      universeId: 'maracatu',
      tagsDisponibles: [
        { id: 'Secrétaire', nomM: 'Secrétaire', nomF: 'Secrétaire', inheritsFrom: [] },
        { id: 'Adjoint Secrétariat', nomM: 'Adjoint Secrétariat', nomF: 'Adjointe Secrétariat', inheritsFrom: ['Secrétaire'] },
        { id: 'Mestre Adjoint', nomM: 'Mestre Adjoint', nomF: 'Mestra Adjointe', inheritsFrom: [] }
      ],
      permissionsMatrice: {
        secretariat: ['Secrétaire'],
        mestre: ['Mestre Adjoint']
      }
    }
  },
  users: {
    sec_inherited: { groupId: 'asso_a', role: 'membre', status: 'active', statutActuel: 'active', isNew: false, tags: ['Adjoint Secrétariat'] },
    mestre_delegated: { groupId: 'asso_a', role: 'membre', status: 'active', statutActuel: 'active', isNew: false, tags: ['Mestre Adjoint'] },
    sas_caller: { groupId: 'asso_a', role: 'bureau', status: 'pending', statutActuel: 'pending', isNew: true, tags: ['Secrétaire'] },
    other_tenant_admin: { groupId: 'asso_b', role: 'admin', status: 'active', statutActuel: 'active', isNew: false, tags: [] },
    pending_alfaia: { groupId: 'asso_a', role: 'membre', status: 'pending', statutActuel: 'pending', isNew: true, pratiquePercussion: true, pratiqueDanse: false, instrumentDeclare: 'Alfaia', instrumentPrincipal: 'En attente', instrument: 'En attente' },
    pending_doubt: { groupId: 'asso_a', role: 'membre', status: 'pending', statutActuel: 'pending', isNew: true, pratiquePercussion: true, pratiqueDanse: false, instrumentDeclare: 'Gonguê', instrumentPrincipal: 'En attente', instrument: 'En attente' },
    pending_dancer: { groupId: 'asso_a', role: 'membre', status: 'pending', statutActuel: 'pending', isNew: true, pratiquePercussion: false, pratiqueDanse: true, instrumentDeclare: '', instrumentPrincipal: '', instrument: '' }
  }
};

await test('2.1 Badge délégué secretariat (hérité via BFS inheritsFrom) valide en 1 clic : Alfaia (Marcante), doute (garde instrumentDeclare) et danseuse pure', async () => {
  const db = createMockDb(seededDbData);

  // Cas A : Confirmation pupitre déclaré 'Alfaia' -> actif + Marcante + instrumentDeclare nettoyé
  const resAlfaia = await handleManageMemberLifecycle({
    db,
    request: { auth: { uid: 'sec_inherited' }, data: { action: 'approve_pending_member', groupId: 'asso_a', targetUserId: 'pending_alfaia', assignedPupitre: 'Alfaia' } }
  });
  assert.equal(resAlfaia.ok, true);
  const alfaiaDoc = db.store.get('users').get('pending_alfaia');
  assert.equal(alfaiaDoc.isNew, false);
  assert.equal(alfaiaDoc.status, 'active');
  assert.equal(alfaiaDoc.instrumentPrincipal, 'Alfaia');
  assert.equal(alfaiaDoc.instrument, 'Alfaia');
  assert.deepEqual(alfaiaDoc.specialitesPupitres.alfaias, ['marcante']);
  assert.deepEqual(alfaiaDoc.competencesAlfaia, ['marcante']);
  assert.equal(alfaiaDoc.instrumentDeclare, '');

  // Cas B : Doute -> 'Laisser en attente d\'orientation' -> actif, En attente, préserve instrumentDeclare
  const resDoubt = await handleManageMemberLifecycle({
    db,
    request: { auth: { uid: 'sec_inherited' }, data: { action: 'approve_pending_member', groupId: 'asso_a', targetUserId: 'pending_doubt', assignedPupitre: PENDING_ORIENTATION_SENTINEL } }
  });
  assert.equal(resDoubt.ok, true);
  const doubtDoc = db.store.get('users').get('pending_doubt');
  assert.equal(doubtDoc.isNew, false);
  assert.equal(doubtDoc.status, 'active');
  assert.equal(doubtDoc.instrumentPrincipal, 'En attente');
  assert.equal(doubtDoc.instrumentDeclare, 'Gonguê');

  // Cas C : Danseuse pure -> actif, instrumentPrincipal === '' (jamais En attente)
  const resDancer = await handleManageMemberLifecycle({
    db,
    request: { auth: { uid: 'sec_inherited' }, data: { action: 'approve_pending_member', groupId: 'asso_a', targetUserId: 'pending_dancer', assignedPupitre: '' } }
  });
  assert.equal(resDancer.ok, true);
  const dancerDoc = db.store.get('users').get('pending_dancer');
  assert.equal(dancerDoc.isNew, false);
  assert.equal(dancerDoc.status, 'active');
  assert.equal(dancerDoc.instrumentPrincipal, '');
  assert.equal(dancerDoc.pratiqueDanse, true);
});

await test('2.2 Badge délégué mestre affecte le Casting (assign_member_casting) sans permission-denied', async () => {
  const db = createMockDb(seededDbData);
  const res = await handleManageMemberLifecycle({
    db,
    request: {
      auth: { uid: 'mestre_delegated' },
      data: {
        action: 'assign_member_casting',
        groupId: 'asso_a',
        targetUserId: 'pending_doubt',
        updates: { instrumentPrincipal: 'Gonguê', instrument: 'Gonguê', instrumentsJoues: ['Gonguê'], isNew: false, status: 'active', statutActuel: 'active' }
      }
    }
  });
  assert.equal(res.ok, true);
  const updated = db.store.get('users').get('pending_doubt');
  assert.equal(updated.instrumentPrincipal, 'Gonguê');
  assert.equal(updated.instrumentDeclare, '');
});

await test('2.3 Garde anti-escalade, blocage cross-tenant et blocage sas (permission-denied)', async () => {
  const db = createMockDb(seededDbData);

  await assert.rejects(
    () => handleManageMemberLifecycle({
      db,
      request: { auth: { uid: 'sec_inherited' }, data: { action: 'update_member_admin', groupId: 'asso_a', targetUserId: 'sec_inherited', updates: { role: 'admin' } } }
    }),
    (err) => err?.code === 'permission-denied'
  );

  await assert.rejects(
    () => handleManageMemberLifecycle({
      db,
      request: { auth: { uid: 'sec_inherited' }, data: { action: 'update_member_admin', groupId: 'asso_a', targetUserId: 'sec_inherited', updates: { isSystemAdmin: true } } }
    }),
    (err) => err?.code === 'permission-denied'
  );

  await assert.rejects(
    () => handleManageMemberLifecycle({
      db,
      request: { auth: { uid: 'other_tenant_admin' }, data: { action: 'approve_pending_member', groupId: 'asso_a', targetUserId: 'pending_alfaia', assignedPupitre: 'Alfaia' } }
    }),
    (err) => err?.code === 'permission-denied'
  );

  await assert.rejects(
    () => handleManageMemberLifecycle({
      db,
      request: { auth: { uid: 'sas_caller' }, data: { action: 'approve_pending_member', groupId: 'asso_a', targetUserId: 'pending_alfaia', assignedPupitre: 'Alfaia' } }
    }),
    (err) => err?.code === 'permission-denied'
  );
});

// ---------------------------------------------------------------------------
// 3. Hygiène SaaS, Gardes uid, Mode Démo & Parité 1:1 FR <-> PT-BR
// ---------------------------------------------------------------------------
await test('3.1 Zéro occurrence de amandine / irene dans src/ et détection générique Mestra de danse', () => {
  const walk = (dir) => {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (/\.(js|jsx|ts|tsx|mjs|cjs)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  for (const file of walk(path.join(ROOT, 'src'))) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(/\b(?:amandine|ir[eè]ne)\b/i.test(content), false, `Référence codée en dur trouvée dans ${file}`);
  }
  assert.equal(resolvePedagogicalRoles({ prenom: 'Amandine', tags: [] }).isMestreDanse, false);
  assert.equal(resolvePedagogicalRoles({ prenom: 'Sofia', genre: 'femme', tags: ['Mestra de danse'] }).isMestreDanse, true);
});

await test('3.2 Gardes uid || isDemoMode() vérifiées sur les 4 fichiers d\'écoute Membres/Tags', () => {
  const targets = [
    'src/components/SystemAdminPanel.jsx',
    'src/components/TagManager.jsx',
    'src/hooks/useAssociationMembers.js',
    'src/hooks/usePendingMembersNotification.js'
  ];
  for (const rel of targets) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes('auth?.currentUser?.uid'), `Garde auth?.currentUser?.uid absente dans ${rel}`);
    assert.ok(src.includes('isDemoMode()'), `Garde isDemoMode() absente dans ${rel}`);
  }
});

await test('3.3 Exécution Mode Démo via functionsDemoAdapter et parité 1:1 fr.js <-> pt.js', () => {
  const makeMemStorage = () => {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
      clear: () => map.clear()
    };
  };
  globalThis.localStorage = makeMemStorage();
  globalThis.sessionStorage = makeMemStorage();
  globalThis.window = {
    localStorage: globalThis.localStorage,
    sessionStorage: globalThis.sessionStorage,
    location: { pathname: '/demo', search: '?demo=true' },
    dispatchEvent: () => {}
  };

  initDemoSession();
  try {
    const demoGroup = getDemoProfileData()?.groupId || 'maracatu-na-chuva';
    setDemoDoc('users', 'demo_pending_u1', {
      id: 'demo_pending_u1',
      groupId: demoGroup,
      prenom: 'Noé',
      nom: 'Démo',
      isNew: true,
      status: 'pending',
      statutActuel: 'pending',
      pratiquePercussion: true,
      instrumentDeclare: 'Alfaia',
      instrumentPrincipal: 'En attente'
    });
    const res = simulateDemoCallable('manageMemberLifecycle', {
      action: 'approve_pending_member',
      groupId: demoGroup,
      targetUserId: 'demo_pending_u1',
      assignedPupitre: 'Alfaia'
    });
    assert.equal(res.ok, true);
    assert.equal(res.demo, true);
    const updated = getDemoDoc('users', 'demo_pending_u1');
    assert.equal(updated.isNew, false);
    assert.equal(updated.instrumentPrincipal, 'Alfaia');
    assert.equal(updated.instrumentDeclare, '');
  } finally {
    exitDemoMode();
  }

  const frLeaves = collectLeaves(fr);
  const ptLeaves = collectLeaves(pt);
  assert.equal(frLeaves.size, ptLeaves.size, `Divergence FR (${frLeaves.size}) vs PT-BR (${ptLeaves.size})`);
  for (const [k, v] of frLeaves.entries()) {
    assert.ok(ptLeaves.has(k), `Clé absente de pt.js : ${k}`);
    assert.ok(String(v).trim().length > 0, `Valeur FR vide : ${k}`);
    assert.ok(String(ptLeaves.get(k)).trim().length > 0, `Valeur PT-BR vide : ${k}`);
  }
});

console.log(`\n🏆 Lot 7.1-B : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
