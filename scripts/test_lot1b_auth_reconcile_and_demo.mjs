import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const {
  selectManualMemberCandidate,
  reconcileManualMemberCore
} = require('../functions/helpers/reconcileManualMemberHelper.js');
const { validateQrSessionApproval } = require('../functions/helpers/qrSessionGuardHelper.js');
const {
  extractNormalizedCallerTagStrings,
  canCallerRescueTarget
} = require('../functions/auth/memberAccessAuthHelper.js');

console.log('🧪 Démarrage des tests Lot 1 / Palier 1B (Réconciliation serveur, Auth/QR, RBAC & Mode Démo)...');

// ---------------------------------------------------------------------------
// 1. Réconciliation serveur des fiches créées manuellement
// ---------------------------------------------------------------------------
const multiTenantCandidates = [
  { id: 'auto_archived', data: { email: 'ana@test.fr', groupId: 'asso_b', isManualEntry: true, isArchived: true } },
  { id: 'auto_asso_a', data: { email: 'ana@test.fr', groupId: 'asso_a', isManualEntry: true, tags: ['Alfaia'] } },
  { id: 'auto_asso_b', data: { email: 'ana@test.fr', groupId: 'asso_b', isManualEntry: true, tags: ['Caixa'] } },
  { id: 'real_other_uid', data: { email: 'ana@test.fr', groupId: 'asso_b', isManualEntry: false } }
];
const authMap = new Map([
  ['auto_archived', false],
  ['auto_asso_a', false],
  ['auto_asso_b', false],
  ['real_other_uid', true]
]);

const pickedB = selectManualMemberCandidate(multiTenantCandidates, {
  uid: 'uid_ana',
  requestedGroupId: 'asso_b',
  hasAuthAccountByDocId: authMap
});
assert.strictEqual(pickedB?.id, 'auto_asso_b', 'Doit privilégier la fiche non archivée du requestedGroupId');

const pickedOnlyActiveAuth = selectManualMemberCandidate(
  [{ id: 'real_other_uid', data: { email: 'ana@test.fr', groupId: 'asso_b', isManualEntry: false } }],
  { uid: 'uid_ana', requestedGroupId: 'asso_b', hasAuthAccountByDocId: new Map([['real_other_uid', true]]) }
);
assert.strictEqual(pickedOnlyActiveAuth, null, 'Ne doit jamais migrer une fiche liée à un autre compte Auth existant');

// Mock Firestore en mémoire pour tester la transaction atomique
function createMockDb(initialUsers) {
  const store = new Map(Object.entries(initialUsers).map(([k, v]) => [k, { ...v }]));
  const makeDocRef = (id) => ({
    id,
    async get() {
      const data = store.get(id);
      return { id, exists: Boolean(data), data: () => (data ? { ...data } : undefined) };
    }
  });
  return {
    store,
    collection(name) {
      assert.strictEqual(name, 'users');
      return {
        doc: (id) => makeDocRef(id),
        where: (field, op, val) => ({
          async get() {
            const docs = [];
            for (const [id, data] of store.entries()) {
              if (op === '==' && data[field] === val) {
                docs.push({ id, exists: true, data: () => ({ ...data }) });
              }
            }
            return { empty: docs.length === 0, docs };
          }
        })
      };
    },
    async runTransaction(fn) {
      const tx = {
        async get(ref) {
          return ref.get();
        },
        set(ref, data, opts) {
          const prev = opts?.merge ? (store.get(ref.id) || {}) : {};
          store.set(ref.id, { ...prev, ...data });
        },
        delete(ref) {
          store.delete(ref.id);
        }
      };
      return fn(tx);
    }
  };
}

const mockAuthAdmin = {
  async getUser() {
    const err = new Error('not found');
    err.code = 'auth/user-not-found';
    throw err;
  }
};

const mockDb = createMockDb({
  auto_doc_123: {
    prenom: 'Ana',
    nom: 'Silva',
    email: 'ana@test.fr',
    groupId: 'maracatu_test',
    isManualEntry: true,
    cotisationAjour: true,
    paymentStatus: 'paid',
    tags: ['Inscrit manuellement', 'Alfaia'],
    instrument: 'Alfaia'
  }
});

