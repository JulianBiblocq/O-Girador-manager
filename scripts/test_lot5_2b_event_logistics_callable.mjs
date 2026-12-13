/**
 * Test Lot 5.2b : callable `manageEventLogistics` (covoiturage, bac costumes, relances vestiaire).
 * Vérifie l'autorisation par badge personnalisé (direct ou `inheritsFrom`), l'isolation multi-tenant,
 * le rejet des comptes inactifs, l'idempotence du bac et le support du Mode Démo.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { handleManageEventLogistics } = require('../functions/helpers/eventLogisticsActionHelper.js');

let passed = 0;
async function check(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${label}`);
}

/** Faux Firestore Admin en mémoire (get, update, set, where, runTransaction). */
function createFakeDb(seed) {
  const store = new Map(Object.entries(seed));
  let autoId = 0;
  const makeRef = (collectionName, id) => ({
    id,
    path: `${collectionName}/${id}`,
    async get() { return makeSnap(this); },
    async update(data) { store.set(this.path, { ...store.get(this.path), ...data }); }
  });
  const makeSnap = (ref) => ({
    id: ref.id,
    ref,
    exists: store.has(ref.path),
    data: () => store.get(ref.path)
  });
  const makeQuery = (collectionName, field, value) => ({
    async get() { return queryResult(collectionName, field, value); }
  });
  const queryResult = (collectionName, field, value) => {
    const docs = [...store.keys()]
      .filter((key) => key.startsWith(`${collectionName}/`))
      .filter((key) => store.get(key)[field] === value)
      .map((key) => makeSnap(makeRef(collectionName, key.split('/')[1])));
    return { docs, forEach: (cb) => docs.forEach(cb) };
  };
  return {
    store,
    collection: (name) => ({
      doc: (id) => makeRef(name, id || `auto_${(autoId += 1)}`),
      where: (field, _op, value) => makeQuery(name, field, value)
    }),
    async runTransaction(fn) {
      const writes = [];
      const tx = {
        get: async (target) => target.get(),
        update: (ref, data) => writes.push(() => ref.update(data)),
        set: (ref, data) => writes.push(async () => store.set(ref.path, data))
      };
      const result = await fn(tx);
      for (const write of writes) await write();
      return result;
    }
  };
}

const TAGS = [
  { id: 'fee-couture', nomM: 'Fée Couture', nomF: 'Fée Couture' },
  { id: 'regie-camion', nomM: 'Régie Camion', nomF: 'Régie Camion' },
  { id: 'camionneur', nomM: 'Camionneur', inheritsFrom: ['regie-camion'] }
];

function buildSeed(overrides = {}) {
  return {
    'associations/samba_a': {
      tagsDisponibles: TAGS,
      permissionsMatrice: { 'wardrobe-pieces': ['fee-couture'], 'logistics-carpool': ['regie-camion'], logistique: ['regie-camion'] }
    },
    'events/evt1': {
      groupId: 'Samba_A',
      titre: 'Fête',
      enableCarpool: false,
      inscriptions: [
        { userId: 'm1', status: 'present', costumeStatus: 'rendu', userName: 'Ana' },
        { userId: 'm2', status: 'present', userName: 'Bia' },
        { userId: 'm3', status: 'present', costumeStatus: 'lavage' }
      ]
    },
    'wardrobeInventory/p1': { groupId: 'samba_a', emprunteurId: 'm1', statut: 'prete' },
    'wardrobeInventory/p2': { groupId: 'samba_a', emprunteurId: 'm3', statut: 'prete' },
    'wardrobeInventory/p3': { groupId: 'autre_groupe', emprunteurId: 'm1', statut: 'prete' },
    'users/fee': { groupId: 'samba_a', tags: ['fee-couture'] },
    'users/camion': { groupId: 'samba_a', tags: ['camionneur'] },
    'users/simple': { groupId: 'samba_a', tags: [] },
    'users/mestre': { groupId: 'samba_a', role: 'mestre' },
    'users/nouveau': { groupId: 'samba_a', tags: ['fee-couture'], isNew: true },
    'users/nouveauOnboarde': { groupId: 'samba_a', tags: ['fee-couture'], isNew: true, onboardingCompleted: true },
    'users/pendingFlag': { groupId: 'samba_a', tags: ['fee-couture'], pending: true },
    'users/archive': { groupId: 'samba_a', tags: ['fee-couture'], isArchived: true },
    'users/autreFee': { groupId: 'autre_groupe', tags: ['fee-couture'] },
    ...overrides
  };
}

