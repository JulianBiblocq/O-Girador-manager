/**
 * Batterie de tests automatisés — Lot 6.1-A :
 * 1. SSOT `collective_kits` dans `../o-girador-orquestrador/firestore.rules`, absence de `*.rules*`
 *    dans `o-girador-organizador`, et `repomix-*` dans `.gitignore`.
 * 2. Cloisonnement RBAC strict `logistique` vs `lutherie` + BFS `inheritsFrom` + `canValidateWorkshopSteps`
 *    + cloisonnement `domaine` (`lutherie` vs `costumerie`/`artisanat`) côté serveur et client.
 * 3. Réparation des 3 actions Adhérent (`declare_member_movement`, `report_member_damage`,
 *    `submit_member_workshop_step`), audit statique `UserMateriel.jsx` et blocage du sas `isNew` / cross-tenant.
 * 4. Simulation locale en Mode Démo via `functionsDemoAdapter.js`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const { handleManageLogisticsLutherie } = require(
  path.join(ROOT, 'functions/helpers/logisticsLutherieCallableHelper.js')
);
const {
  canEditInventoryManagerTab,
  canAccessLot6Logistics,
  canAccessLot6Lutherie,
  canValidateLot6WorkshopStep,
  isBlockedByOnboardingSas
} = await import('../src/utils/lot6PoleAccessUtils.js');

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
  globalThis.CustomEvent = class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
}

const demoMgr = await import('../src/demo/demoManager.js');
const { httpsCallable, getFunctions } = await import('../src/demo/functionsDemoAdapter.js');

/** Applique les sentinelles Admin SDK (`FieldValue.increment`, `arrayUnion`, `arrayRemove`, `serverTimestamp`). */
function applyFieldValue(currentVal, incomingVal) {
  if (!incomingVal || typeof incomingVal !== 'object') return incomingVal;
  const ctor = incomingVal.constructor?.name || '';
  if (ctor === 'NumericIncrementTransform' || typeof incomingVal.operand === 'number') {
    return Number(currentVal || 0) + Number(incomingVal.operand);
  }
  if (ctor === 'ServerTimestampTransform') return new Date().toISOString();
  if (ctor === 'ArrayUnionTransform' && Array.isArray(incomingVal.elements)) {
    const base = Array.isArray(currentVal) ? [...currentVal] : [];
    incomingVal.elements.forEach((el) => { if (!base.includes(el)) base.push(el); });
    return base;
  }
  if (ctor === 'ArrayRemoveTransform' && Array.isArray(incomingVal.elements)) {
    const base = Array.isArray(currentVal) ? currentVal : [];
    return base.filter((el) => !incomingVal.elements.includes(el));
  }
  return incomingVal;
}

/** Fabrique une base Firestore Admin mémoire complète (CRUD, `where`, `batch`, `runTransaction`). */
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

  const makeQuery = (colName, filters = []) => ({
    where: (field, op, val) => makeQuery(colName, [...filters, { field, op, val }]),
    get: async () => {
      const m = ensureCol(colName);
      const docs = [];
      for (const [id, data] of m.entries()) {
        const ok = filters.every((f) => f.op === '==' && data[f.field] === f.val);
        if (ok) docs.push({ id, ref: makeDocRef(colName, id), data: () => structuredClone(data) });
      }
      return { empty: docs.length === 0, docs, forEach: (cb) => docs.forEach(cb) };
    }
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
      },
      where: (field, op, val) => makeQuery(colName, [{ field, op, val }])
    }),
    batch: () => {
      const ops = [];
      return {
        set: (ref, data, opts) => ops.push(() => ref.set(data, opts)),
        update: (ref, data) => ops.push(() => ref.update(data)),
        delete: (ref) => ops.push(() => ref.delete()),
        commit: async () => { for (const fn of ops) await fn(); }
      };
    },
    runTransaction: async (cb) => {
      const pending = [];
      const tx = {
        get: (ref) => ref.get(),
        set: (ref, data, opts) => pending.push(() => ref.set(data, opts)),
        update: (ref, data) => pending.push(() => ref.update(data)),
        delete: (ref) => pending.push(() => ref.delete())
      };
      await cb(tx);
      for (const fn of pending) await fn();
    }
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