const recResult = await reconcileManualMemberCore({
  db: mockDb,
  authAdmin: mockAuthAdmin,
  uid: 'auth_uid_ana',
  cleanEmail: 'ana@test.fr',
  requestedGroupId: 'maracatu_test'
});

assert.strictEqual(recResult.reconciled, true, 'La réconciliation atomique doit réussir');
assert.strictEqual(recResult.reconciledFromDocId, 'auto_doc_123', 'reconciledFromDocId doit correspondre');
assert.strictEqual(mockDb.store.has('auto_doc_123'), false, 'L’ancien document manuel doit être supprimé (zéro doublon)');
const migrated = mockDb.store.get('auth_uid_ana');
assert.strictEqual(migrated.cotisationAjour, true, 'La cotisation doit être préservée');
assert.deepStrictEqual(migrated.tags, ['Inscrit manuellement', 'Alfaia'], 'Les badges doivent être préservés');
assert.strictEqual(migrated.onboardingCompleted, true, 'onboardingCompleted doit être à true');
assert.strictEqual(migrated.isNew, false, 'isNew doit être à false');

// Refus d'écraser un profil déjà actif (onboardingCompleted === true)
const alreadyActiveDb = createMockDb({
  auth_uid_ana: { uid: 'auth_uid_ana', email: 'ana@test.fr', onboardingCompleted: true, groupId: 'maracatu_test', tags: ['Bureau'] },
  auto_dup: { email: 'ana@test.fr', groupId: 'maracatu_test', isManualEntry: true, tags: ['Autre'] }
});
const skipResult = await reconcileManualMemberCore({
  db: alreadyActiveDb,
  authAdmin: mockAuthAdmin,
  uid: 'auth_uid_ana',
  cleanEmail: 'ana@test.fr',
  requestedGroupId: 'maracatu_test'
});
assert.strictEqual(skipResult.reconciled, false, 'Ne doit pas réconcilier si le profil cible est déjà actif');
assert.strictEqual(skipResult.alreadyExists, true, 'alreadyExists doit être true');
assert.deepStrictEqual(alreadyActiveDb.store.get('auth_uid_ana').tags, ['Bureau'], 'Le profil actif ne doit pas être écrasé');
console.log('  ✅ [PASS] Réconciliation atomique serveur & anti-écrasement validés');

// ---------------------------------------------------------------------------
// 2. Durcissement approveQrSession
// ---------------------------------------------------------------------------
const nowMs = Date.now();
const activeApprover = { uid: 'u1', isNew: false, isArchived: false, statutActuel: 'active' };

assert.strictEqual(
  validateQrSessionApproval({ sessionData: { status: 'approved', expiresAt: nowMs + 60000 }, approverData: activeApprover, nowMs }).ok,
  false,
  'Une session déjà approuvée doit être rejetée'
);
assert.strictEqual(
  validateQrSessionApproval({ sessionData: { status: 'pending', expiresAt: nowMs - 1000 }, approverData: activeApprover, nowMs }).code,
  'deadline-exceeded',
  'Une session expirée (expiresAt) doit être rejetée'
);
assert.strictEqual(
  validateQrSessionApproval({ sessionData: { status: 'pending', createdAt: nowMs - 6 * 60 * 1000 }, approverData: activeApprover, nowMs }).code,
  'deadline-exceeded',
  'Une session de plus de 5 min (createdAt) doit être rejetée'
);
assert.strictEqual(
  validateQrSessionApproval({ sessionData: { status: 'pending', expiresAt: nowMs + 60000 }, approverData: { isNew: true }, nowMs }).code,
  'permission-denied',
  'Un approbateur en attente (isNew) doit être rejeté'
);
assert.strictEqual(
  validateQrSessionApproval({ sessionData: { status: 'pending', expiresAt: nowMs + 60000 }, approverData: { isArchived: true }, nowMs }).code,
  'permission-denied',
  'Un approbateur archivé doit être rejeté'
);
assert.strictEqual(
  validateQrSessionApproval({ sessionData: { status: 'pending', expiresAt: nowMs + 60000, createdAt: nowMs - 10000 }, approverData: activeApprover, nowMs }).ok,
  true,
  'Une session pending valide + approbateur actif doivent passer'
);
console.log('  ✅ [PASS] Garde serveur approveQrSession validé');