async function call(db, uid, data) {
  return handleManageEventLogistics({ db, request: { auth: uid ? { uid } : null, data } });
}

async function expectCode(promise, code) {
  await assert.rejects(promise, (err) => err?.code === code);
}

console.log('Lot 5.2b — manageEventLogistics');

await check('badge personnalisé "Fée Couture" autorisé sur process_wardrobe_return (matrice, direct)', async () => {
  const db = createFakeDb(buildSeed());
  const result = await call(db, 'fee', { action: 'process_wardrobe_return', eventId: 'evt1', groupId: 'SAMBA_A' });
  assert.equal(result.ok, true);
  assert.equal(result.processedPieces, 1, 'seule la pièce du même groupe et du membre au bac est basculée');
  assert.equal(db.store.get('events/evt1').costumesBacTraites, true);
  assert.equal(db.store.get('events/evt1').costumesBacStatus, 'au_sale');
  assert.equal(db.store.get('wardrobeInventory/p1').statut, 'au_sale');
  assert.equal(db.store.get('wardrobeInventory/p2').statut, 'prete', 'tenue lavage maison non touchée');
  assert.equal(db.store.get('wardrobeInventory/p3').statut, 'prete', 'pièce d\'un autre groupe non touchée');
});

await check('badge "Camionneur" hérité de "Régie Camion" (inheritsFrom) autorisé sur toggle_carpool', async () => {
  const db = createFakeDb(buildSeed());
  const result = await call(db, 'camion', { action: 'toggle_carpool', eventId: 'evt1', enableCarpool: true });
  assert.equal(result.enableCarpool, true);
  assert.equal(db.store.get('events/evt1').enableCarpool, true);
});

await check('badge Régie Camion autorisé sur le bac (pôle Logistique) ; Fée Couture refusée sur le covoiturage', async () => {
  const db = createFakeDb(buildSeed());
  await call(db, 'camion', { action: 'process_wardrobe_return', eventId: 'evt1' });
  await expectCode(call(db, 'fee', { action: 'toggle_carpool', eventId: 'evt1', enableCarpool: true }), 'permission-denied');
});

await check('exécutif (mestre) autorisé sans badge', async () => {
  const db = createFakeDb(buildSeed());
  const result = await call(db, 'mestre', { action: 'toggle_carpool', eventId: 'evt1', enableCarpool: true });
  assert.equal(result.ok, true);
});

await check('simple membre sans badge autorisé rejeté (permission-denied)', async () => {
  const db = createFakeDb(buildSeed());
  await expectCode(call(db, 'simple', { action: 'toggle_carpool', eventId: 'evt1', enableCarpool: true }), 'permission-denied');
  await expectCode(call(db, 'simple', { action: 'process_wardrobe_return', eventId: 'evt1' }), 'permission-denied');
  assert.equal(db.store.get('events/evt1').costumesBacTraites, undefined);
});

await check('comptes isNew, onboardingCompleted et isArchived rejetés', async () => {
  const db = createFakeDb(buildSeed());
  await expectCode(call(db, 'nouveau', { action: 'process_wardrobe_return', eventId: 'evt1' }), 'permission-denied');
  await expectCode(call(db, 'nouveauOnboarde', { action: 'process_wardrobe_return', eventId: 'evt1' }), 'permission-denied');
  await expectCode(call(db, 'pendingFlag', { action: 'process_wardrobe_return', eventId: 'evt1' }), 'permission-denied');
  await expectCode(call(db, 'archive', { action: 'process_wardrobe_return', eventId: 'evt1' }), 'permission-denied');
});