console.log('🧪 Lot 6.1-A — Tests SSOT, Cloisonnement Logistique/Lutherie, Actions Adhérent & Démo\n');

// ---------------------------------------------------------------------------
// 1. SSOT collective_kits & Hygiène .gitignore
// ---------------------------------------------------------------------------
await test('1.1 SSOT collective_kits présent dans Orquestrador et absent des satellites', async () => {
  const rulesPath = path.resolve(ROOT, '../o-girador-orquestrador/firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /match\s+\/collective_kits\/\{kitId\}\s*\{[\s\S]*?allow read:\s*if canReadGroupData\(\);[\s\S]*?allow write:\s*if false;[\s\S]*?\}/);

  const ignoreDirs = new Set(['node_modules', '.git', 'dist', 'build', '.firebase']);
  const foundRules = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ignoreDirs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/(?:firestore|storage).*\.rules/i.test(entry.name)) foundRules.push(full);
    }
  };
  walk(ROOT);
  assert.deepEqual(foundRules, [], `Fichiers *.rules* interdits dans Organizador : ${foundRules.join(', ')}`);

  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  assert.ok(gitignore.includes('repomix-*'), '.gitignore doit contenir repomix-*');
});

// Jeu de données multi-tenant commun pour tests serveur
function buildSeedDb() {
  return createMockAdminDb({
    associations: {
      baque_sol: {
        name: 'Baque Sol',
        contributionPoints: 100,
        tagsDisponibles: [
          { id: 'regisseur', nomM: 'Régisseur', nomF: 'Régisseuse' },
          { id: 'adjoint_regie', nomM: 'Adjoint Régie', inheritsFrom: ['regisseur'] },
          { id: 'luthier', nomM: 'Luthier', nomF: 'Luthière' },
          { id: 'apprenti_luthier', nomM: 'Apprenti Luthier', inheritsFrom: ['luthier'] },
          { id: 'maitre_atelier', nomM: "Maître d'atelier" }
        ],
        permissionsMatrice: {
          logistique: ['regisseur'],
          lutherie: ['luthier'],
          canValidateWorkshopSteps: ['maitre_atelier']
        }
      }
    },
    users: {
      u_regisseur: { uid: 'u_regisseur', groupId: 'Baque_Sol', role: 'membre', tags: ['adjoint_regie'], prenom: 'Rico', nom: 'Log' },
      u_luthier: { uid: 'u_luthier', groupId: 'baque_sol', role: 'membre', tags: ['apprenti_luthier'], prenom: 'Lina', nom: 'Bois' },
      u_validator: { uid: 'u_validator', groupId: 'baque_sol', role: 'membre', tags: ['maitre_atelier'], prenom: 'Mika', nom: 'Atelier' },
      u_member: { uid: 'u_member', groupId: 'baque_sol', role: 'membre', tags: ['Alfaia'], prenom: 'Sami', nom: 'Eleve' },
      u_sas: { uid: 'u_sas', groupId: 'baque_sol', role: 'membre', tags: ['regisseur'], isNew: true, onboardingCompleted: false },
      u_other: { uid: 'u_other', groupId: 'autre_asso', role: 'mestre', tags: ['Mestre'] }
    },
    inventory: {
      inst_1: { groupId: 'baque_sol', nom: 'Alfaia 18 #1', status: 'Emprunté', borrowedBy: 'u_validator', etat: 'Bon', nomenclature: ['part_1'] }
    },
    inventory_parts: {
      part_1: { groupId: 'baque_sol', nom: 'Fût 18 #1', status: 'En stock', statutEtape: 'en_cours', currentStepIndex: 0 },
      part_2: { groupId: 'baque_sol', nom: 'Fût 18 #2', status: 'En stock', statutEtape: 'en_cours', currentStepIndex: 0 }
    },
    inventory_projects: {
      proj_1: { groupId: 'baque_sol', nom: 'Chantier Alfaia', modelId: 'mod_1', piecesAssignees: [{ modelPartId: 'p1', inventoryPartId: 'part_1' }], slotsWorkflow: {} }
    },
    instrument_models: {
      mod_1: { groupId: 'baque_sol', nom: 'Alfaia 18', isPublic: false, rewardClaimed: false, parts: [] }
    },
    inventory_supplies: {
      sup_luth: { groupId: 'baque_sol', nom: 'Corde 6mm', domaine: 'lutherie', quantiteStock: 10 },
      sup_legacy: { groupId: 'baque_sol', nom: 'Colle bois ancienne', quantiteStock: 4 },
      sup_cost: { groupId: 'baque_sol', nom: 'Tissu satin', domaine: 'costumerie', quantiteStock: 8 }
    },
    workshop_tools: {
      tool_luth: { groupId: 'baque_sol', nom: 'Rabot', domaine: 'lutherie' },
      tool_cost: { groupId: 'baque_sol', nom: 'Surjeteuse', domaine: 'costumerie' }
    },
    collective_kits: {
      kit_1: { groupId: 'baque_sol', nom: 'Malle Secours', type: 'secours', items: [] }
    },
    campaigns: {
      camp_1: { groupId: 'baque_sol', titre: 'Printemps', status: 'open', articles: [] }
    },
    campaignRequests: {
      req_1: { groupId: 'baque_sol', campaignId: 'camp_1', article: 'Mailloches', userName: 'Sami', montantFacture: 24.5, statutPaiement: 'en_attente' }
    }
  });
}