// ---------------------------------------------------------------------------
// 3. Résolution récursive inheritsFrom dans memberAccessAuthHelper (avec anti-cycle)
// ---------------------------------------------------------------------------
const assocTags = [
  { id: 't_coord', nomM: 'Coordinateur', inheritsFrom: ['t_relais'] },
  { id: 't_relais', nomM: 'Relais Adhésions', inheritsFrom: ['t_sec', 't_coord'] }, // cycle volontaire
  { id: 't_sec', nomM: 'Secrétariat Adjoint', inheritsFrom: [] }
];
const resolvedServerTags = extractNormalizedCallerTagStrings({ role: 'membre', tags: ['Coordinateur'] }, assocTags);
assert(resolvedServerTags.includes('secrétariat adjoint'), 'Doit résoudre récursivement inheritsFrom sur 2 niveaux sans boucle infinie');

const canRescueViaInheritance = canCallerRescueTarget({
  callerData: { role: 'membre', groupId: 'asso_x', tags: ['Coordinateur'] },
  targetData: { role: 'membre', groupId: 'asso_x' },
  associationData: {
    tagsDisponibles: assocTags,
    permissionsMatrice: { 'export-annu': ['Secrétariat Adjoint'] }
  }
});
assert.strictEqual(canRescueViaInheritance, true, 'canCallerRescueTarget doit autoriser via héritage récursif inheritsFrom');
console.log('  ✅ [PASS] Résolution récursive inheritsFrom côté serveur validée');

// ---------------------------------------------------------------------------
// 4. Étanchéité Mode Démo (functions, auth, firestore getDocFromServer & where)
// ---------------------------------------------------------------------------
const sessionStorageMap = new Map();
globalThis.sessionStorage = {
  getItem: (k) => (sessionStorageMap.has(k) ? sessionStorageMap.get(k) : null),
  setItem: (k, v) => sessionStorageMap.set(k, String(v)),
  removeItem: (k) => sessionStorageMap.delete(k)
};
globalThis.window = {
  location: { pathname: '/demo', search: '?demo=true', origin: 'http://localhost:5175' },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => {}
};
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init) {
    this.type = type;
    this.detail = init?.detail;
  }
};

const { httpsCallable, getFunctions } = await import('../src/demo/functionsDemoAdapter.js');
const {
  createUserWithEmailAndPassword,
  signInWithRedirect,
  getRedirectResult
} = await import('../src/demo/authDemoAdapter.js');
const {
  getDocFromServer,
  getDocs,
  query,
  where
} = await import('../src/demo/firestoreDemoAdapter.js');

const demoFnInstance = getFunctions({});
assert.strictEqual(demoFnInstance.__demoFunctions, true, 'getFunctions doit retourner le stub démo');

for (const fnName of [
  'requestPasswordResetBrevo',
  'adminMemberAccessRescue',
  'reconcileManualMemberOnLogin',
  'approveQrSession',
  'getCrossAppAuthToken'
]) {
  const res = await httpsCallable(demoFnInstance, fnName)({ action: 'inspect' });
  assert.strictEqual(res.data.demo, true, `httpsCallable(${fnName}) doit simuler localement en Mode Démo`);
}

const demoCreated = await createUserWithEmailAndPassword({}, 'demo@test.fr', 'secret123');
assert.strictEqual(demoCreated.user.uid, 'demo_mestre_nachuva', 'createUserWithEmailAndPassword démo validé');
const demoRedir = await signInWithRedirect({}, {});
assert.strictEqual(demoRedir.user.uid, 'demo_mestre_nachuva', 'signInWithRedirect démo validé');
assert.strictEqual(await getRedirectResult({}), null, 'getRedirectResult démo doit retourner null proprement');

const serverDocSnap = await getDocFromServer({ id: 'demo_mestre_nachuva', path: 'users/demo_mestre_nachuva' });
assert.strictEqual(serverDocSnap.exists(), true, 'getDocFromServer doit lire le document démo local');
const demoRole = serverDocSnap.data().role;
assert.ok(Boolean(demoRole), 'getDocFromServer doit retourner un profil démo avec un rôle valide');