await check('référent d\'un autre groupId rejeté (isolation multi-tenant) et groupId payload divergent rejeté', async () => {
  const db = createFakeDb(buildSeed());
  await expectCode(call(db, 'autreFee', { action: 'process_wardrobe_return', eventId: 'evt1' }), 'permission-denied');
  await expectCode(call(db, 'fee', { action: 'process_wardrobe_return', eventId: 'evt1', groupId: 'autre_groupe' }), 'permission-denied');
  assert.equal(db.store.get('wardrobeInventory/p3').statut, 'prete');
});

await check('non authentifié, utilisateur inconnu, événement absent et action invalide', async () => {
  const db = createFakeDb(buildSeed());
  await expectCode(call(db, null, { action: 'toggle_carpool', eventId: 'evt1' }), 'unauthenticated');
  await expectCode(call(db, 'fantome', { action: 'toggle_carpool', eventId: 'evt1' }), 'permission-denied');
  await expectCode(call(db, 'mestre', { action: 'toggle_carpool', eventId: 'absent' }), 'not-found');
  await expectCode(call(db, 'mestre', { action: 'supprimer_tout', eventId: 'evt1' }), 'invalid-argument');
});

await check('process_wardrobe_return idempotent : second appel refusé (failed-precondition) sans réécriture', async () => {
  const db = createFakeDb(buildSeed());
  await call(db, 'fee', { action: 'process_wardrobe_return', eventId: 'evt1' });
  const firstDate = db.store.get('events/evt1').costumesBacDate;
  await expectCode(call(db, 'fee', { action: 'process_wardrobe_return', eventId: 'evt1' }), 'failed-precondition');
  assert.equal(db.store.get('events/evt1').costumesBacDate, firstDate);
});

await check('send_wardrobe_reminder : relance par référent Costumerie puis anti-spam 24 h', async () => {
  const db = createFakeDb(buildSeed());
  await call(db, 'fee', { action: 'send_wardrobe_reminder', eventId: 'evt1', targetUserId: 'm2' });
  const queued = [...db.store.keys()].filter((key) => key.startsWith('notifications_queue/'));
  assert.equal(queued.length, 1);
  assert.equal(db.store.get(queued[0]).recipientId, 'm2');
  await expectCode(call(db, 'fee', { action: 'send_wardrobe_reminder', eventId: 'evt1', targetUserId: 'm2' }), 'failed-precondition');
  await expectCode(call(db, 'fee', { action: 'send_wardrobe_reminder', eventId: 'evt1', targetUserId: 'm1' }), 'failed-precondition');
});

// --- Mode Démo : simulation locale sans appel réseau ---
const memoryStorage = new Map();
globalThis.sessionStorage = {
  getItem: (key) => (memoryStorage.has(key) ? memoryStorage.get(key) : null),
  setItem: (key, value) => memoryStorage.set(key, String(value)),
  removeItem: (key) => memoryStorage.delete(key)
};
globalThis.window = {
  location: { pathname: '/demo/', search: '' },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {}
};
globalThis.CustomEvent = class CustomEvent { constructor(name, init) { this.type = name; this.detail = init?.detail; } };

await check('Mode Démo : functionsDemoAdapter simule manageEventLogistics (état local, idempotent)', async () => {
  const { setDemoDoc, getDemoDoc } = await import('../src/demo/demoManager.js');
  const { simulateDemoCallable } = await import('../src/demo/functionsDemoAdapter.js');
  setDemoDoc('events', 'evt_demo', {
    id: 'evt_demo',
    enableCarpool: false,
    inscriptions: [{ userId: 'd1', status: 'present', costumeStatus: 'rendu' }]
  });
  const carpool = simulateDemoCallable('manageEventLogistics', { action: 'toggle_carpool', eventId: 'evt_demo', enableCarpool: true });
  assert.equal(carpool.demo, true);
  assert.equal(getDemoDoc('events', 'evt_demo').enableCarpool, true);
  simulateDemoCallable('manageEventLogistics', { action: 'process_wardrobe_return', eventId: 'evt_demo' });
  assert.equal(getDemoDoc('events', 'evt_demo').costumesBacTraites, true);
  assert.throws(() => simulateDemoCallable('manageEventLogistics', { action: 'process_wardrobe_return', eventId: 'evt_demo' }));
});

console.log(`\n${passed} vérifications réussies.`);
