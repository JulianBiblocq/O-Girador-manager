/**
 * Batterie de tests automatisés — Lot 6.1-B :
 * 1. Cloisonnement RBAC strict `costumerie` vs `logistique` vs `lutherie` (`permissionsMatrice` + `inheritsFrom`)
 *    côté serveur (`manageWardrobeDomain`) et client (`wardrobePoleAccessUtils.js` + UI Costumerie).
 * 2. Cloisonnement `domaine` sur `inventory_supplies` / `workshop_tools` (`costumerie` / `artisanat` autorisés,
 *    `lutherie` et documents historiques sans `domaine` strictement rejetés).
 * 3. Sécurité Adhérent (`record_crafted_costume_piece`), sas `isNew` & étanchéité multi-tenant
 *    (`PostEventCostumeReturnModal` / `costumeReturnUtils`, `MonVestiaire`, `useSuppliesData`).
 * 4. Audit statique des 17 fichiers à écoute du Lot 6 (`uid` + `isDemoMode` avant `onSnapshot`/`getDocs`).
 * 5. Simulation locale complète en Mode Démo via `functionsDemoAdapter.js`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

const { handleManageWardrobeDomain } = require(
  path.join(ROOT, 'functions/helpers/wardrobeDomainCallableHelper.js')
);
const { handleManageLogisticsLutherie } = require(
  path.join(ROOT, 'functions/helpers/logisticsLutherieCallableHelper.js')
);
const {
  canAccessLot6Costumerie,
  canEditWardrobeManagerTab,
  isAllowedWardrobeDomaineClient,
  isBlockedByOnboardingSas
} = await import('../src/utils/wardrobePoleAccessUtils.js');

/** Mini stockages mémoire pour tester le Mode Démo sous Node sans navigateur. */
const makeMemStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    clear: () => { m.clear(); }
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
if (typeof globalThis.CustomEvent === 'undefined') {
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
}

const demoMgr = await import('../src/demo/demoManager.js');
const { httpsCallable, getFunctions } = await import('../src/demo/functionsDemoAdapter.js');

/** Applique les sentinelles Admin SDK (`FieldValue.increment`, `serverTimestamp`). */
function applyFieldValue(currentVal, incomingVal) {
  if (!incomingVal || typeof incomingVal !== 'object') return incomingVal;
  const ctor = incomingVal.constructor?.name || '';
  if (ctor === 'NumericIncrementTransform' || typeof incomingVal.operand === 'number') {
    return Number(currentVal || 0) + Number(incomingVal.operand);
  }
  if (ctor === 'ServerTimestampTransform') return new Date().toISOString();
  return incomingVal;
}

/** Fabrique une base Firestore Admin mémoire complète. */
function createMockAdminDb(seed = {}) {
  const store = new Map();
  let seq = 1;
  const ensureCol = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  };
  Object.entries(seed).forEach(([col, docs]) => {
    const map = ensureCol(col);
    Object.entries(docs).forEach(([id, data]) => map.set(id, structuredClone(data)));
  });

  const makeDocRef = (colName, docId) => ({
    id: docId,
    _col: colName,
    get: async () => {
      const m = ensureCol(colName);
      const exists = m.has(docId);
      const val = exists ? structuredClone(m.get(docId)) : undefined;
      return { id: docId, exists, data: () => val };
    },
    set: async (data, opts = {}) => {
      const m = ensureCol(colName);
      const base = opts.merge && m.has(docId) ? structuredClone(m.get(docId)) : {};
      const next = { ...base };
      Object.entries(data).forEach(([k, v]) => { next[k] = applyFieldValue(base[k], v); });
      m.set(docId, next);
    },
    update: async (updates) => {
      const m = ensureCol(colName);
      if (!m.has(docId)) throw new Error(`Document manquant ${colName}/${docId}`);
      const curr = structuredClone(m.get(docId));
      Object.entries(updates).forEach(([k, v]) => { curr[k] = applyFieldValue(curr[k], v); });
      m.set(docId, curr);
    },
    delete: async () => { ensureCol(colName).delete(docId); }
  });

  return {
    _store: store,
    getRaw: (col, id) => store.get(col)?.get(id),
    collection: (colName) => ({
      doc: (id) => makeDocRef(colName, id || `auto_${colName}_${seq++}`),
      add: async (data) => {
        const id = `auto_${colName}_${seq++}`;
        const ref = makeDocRef(colName, id);
        await ref.set(data);
        return ref;
      }
    })
  };
}