// ---------------------------------------------------------------------------
// 2. Cloisonnement strict Régisseur (Logistique via inheritsFrom)
// ---------------------------------------------------------------------------
await test('2.1 Régisseur (logistique + inheritsFrom) gère inventory, collective_kits, campaigns & mark_order_paid, bloqué sur Lutherie', async () => {
  const db = buildSeedDb();
  const call = (data) => handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_regisseur' }, data } });

  const invRes = await call({ action: 'save_instrument', groupId: 'baque_sol', instrumentData: { nom: 'Caixa 14', type: 'Caixa' } });
  assert.equal(invRes.ok, true);
  assert.ok(db.getRaw('inventory', invRes.id));

  const kitRes = await call({ action: 'add_collective_kit', groupId: 'baque_sol', kitData: { nom: 'Malle Maquillage', type: 'maquillage', items: [] } });
  assert.equal(kitRes.ok, true);
  assert.equal(db.getRaw('collective_kits', kitRes.id).groupId, 'baque_sol');

  const campRes = await call({ action: 'create_campaign', groupId: 'baque_sol', campaignData: { titre: 'Automne' } });
  assert.equal(campRes.ok, true);

  const pay1 = await call({ action: 'mark_order_paid', groupId: 'baque_sol', requestId: 'req_1', amountEur: 24.5 });
  assert.equal(pay1.alreadyPaid, false);
  assert.equal(db.getRaw('campaignRequests', 'req_1').statutPaiement, 'paye');
  assert.equal(db.getRaw('transactions', 'order_req_req_1').montant, 24.5);

  const pay2 = await call({ action: 'mark_order_paid', groupId: 'baque_sol', requestId: 'req_1', amountEur: 24.5 });
  assert.equal(pay2.alreadyPaid, true);

  // Rejets stricts hors périmètre Logistique
  await expectDenied(call({ action: 'create_instrument_model', groupId: 'baque_sol', modelData: { nom: 'Interdit' } }));
  await expectDenied(call({ action: 'create_project', groupId: 'baque_sol', projectData: { nom: 'Interdit' } }));
  await expectDenied(call({ action: 'validate_workshop_step', groupId: 'baque_sol', partId: 'part_1', partUpdates: { currentStepIndex: 1 } }));

  // Miroir UI InventoryManager
  const assoc = db.getRaw('associations', 'baque_sol');
  const regisseur = db.getRaw('users', 'u_regisseur');
  assert.equal(canEditInventoryManagerTab({ activeTab: 'instruments', profileData: regisseur, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, groupId: 'baque_sol' }), true);
  assert.equal(canEditInventoryManagerTab({ activeTab: 'kits', profileData: regisseur, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, groupId: 'baque_sol' }), true);
  assert.equal(canEditInventoryManagerTab({ activeTab: 'projects', profileData: regisseur, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, groupId: 'baque_sol' }), false);
  assert.equal(canEditInventoryManagerTab({ activeTab: 'supplies', profileData: regisseur, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, groupId: 'baque_sol' }), false);
});