const eqSnap = await getDocs(query({ id: 'users', path: 'users' }, where('role', '==', demoRole)));
assert(eqSnap.docs.length >= 1, 'where("==") doit filtrer localement la collection démo');
assert(eqSnap.docs.every((d) => d.data().role === demoRole), 'Tous les résultats where("==") doivent matcher le rôle demandé');

const sampleWithTag = serverDocSnap.data().tags?.[0];
if (sampleWithTag) {
  const arrSnap = await getDocs(query({ id: 'users', path: 'users' }, where('tags', 'array-contains', sampleWithTag)));
  assert(arrSnap.docs.length >= 1, 'where("array-contains") doit retourner au moins un profil démo');
  assert(
    arrSnap.docs.every((d) => Array.isArray(d.data().tags) && d.data().tags.includes(sampleWithTag)),
    'Tous les résultats where("array-contains") doivent contenir le tag'
  );
}
console.log('  ✅ [PASS] Étanchéité Mode Démo (functions, auth, getDocFromServer, where) validée');

// ---------------------------------------------------------------------------
// 5. Contrôles statiques & parité 1:1 fr.js / pt.js
// ---------------------------------------------------------------------------
const functionsIndex = fs.readFileSync('functions/index.js', 'utf8');
assert(!functionsIndex.includes('exports.onUserCreated ='), 'Le double trigger onUserCreated doit être supprimé');
assert(functionsIndex.includes('exports.reconcileManualMemberOnLogin'), 'reconcileManualMemberOnLogin doit être exposé');
assert(!functionsIndex.includes("throw new HttpsError(\n            'failed-precondition',\n        );"), 'provisionNewMestre doit avoir un message explicite');

const loginSrc = fs.readFileSync('src/components/Login.jsx', 'utf8');
assert(!/\balert\s*\(/.test(loginSrc), 'Login.jsx ne doit plus contenir aucun alert() natif');
assert(loginSrc.includes('getRedirectResult'), 'Login.jsx doit gérer getRedirectResult');

const pendingSrc = fs.readFileSync('src/components/auth/PendingValidationScreen.jsx', 'utf8');
const archivedSrc = fs.readFileSync('src/components/auth/ArchivedAccountScreen.jsx', 'utf8');
assert(!pendingSrc.includes('O Girador Manager'), 'PendingValidationScreen ne doit plus mentionner O Girador Manager');
assert(!archivedSrc.includes('O Girador Manager'), 'ArchivedAccountScreen ne doit plus mentionner O Girador Manager');
assert(pendingSrc.includes('useTranslation') && archivedSrc.includes('useTranslation'), 'Les écrans sas doivent utiliser useTranslation');

const appSrc = fs.readFileSync('src/App.jsx', 'utf8');
assert(
  appSrc.includes('App - Erreur association groupe automatique') &&
    /App - Erreur association groupe automatique[\s\S]{0,120}cleanGroupParamsFromUrl\(\)/.test(appSrc),
  'App.jsx doit appeler cleanGroupParamsFromUrl() dans le catch de bascule ?groupe='
);

const viteSrc = fs.readFileSync('vite.config.js', 'utf8');
assert(viteSrc.includes("'firebase/functions'") && viteSrc.includes('functionsDemoAdapter.js'), 'vite.config.js doit aliaser firebase/functions');

function collectKeys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => {
    const p = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === 'object' && !Array.isArray(v) ? collectKeys(v, p) : [p];
  });
}
const frAuthKeys = collectKeys(fr.authScreens, 'authScreens').sort();
const ptAuthKeys = collectKeys(pt.authScreens, 'authScreens').sort();
assert.deepStrictEqual(frAuthKeys, ptAuthKeys, 'Parité 1:1 fr.authScreens / pt.authScreens exigée');

const allFrKeys = collectKeys(fr).sort();
const allPtKeys = collectKeys(pt).sort();
assert.deepStrictEqual(allFrKeys, allPtKeys, 'Parité globale 1:1 fr.js / pt.js exigée');
console.log(`  ✅ [PASS] Contrôles statiques & parité 1:1 fr.js/pt.js (${allFrKeys.length} clés) validés`);

console.log('🏆 SUCCÈS TOTAL : TOUS LES TESTS PALIER 1B SONT VERTS !');