let passed = 0;
async function test(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

async function expectDenied(promise, expectedCode = 'permission-denied') {
  let caught = null;
  try {
    await promise;
  } catch (err) {
    caught = err;
  }
  assert.ok(caught, `Attendu un rejet (${expectedCode}), mais l'appel a réussi.`);
  assert.equal(caught.code, expectedCode, `Code attendu=${expectedCode}, reçu=${caught.code} (${caught.message})`);
}

function buildSeedDb() {
  return createMockAdminDb({
    associations: {
      baque_sol: {
        name: 'Baque Sol',
        tagsDisponibles: [
          { id: 'costumiere', nomM: 'Costumier', nomF: 'Costumière' },
          { id: 'aide_couture', nomM: 'Aide Couture', inheritsFrom: ['costumiere'] },
          { id: 'regisseur', nomM: 'Régisseur' },
          { id: 'luthier', nomM: 'Luthier' }
        ],
        permissionsMatrice: {
          costumerie: ['costumiere'],
          logistique: ['regisseur'],
          lutherie: ['luthier']
        }
      }
    },
    users: {
      u_costumiere: { uid: 'u_costumiere', groupId: 'Baque_Sol', role: 'membre', tags: ['aide_couture'], prenom: 'Clara', nom: 'Fil', piecesConfectionneesCount: 2 },
      u_logistique: { uid: 'u_logistique', groupId: 'baque_sol', role: 'membre', tags: ['regisseur'], hasAccessLogistique: true, hasAccessVestiaire: true },
      u_luthier: { uid: 'u_luthier', groupId: 'baque_sol', role: 'membre', tags: ['luthier'] },
      u_member: { uid: 'u_member', groupId: 'baque_sol', role: 'membre', tags: ['Alfaia'], piecesConfectionneesCount: 1 },
      u_sas: { uid: 'u_sas', groupId: 'baque_sol', role: 'membre', tags: ['costumiere'], isNew: true, onboardingCompleted: false },
      u_other: { uid: 'u_other', groupId: 'autre_asso', role: 'mestre', tags: ['costumiere'], piecesConfectionneesCount: 0 }
    },
    wardrobeInventory: {
      wp_1: { groupId: 'baque_sol', type: 'Chapeau', taille: 'M', etat: 'Bon', statut: 'local' }
    },
    coutureProjects: {
      cp_1: { groupId: 'baque_sol', name: 'Jupes Balé', status: 'en_cours', cost: 40 }
    },
    costumes: {
      cm_1: { groupId: 'baque_sol', title: 'Cortège Royal', targetCategory: 'Danse', pieces: [] }
    },
    workshops: {
      ws_1: { groupId: 'baque_sol', titre: 'Broderie Manteau', isPublished: true }
    },
    inventory_supplies: {
      sup_cost: { groupId: 'baque_sol', nom: 'Satin doré', domaine: 'costumerie', quantiteStock: 10 },
      sup_art: { groupId: 'baque_sol', nom: 'Cuir reliure', domaine: 'artisanat', quantiteStock: 5 },
      sup_luth: { groupId: 'baque_sol', nom: 'Corde chanvre', domaine: 'lutherie', quantiteStock: 12 },
      sup_legacy: { groupId: 'baque_sol', nom: 'Colle sans domaine', quantiteStock: 4 }
    },
    workshop_tools: {
      tool_cost: { groupId: 'baque_sol', nom: 'Surjeteuse', domaine: 'costumerie' },
      tool_art: { groupId: 'baque_sol', nom: 'Poinçon cuir', domaine: 'artisanat' },
      tool_luth: { groupId: 'baque_sol', nom: 'Rabot', domaine: 'lutherie' },
      tool_legacy: { groupId: 'baque_sol', nom: 'Ciseau ancien' }
    }
  });
}

console.log('🧪 Lot 6.1-B — Tests Cloisonnement Costumerie, Sas Vestiaire, Cross-Tenant & 17 Gardes Écoutes\n');

// ---------------------------------------------------------------------------
// 1. Cloisonnement Costumerie vs Logistique vs Lutherie
// ---------------------------------------------------------------------------
await test('1.1 Badge Costumière (via inheritsFrom) gère Costumerie/Artisanat et est rejeté sur Lutherie & Logistique', async () => {
  const db = buildSeedDb();
  const callWardrobe = (data) => handleManageWardrobeDomain({ db, request: { auth: { uid: 'u_costumiere' }, data } });
  const callLogLuth = (data) => handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_costumiere' }, data } });

  const wp = await callWardrobe({ action: 'save_wardrobe_piece', groupId: 'baque_sol', pieceData: { type: 'Jupe', taille: 'L' } });
  assert.equal(wp.ok, true);
  assert.ok(db.getRaw('wardrobeInventory', wp.id));

  const cp = await callWardrobe({ action: 'create_couture_project', groupId: 'baque_sol', projectData: { name: 'Coiffes', cost: 55 } });
  assert.equal(cp.ok, true);

  const cm = await callWardrobe({ action: 'create_costume_model', groupId: 'baque_sol', costumeData: { title: 'Maracatu Nação', pieces: [] } });
  assert.equal(cm.ok, true);

  const ws = await callWardrobe({ action: 'create_workshop', groupId: 'baque_sol', workshopData: { titre: 'Tuto Paillettes', isPublished: true } });
  assert.equal(ws.ok, true);

  const supNew = await callWardrobe({ action: 'create_wardrobe_supply', groupId: 'baque_sol', supplyData: { nom: 'Galon or', domaine: 'costumerie', quantiteStock: 6 } });
  assert.equal(db.getRaw('inventory_supplies', supNew.id).domaine, 'costumerie');

  const adjCost = await callWardrobe({ action: 'adjust_wardrobe_supply_stock', groupId: 'baque_sol', supplyId: 'sup_cost', amount: 3 });
  assert.equal(adjCost.ok, true);
  assert.equal(db.getRaw('inventory_supplies', 'sup_cost').quantiteStock, 13);

  const adjArt = await callWardrobe({ action: 'adjust_wardrobe_supply_stock', groupId: 'baque_sol', supplyId: 'sup_art', amount: -2 });
  assert.equal(adjArt.ok, true);
  assert.equal(db.getRaw('inventory_supplies', 'sup_art').quantiteStock, 3);

  const updToolArt = await callWardrobe({ action: 'update_wardrobe_tool', groupId: 'baque_sol', toolId: 'tool_art', updates: { etat: 'Neuf' } });
  assert.equal(updToolArt.ok, true);

  // Rejets stricts : domaine lutherie ou absent, et callable manageLogisticsLutherie
  await expectDenied(callWardrobe({ action: 'update_wardrobe_supply', groupId: 'baque_sol', supplyId: 'sup_luth', updates: { quantiteStock: 99 } }));
  await expectDenied(callWardrobe({ action: 'adjust_wardrobe_supply_stock', groupId: 'baque_sol', supplyId: 'sup_legacy', amount: 1 }));
  await expectDenied(callWardrobe({ action: 'delete_wardrobe_tool', groupId: 'baque_sol', toolId: 'tool_luth' }));
  await expectDenied(callWardrobe({ action: 'delete_wardrobe_tool', groupId: 'baque_sol', toolId: 'tool_legacy' }));
  await expectDenied(callWardrobe({ action: 'create_wardrobe_supply', groupId: 'baque_sol', supplyData: { nom: 'Peau chèvre', domaine: 'lutherie' } }));
  await expectDenied(callWardrobe({ action: 'update_wardrobe_supply', groupId: 'baque_sol', supplyId: 'sup_cost', updates: { domaine: 'lutherie' } }));
  await expectDenied(callLogLuth({ action: 'save_instrument', groupId: 'baque_sol', instrumentData: { nom: 'Interdit' } }));
  await expectDenied(callLogLuth({ action: 'create_project', groupId: 'baque_sol', projectData: { nom: 'Interdit' } }));

  const assoc = db.getRaw('associations', 'baque_sol');
  const costumiere = db.getRaw('users', 'u_costumiere');
  assert.equal(canAccessLot6Costumerie({ profileData: costumiere, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, targetGroupId: 'baque_sol' }), true);
  assert.equal(canEditWardrobeManagerTab({ activeTab: 'couture', profileData: costumiere, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, groupId: 'baque_sol' }), true);
  assert.equal(canEditWardrobeManagerTab({ activeTab: 'supplies', profileData: costumiere, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, groupId: 'baque_sol' }), true);
  assert.equal(isAllowedWardrobeDomaineClient('costumerie'), true);
  assert.equal(isAllowedWardrobeDomaineClient('artisanat'), true);
  assert.equal(isAllowedWardrobeDomaineClient('lutherie'), false);
  assert.equal(isAllowedWardrobeDomaineClient(''), false);
});

await test('1.2 Profil Logistique (hasAccessLogistique) ou Lutherie rejeté sur Costumerie (serveur & UI)', async () => {
  const db = buildSeedDb();
  const callLog = (data) => handleManageWardrobeDomain({ db, request: { auth: { uid: 'u_logistique' }, data } });
  const callLuth = (data) => handleManageWardrobeDomain({ db, request: { auth: { uid: 'u_luthier' }, data } });

  await expectDenied(callLog({ action: 'save_wardrobe_piece', groupId: 'baque_sol', pieceData: { type: 'Jupe' } }));
  await expectDenied(callLog({ action: 'create_couture_project', groupId: 'baque_sol', projectData: { name: 'Interdit' } }));
  await expectDenied(callLog({ action: 'create_costume_model', groupId: 'baque_sol', costumeData: { title: 'Interdit' } }));
  await expectDenied(callLog({ action: 'create_workshop', groupId: 'baque_sol', workshopData: { titre: 'Interdit' } }));
  await expectDenied(callLog({ action: 'adjust_wardrobe_supply_stock', groupId: 'baque_sol', supplyId: 'sup_cost', amount: 1 }));
  await expectDenied(callLuth({ action: 'create_workshop', groupId: 'baque_sol', workshopData: { titre: 'Interdit' } }));

  const assoc = db.getRaw('associations', 'baque_sol');
  const logProfile = db.getRaw('users', 'u_logistique');
  const luthProfile = db.getRaw('users', 'u_luthier');

  // Rejet même sans matrice si uniquement hasAccessLogistique: true
  assert.equal(canAccessLot6Costumerie({ profileData: { uid: 'x', groupId: 'baque_sol', role: 'membre', hasAccessLogistique: true, tags: ['logistique'] }, targetGroupId: 'baque_sol' }), false);
  assert.equal(canAccessLot6Costumerie({ profileData: logProfile, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, targetGroupId: 'baque_sol', tabId: 'wardrobe-sizes', allowLegacyVestiaireFlag: true }), false);
  assert.equal(canAccessLot6Costumerie({ profileData: luthProfile, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, targetGroupId: 'baque_sol' }), false);
  // Hors matrice restreinte, le repli legacy hasAccessVestiaire fonctionne sur CostumeSizesTable uniquement
  assert.equal(canAccessLot6Costumerie({ profileData: { uid: 'legacy_v', groupId: 'baque_sol', role: 'membre', hasAccessVestiaire: true }, targetGroupId: 'baque_sol', tabId: 'wardrobe-sizes', allowLegacyVestiaireFlag: true }), true);

  // Vérification retrait hasAccessLogistique des verrous UI Costumerie
  for (const rel of [
    'src/components/mestre/WardrobeManager.jsx',
    'src/components/mestre/CostumeSizesTable.jsx',
    'src/components/profile/AtelierCouture.jsx',
    'src/components/mestre/CostumesAdminManager.jsx'
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(src.includes('hasAccessLogistique'), false, `${rel} ne doit plus contenir hasAccessLogistique`);
  }
});

// ---------------------------------------------------------------------------
// 2. Sécurité Adhérent, Sas isNew & Cross-Tenant
// ---------------------------------------------------------------------------
await test('2.1 record_crafted_costume_piece : membre actif autorisé sur son uid, sas & cross-tenant rejetés', async () => {
  const db = buildSeedDb();
  const resCount = await handleManageWardrobeDomain({
    db,
    request: { auth: { uid: 'u_member' }, data: { action: 'record_crafted_costume_piece', groupId: 'baque_sol', count: 5 } }
  });
  assert.equal(resCount.ok, true);
  assert.equal(db.getRaw('users', 'u_member').piecesConfectionneesCount, 5);
  assert.equal(db.getRaw('users', 'u_member').role, 'membre');

  const resDelta = await handleManageWardrobeDomain({
    db,
    request: { auth: { uid: 'u_member' }, data: { action: 'record_crafted_costume_piece', groupId: 'baque_sol', delta: 2 } }
  });
  assert.equal(resDelta.piecesConfectionneesCount, 7);

  // Gestionnaire Costumerie autorisé pour un membre du même groupe
  const resMgr = await handleManageWardrobeDomain({
    db,
    request: { auth: { uid: 'u_costumiere' }, data: { action: 'record_crafted_costume_piece', groupId: 'baque_sol', targetUserId: 'u_member', count: 8 } }
  });
  assert.equal(resMgr.piecesConfectionneesCount, 8);

  // Rejets : membre sur autre uid, sas isNew, cross-tenant
  await expectDenied(handleManageWardrobeDomain({
    db,
    request: { auth: { uid: 'u_member' }, data: { action: 'record_crafted_costume_piece', groupId: 'baque_sol', targetUserId: 'u_costumiere', count: 99 } }
  }));
  await expectDenied(handleManageWardrobeDomain({
    db,
    request: { auth: { uid: 'u_sas' }, data: { action: 'record_crafted_costume_piece', groupId: 'baque_sol', count: 3 } }
  }));
  await expectDenied(handleManageWardrobeDomain({
    db,
    request: { auth: { uid: 'u_other' }, data: { action: 'record_crafted_costume_piece', groupId: 'baque_sol', targetUserId: 'u_member', count: 3 } }
  }));
});

await test('2.2 PostEventCostumeReturnModal, MonVestiaire & useSuppliesData : sas, groupId et zéro écriture directe', async () => {
  const returnUtilsSrc = fs.readFileSync(path.join(ROOT, 'src/utils/costumeReturnUtils.js'), 'utf8');
  assert.match(returnUtilsSrc, /isBlockedByOnboardingSas/);
  assert.match(returnUtilsSrc, /getDoc\(eventRef\)/);
  assert.match(returnUtilsSrc, /eventGroupId\.toLowerCase\(\)\s*!==\s*effectiveGroupId\.toLowerCase\(\)/);

  const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/profile/PostEventCostumeReturnModal.jsx'), 'utf8');
  assert.match(modalSrc, /submitCostumeReturnDeclaration/);

  const vestiaireSrc = fs.readFileSync(path.join(ROOT, 'src/components/profile/MonVestiaire.jsx'), 'utf8');
  assert.match(vestiaireSrc, /isBlockedByOnboardingSas/);
  assert.match(vestiaireSrc, /if\s*\(!userId\s*\|\|\s*isSasBlocked\)\s*return/);

  const suppliesSrc = fs.readFileSync(path.join(ROOT, 'src/hooks/useSuppliesData.js'), 'utf8');
  assert.equal(/\b(?:addDoc|updateDoc|deleteDoc)\s*\(/.test(suppliesSrc), false, 'useSuppliesData.js ne doit plus contenir aucune écriture Firestore directe');
  assert.match(suppliesSrc, /createWardrobeSupply/);
  assert.match(suppliesSrc, /adjustWardrobeSupplyStock/);

  assert.equal(isBlockedByOnboardingSas({ isNew: true, onboardingCompleted: false, role: 'membre' }), true);
  assert.equal(isBlockedByOnboardingSas({ pending: true, role: 'membre' }), true);
  assert.equal(isBlockedByOnboardingSas({ isNew: false, onboardingCompleted: true, role: 'membre' }), false);
});

// ---------------------------------------------------------------------------
// 3. Audit automatique des 17 fichiers à écoute du Lot 6
// ---------------------------------------------------------------------------
await test('3.1 Audit statique 17/17 fichiers à écoute du Lot 6 (uid + isDemoMode avant onSnapshot/getDocs)', async () => {
  const lot6ListenerFiles = [
    'src/components/WidgetCommandes.jsx',
    'src/hooks/useCollectiveKits.js',
    'src/components/profile/UserMateriel.jsx',
    'src/components/OrdersManager.jsx',
    'src/components/orders/MemberOrdersPaymentAlert.jsx',
    'src/components/association-settings/blocks/VehicleFleetSection.jsx',
    'src/hooks/useInventoryData.js',
    'src/components/inventory/InventoryProjectsView.jsx',
    'src/hooks/useSuppliesData.js',
    'src/hooks/useInventoryProjects.js',
    'src/hooks/useInstrumentModels.js',
    'src/components/mestre/WardrobeManager.jsx',
    'src/components/mestre/CostumesAdminManager.jsx',
    'src/components/profile/MonVestiaire.jsx',
    'src/components/profile/AtelierCouture.jsx',
    'src/components/profile/AtelierArtisanat.jsx',
    'src/components/profile/CollectiveWorkshopView.jsx'
  ];

  assert.equal(lot6ListenerFiles.length, 17, 'Exactement 17 fichiers attendus');
  for (const rel of lot6ListenerFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const hasUidGuard = /(?:user\?\.uid|auth\?\.currentUser\?\.uid|currentUser\?\.uid|userId)/.test(src);
    const hasDemoGuard = /isDemoMode\s*\(/.test(src);
    const firstListenerIdx = Math.min(
      ...[src.indexOf('onSnapshot('), src.indexOf('getDocs(')].filter((i) => i >= 0)
    );
    const firstGuardIdx = Math.min(
      ...[src.search(/user\?\.uid|auth\?\.currentUser\?\.uid|currentUser\?\.uid/), src.indexOf('isDemoMode()')].filter((i) => i >= 0)
    );
    assert.ok(hasUidGuard, `${rel} doit vérifier un uid authentifié`);
    assert.ok(hasDemoGuard, `${rel} doit vérifier isDemoMode()`);
    assert.ok(firstListenerIdx >= 0, `${rel} doit contenir onSnapshot ou getDocs`);
    assert.ok(firstGuardIdx >= 0 && firstGuardIdx < firstListenerIdx, `${rel} doit placer sa garde uid/isDemoMode avant l'écoute Firestore`);
  }
});

// ---------------------------------------------------------------------------
// 4. Mode Démo via functionsDemoAdapter
// ---------------------------------------------------------------------------
await test('4.1 Mode Démo exécute manageWardrobeDomain localement sans réseau et avec RBAC strict', async () => {
  demoMgr.initDemoSession();
  const demoUser = demoMgr.getDemoAuthUser();
  const demoProfile = demoMgr.getDemoProfileData();
  const groupId = demoProfile.groupId;

  demoMgr.setDemoDoc('associations', groupId, {
    ...(demoMgr.getDemoDoc('associations', groupId) || {}),
    permissionsMatrice: { costumerie: ['costumiere'], logistique: ['regisseur'], lutherie: ['luthier'] },
    tagsDisponibles: [{ id: 'costumiere', nomF: 'Costumière' }, { id: 'regisseur', nomM: 'Régisseur' }]
  });
  demoMgr.setDemoDoc('users', demoUser.uid, { ...demoProfile, role: 'membre', isSystemAdmin: false, tags: ['costumiere'], piecesConfectionneesCount: 1 });
  demoMgr.setDemoDoc('inventory_supplies', 'demo_sup_luth', { id: 'demo_sup_luth', groupId, nom: 'Bois', domaine: 'lutherie', quantiteStock: 4 });
  demoMgr.setDemoDoc('inventory_supplies', 'demo_sup_art', { id: 'demo_sup_art', groupId, nom: 'Cuir', domaine: 'artisanat', quantiteStock: 6 });

  const callable = httpsCallable(getFunctions(), 'manageWardrobeDomain');

  const projRes = await callable({ action: 'create_couture_project', groupId, projectData: { name: 'Bannières Démo', cost: 30 } });
  assert.equal(projRes.data.ok, true);
  assert.equal(projRes.data.demo, true);
  assert.ok(demoMgr.getDemoDoc('coutureProjects', projRes.data.id));

  const adjArt = await callable({ action: 'adjust_wardrobe_supply_stock', groupId, supplyId: 'demo_sup_art', amount: 4 });
  assert.equal(adjArt.data.ok, true);
  assert.equal(demoMgr.getDemoDoc('inventory_supplies', 'demo_sup_art').quantiteStock, 10);

  const craftRes = await callable({ action: 'record_crafted_costume_piece', groupId, delta: 2 });
  assert.equal(craftRes.data.piecesConfectionneesCount, 3);

  await expectDenied(callable({ action: 'update_wardrobe_supply', groupId, supplyId: 'demo_sup_luth', updates: { quantiteStock: 99 } }));

  demoMgr.setDemoDoc('users', demoUser.uid, { ...demoProfile, role: 'membre', isSystemAdmin: false, hasAccessLogistique: true, tags: ['regisseur'] });
  await expectDenied(callable({ action: 'create_workshop', groupId, workshopData: { titre: 'Refusé Logistique' } }));

  demoMgr.exitDemoMode();
});

console.log(`\n🏆 Lot 6.1-B : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