// ---------------------------------------------------------------------------
// 3. Cloisonnement strict Luthier (Lutherie via inheritsFrom + domaine)
// ---------------------------------------------------------------------------
await test('2.2 Luthier (lutherie + inheritsFrom) gère modèles, projets/baptême, pièces, supplies lutherie, bloqué sur Logistique & Costumerie', async () => {
  const db = buildSeedDb();
  const call = (data) => handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_luthier' }, data } });

  const pubRes = await call({ action: 'toggle_model_public', groupId: 'baque_sol', modelId: 'mod_1' });
  assert.equal(pubRes.rewardAwarded, true);
  assert.equal(db.getRaw('associations', 'baque_sol').contributionPoints, 125);

  const bapRes = await call({
    action: 'baptize_project_instrument',
    groupId: 'baque_sol',
    projectId: 'proj_1',
    instrumentData: { nom: 'Alfaia Baptisée', type: 'Alfaia' },
    assignedPartsIds: ['part_1']
  });
  assert.equal(bapRes.ok, true);
  assert.equal(db.getRaw('inventory', bapRes.instrumentId).nom, 'Alfaia Baptisée');
  assert.equal(db.getRaw('inventory_parts', 'part_1').status, 'Assemble');
  assert.equal(db.getRaw('inventory_projects', 'proj_1').status, 'termine');

  const supAdd = await call({ action: 'create_supply', groupId: 'baque_sol', supplyData: { nom: 'Vernis mat', quantiteStock: 3 } });
  assert.equal(db.getRaw('inventory_supplies', supAdd.id).domaine, 'lutherie');

  // Ancien document sans champ `domaine` traité comme `lutherie`
  const legacyAdj = await call({ action: 'adjust_supply_stock', groupId: 'baque_sol', supplyId: 'sup_legacy', amount: 2 });
  assert.equal(legacyAdj.ok, true);
  assert.equal(db.getRaw('inventory_supplies', 'sup_legacy').quantiteStock, 6);

  // Rejets stricts : Logistique & Costumerie
  await expectDenied(call({ action: 'create_campaign', groupId: 'baque_sol', campaignData: { titre: 'Interdit' } }));
  await expectDenied(call({ action: 'add_collective_kit', groupId: 'baque_sol', kitData: { nom: 'Interdit' } }));
  await expectDenied(call({ action: 'update_supply', groupId: 'baque_sol', supplyId: 'sup_cost', updates: { quantiteStock: 99 } }));
  await expectDenied(call({ action: 'delete_tool', groupId: 'baque_sol', toolId: 'tool_cost' }));
  await expectDenied(call({ action: 'create_supply', groupId: 'baque_sol', supplyData: { nom: 'Fil', domaine: 'costumerie' } }));

  // Miroir UI InventoryManager
  const assoc = db.getRaw('associations', 'baque_sol');
  const luthier = db.getRaw('users', 'u_luthier');
  assert.equal(canEditInventoryManagerTab({ activeTab: 'projects', profileData: luthier, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, groupId: 'baque_sol' }), true);
  assert.equal(canEditInventoryManagerTab({ activeTab: 'instruments', profileData: luthier, permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, groupId: 'baque_sol' }), false);
});

// ---------------------------------------------------------------------------
// 4. Validation d'atelier (`canValidateWorkshopSteps`)
// ---------------------------------------------------------------------------
await test('2.3 validate_workshop_step rejette membre & luthier exclu, autorise le porteur de canValidateWorkshopSteps', async () => {
  const db = buildSeedDb();
  const payload = {
    action: 'validate_workshop_step',
    groupId: 'baque_sol',
    partId: 'part_2',
    partUpdates: { currentStepIndex: 1, statutEtape: 'en_cours' }
  };
  await expectDenied(handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_member' }, data: payload } }));
  await expectDenied(handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_luthier' }, data: payload } }));

  const okRes = await handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_validator' }, data: payload } });
  assert.equal(okRes.ok, true);
  assert.equal(db.getRaw('inventory_parts', 'part_2').currentStepIndex, 1);

  const assoc = db.getRaw('associations', 'baque_sol');
  assert.equal(canValidateLot6WorkshopStep({ profileData: db.getRaw('users', 'u_luthier'), permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, targetGroupId: 'baque_sol' }), false);
  assert.equal(canValidateLot6WorkshopStep({ profileData: db.getRaw('users', 'u_validator'), permissionsMatrice: assoc.permissionsMatrice, tagsDisponibles: assoc.tagsDisponibles, targetGroupId: 'baque_sol' }), true);
});

// ---------------------------------------------------------------------------
// 5. Actions Adhérent réparées, Audit UserMateriel.jsx & Sas isNew / Cross-Tenant
// ---------------------------------------------------------------------------
await test('3.1 Membre actif déclare mouvement/casse (instrument non emprunté + inventory_parts) et soumet étape en_attente_controle', async () => {
  const db = buildSeedDb();
  const callMember = (data) => handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_member' }, data } });

  const movRes = await callMember({ action: 'declare_member_movement', groupId: 'baque_sol', instrumentId: 'inst_1', movementType: 'return_to_local', note: 'Déposé au local' });
  assert.equal(movRes.ok, true);
  assert.equal(db.getRaw('inventory', 'inst_1').pendingMovement.fromUserId, 'u_member');

  const dmgInst = await callMember({ action: 'report_member_damage', groupId: 'baque_sol', targetType: 'instrument', instrumentId: 'inst_1', description: 'Peau fendue' });
  assert.equal(dmgInst.ok, true);
  assert.equal(db.getRaw('inventory', 'inst_1').etat, 'À réparer');

  const dmgPart = await callMember({ action: 'report_member_damage', groupId: 'baque_sol', targetType: 'part', partId: 'part_1', instrumentId: 'inst_1', description: 'Fût fêlé' });
  assert.equal(dmgPart.ok, true);
  assert.equal(db.getRaw('inventory_parts', 'part_1').status, 'À réparer');

  const subRes = await callMember({ action: 'submit_member_workshop_step', groupId: 'baque_sol', partId: 'part_2', projectId: 'proj_1', slotId: 'p1', note: 'Ponçage fini' });
  assert.equal(subRes.ok, true);
  assert.equal(db.getRaw('inventory_parts', 'part_2').statutEtape, 'en_attente_controle');
  assert.equal(db.getRaw('inventory_parts', 'part_2').currentStepIndex, 0);

  const userMaterielSrc = fs.readFileSync(path.join(ROOT, 'src/components/profile/UserMateriel.jsx'), 'utf8');
  assert.equal(userMaterielSrc.includes('inventoryParts'), false, 'UserMateriel.jsx ne doit plus contenir inventoryParts');
  assert.equal(userMaterielSrc.includes("'o-girador'"), false, 'UserMateriel.jsx ne doit plus contenir de fallback o-girador');
  assert.equal(userMaterielSrc.includes('"o-girador"'), false, 'UserMateriel.jsx ne doit plus contenir de fallback o-girador');
});

await test('3.2 Sas isNew (onboardingCompleted: false) et autre groupId systématiquement rejetés (serveur & client)', async () => {
  const db = buildSeedDb();
  await expectDenied(handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_sas' }, data: { action: 'declare_member_movement', groupId: 'baque_sol', instrumentId: 'inst_1' } } }));
  await expectDenied(handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_sas' }, data: { action: 'add_collective_kit', groupId: 'baque_sol', kitData: { nom: 'Bloqué' } } } }));
  await expectDenied(handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_other' }, data: { action: 'declare_member_movement', groupId: 'baque_sol', instrumentId: 'inst_1' } } }));
  await expectDenied(handleManageLogisticsLutherie({ db, request: { auth: { uid: 'u_other' }, data: { action: 'save_instrument', groupId: 'baque_sol', instrumentData: { nom: 'Intrusion' } } } }));

  assert.equal(isBlockedByOnboardingSas({ isNew: true, onboardingCompleted: false, role: 'membre' }), true);
  assert.equal(isBlockedByOnboardingSas({ pending: true, role: 'membre' }), true);
  assert.equal(isBlockedByOnboardingSas({ isNew: false, onboardingCompleted: true, role: 'membre' }), false);
  assert.equal(canAccessLot6Logistics({ profileData: { isNew: true, onboardingCompleted: false, role: 'mestre', groupId: 'baque_sol' }, targetGroupId: 'baque_sol' }), false);
  assert.equal(canAccessLot6Lutherie({ profileData: { role: 'membre', groupId: 'baque_sol', tags: ['Logistique'] }, targetGroupId: 'baque_sol' }), false);
});

// ---------------------------------------------------------------------------
// 6. Mode Démo via functionsDemoAdapter
// ---------------------------------------------------------------------------
await test('4.1 Mode Démo exécute manageLogisticsLutherie localement avec application RBAC stricte', async () => {
  demoMgr.initDemoSession();
  const demoUser = demoMgr.getDemoAuthUser();
  const demoProfile = demoMgr.getDemoProfileData();
  const groupId = demoProfile.groupId;

  // Préparer un état Démo ciblé
  demoMgr.setDemoDoc('associations', groupId, {
    ...(demoMgr.getDemoDoc('associations', groupId) || {}),
    permissionsMatrice: { logistique: ['regisseur'], lutherie: ['luthier'], canValidateWorkshopSteps: ['maitre_atelier'] },
    tagsDisponibles: [{ id: 'regisseur', nomM: 'Régisseur' }, { id: 'luthier', nomM: 'Luthier' }]
  });
  demoMgr.setDemoDoc('users', demoUser.uid, { ...demoProfile, role: 'membre', isSystemAdmin: false, tags: ['regisseur'] });
  demoMgr.setDemoDoc('inventory_supplies', 'demo_sup_cost', { id: 'demo_sup_cost', groupId, nom: 'Tissu', domaine: 'costumerie', quantiteStock: 5 });
  demoMgr.setDemoDoc('campaignRequests', 'demo_req_1', { id: 'demo_req_1', groupId, article: 'Caisse', userName: 'Test', montantFacture: 15 });

  const callable = httpsCallable(getFunctions(), 'manageLogisticsLutherie');
  const kitRes = await callable({ action: 'add_collective_kit', groupId, kitData: { nom: 'Malle Démo', type: 'secours', items: [] } });
  assert.equal(kitRes.data.ok, true);
  assert.equal(kitRes.data.demo, true);
  assert.ok(demoMgr.getDemoDoc('collective_kits', kitRes.data.id));

  const payRes = await callable({ action: 'mark_order_paid', groupId, requestId: 'demo_req_1', amountEur: 15 });
  assert.equal(payRes.data.alreadyPaid, false);
  assert.equal(demoMgr.getDemoDoc('transactions', 'order_req_demo_req_1').montant, 15);

  await expectDenied(callable({ action: 'create_instrument_model', groupId, modelData: { nom: 'Refusé Régisseur' } }));

  // Bascule sur profil Luthier : bloqué sur fourniture costumerie
  demoMgr.setDemoDoc('users', demoUser.uid, { ...demoProfile, role: 'membre', isSystemAdmin: false, tags: ['luthier'] });
  await expectDenied(callable({ action: 'update_supply', groupId, supplyId: 'demo_sup_cost', updates: { quantiteStock: 9 } }));

  demoMgr.exitDemoMode();
});

console.log(`\n🏆 Lot 6.1-A : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
