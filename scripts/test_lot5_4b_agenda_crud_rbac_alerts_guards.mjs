/**
 * Suite de tests de validation — Lot 5.4-B :
 * 1. RBAC Piste B (`manageAgendaEvent`, `agendaEventPolicyHelper`, `eventManagementAccessUtils`, `permissionUtils`) + Mode Démo ;
 * 2. Isolation stricte `CA ➔ reunion`, anti-escalade sur mutation de `type` & exception Rédacteur CR ;
 * 3. Hygiène : 0 occurrence de `alert(` dans tout le Pôle Agenda ;
 * 4. Multi-tenant Commissions (`prepareCommissionData` exige & injecte `groupId`) ;
 * 5. Parité stricte 1:1 des clés i18n entre `src/locales/fr.js` et `src/locales/pt.js`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

const { handleManageAgendaEvent } = require(path.join(ROOT, 'functions/helpers/agendaEventActionHelper.js'));
const { canCallerManageAgendaEvent } = require(path.join(ROOT, 'functions/helpers/agendaEventPolicyHelper.js'));

const { canManageEvents, getAgendaCreationAccess } = await import('../src/utils/permissionUtils.js');
const { evaluateCanManageAgendaEvent } = await import('../src/utils/eventManagementAccessUtils.js');
const { isEventVolunteerCoordinator } = await import('../src/utils/volunteerCoordinatorUtils.js');
const { prepareCommissionData } = await import('../src/components/event-details/commissions/commissionUtils.js');
const { simulateDemoCallable } = await import('../src/demo/functionsDemoAdapter.js');
const { initDemoSession, setDemoDoc, getDemoDoc, updateDemoDoc } = await import('../src/demo/demoManager.js');
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');

let passed = 0;
async function check(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log('🧪 Lot 5.4-B — Callable CRUD manageAgendaEvent, RBAC Piste B, Isolation CA ➔ reunion, 0 alert(), Commissions & i18n\n');

// ---------------------------------------------------------------------------
// Mock Firestore Admin complet (doc, set, update, delete, where, batch)
// ---------------------------------------------------------------------------
function createMockAdminDb({ users = {}, events = {}, associations = {} }) {
  let seq = 1;
  const store = {
    users: Object.fromEntries(Object.entries(users).map(([k, v]) => [k, { ...v }])),
    events: Object.fromEntries(Object.entries(events).map(([k, v]) => [k, { ...v }])),
    associations: Object.fromEntries(Object.entries(associations).map(([k, v]) => [k, { ...v }]))
  };

  const makeDocRef = (col, id) => ({
    col,
    id,
    get: async () => {
      const val = store[col]?.[id];
      return val
        ? { exists: true, id, ref: makeDocRef(col, id), data: () => ({ ...val }) }
        : { exists: false, id, ref: makeDocRef(col, id) };
    },
    set: async (data) => {
      if (!store[col]) store[col] = {};
      store[col][id] = { ...data };
    },
    update: async (patch) => {
      if (store[col]?.[id]) store[col][id] = { ...store[col][id], ...patch };
    },
    delete: async () => {
      if (store[col]) delete store[col][id];
    }
  });

  const db = {
    collection: (col) => ({
      doc: (id) => makeDocRef(col, id || `auto_${col}_${seq++}`),
      where: (field, op, value) => ({
        get: async () => {
          const docs = Object.entries(store[col] || {})
            .filter(([, data]) => op === '==' && data?.[field] === value)
            .map(([id, data]) => ({ id, ref: makeDocRef(col, id), data: () => ({ ...data }) }));
          return { empty: docs.length === 0, forEach: (cb) => docs.forEach(cb) };
        }
      })
    }),
    batch: () => {
      const ops = [];
      return {
        set: (ref, data) => ops.push({ type: 'set', ref, data }),
        update: (ref, patch) => ops.push({ type: 'update', ref, patch }),
        delete: (ref) => ops.push({ type: 'delete', ref }),
        commit: async () => {
          for (const op of ops) {
            if (!store[op.ref.col]) store[op.ref.col] = {};
            if (op.type === 'set') store[op.ref.col][op.ref.id] = { ...op.data };
            else if (op.type === 'update' && store[op.ref.col][op.ref.id]) {
              store[op.ref.col][op.ref.id] = { ...store[op.ref.col][op.ref.id], ...op.patch };
            } else if (op.type === 'delete') delete store[op.ref.col][op.ref.id];
          }
        }
      };
    }
  };

  return { db, store };
}

const tagsDisponibles = [
  { id: 'programmateur', nomM: 'Programmateur', nomF: 'Programmatrice' },
  { id: 'assistant-prog', nomM: 'Assistant Prog', nomF: 'Assistante Prog', inheritsFrom: ['programmateur'] },
  { id: 'ca', nomM: 'CA', nomF: 'CA' }
];

const assocData = {
  tagsDisponibles,
  permissionsMatrice: {
    'studio-events': ['programmateur']
  }
};

// ---------------------------------------------------------------------------
// 1. RBAC Piste B : Badge personnalisé (direct + inheritsFrom)
// ---------------------------------------------------------------------------
await check('1.1 Badge personnalisé (Programmateur direct & hérité inheritsFrom) : create, update, sync_poll_edit et delete sur prestation / repetition / reunion', async () => {
  const directProg = { groupId: 'grp_a', role: 'membre', tags: ['programmateur'] };
  const inheritedProg = { groupId: 'grp_a', role: 'membre', tags: ['assistant-prog'] };

  for (const profile of [directProg, inheritedProg]) {
    assert.equal(canManageEvents(profile, assocData.permissionsMatrice, [], { tagsDisponibles, eventGroupId: 'grp_a' }), true);
    assert.deepEqual(getAgendaCreationAccess(profile, assocData.permissionsMatrice, [], { tagsDisponibles, eventGroupId: 'grp_a' }), {
      canCreateEvent: true,
      isReunionOnly: false
    });
  }

  const { db, store } = createMockAdminDb({
    users: { u_prog: directProg, u_inh: inheritedProg },
    events: {
      poll_1: { groupId: 'grp_a', pollGroupId: 'pg_prog', type: 'prestation', status: 'sondage', titre: 'Concert', date: '2026-08-01T20:00', votes: { m1: 'dispo' } },
      poll_2: { groupId: 'grp_a', pollGroupId: 'pg_prog', type: 'prestation', status: 'sondage', titre: 'Concert', date: '2026-08-02T20:00', votes: {} }
    },
    associations: { grp_a: assocData }
  });

  // Création multi-types par badge hérité
  for (const evType of ['prestation', 'repetition', 'reunion']) {
    const created = await handleManageAgendaEvent({
      db,
      request: { auth: { uid: 'u_inh' }, data: { action: 'create_event', groupId: 'grp_a', eventData: { titre: `Test ${evType}`, type: evType, date: '2026-09-01T19:00' } } }
    });
    assert.equal(created.ok, true);
    assert.equal(store.events[created.id].groupId, 'grp_a');
    assert.equal(store.events[created.id].type, evType);

    // Modification + protection anti-mutation groupId
    const upd = await handleManageAgendaEvent({
      db,
      request: { auth: { uid: 'u_prog' }, data: { action: 'update_event', eventId: created.id, updates: { titre: `MAJ ${evType}`, groupId: 'grp_pirate' } } }
    });
    assert.equal(upd.ok, true);
    assert.equal(store.events[created.id].titre, `MAJ ${evType}`);
    assert.equal(store.events[created.id].groupId, 'grp_a', 'groupId ne doit jamais être muté');

    // Suppression
    const del = await handleManageAgendaEvent({
      db,
      request: { auth: { uid: 'u_inh' }, data: { action: 'delete_event', eventId: created.id } }
    });
    assert.equal(del.ok, true);
    assert.equal(store.events[created.id], undefined);
  }

  // sync_poll_edit par badge hérité : conserve votes de poll_1, supprime poll_2, ajoute 1 nouveau créneau
  const syncRes = await handleManageAgendaEvent({
    db,
    request: {
      auth: { uid: 'u_inh' },
      data: {
        action: 'sync_poll_edit',
        groupId: 'grp_a',
        pollGroupId: 'pg_prog',
        currentEventId: 'poll_1',
        sharedUpdates: { titre: 'Concert Été', type: 'prestation' },
        validEntries: [
          { docId: 'poll_1', date: '2026-08-01T20:30', dateFin: '2026-08-01T23:00' },
          { docId: null, date: '2026-08-05T20:00', dateFin: '2026-08-05T22:30' }
        ]
      }
    }
  });
  assert.equal(syncRes.ok, true);
  assert.deepEqual(syncRes.deletedIds, ['poll_2']);
  assert.equal(store.events.poll_1.votes.m1, 'dispo', 'Les votes existants doivent être préservés');
  assert.equal(store.events.poll_2, undefined);
  assert.equal(syncRes.finalSlotIds.length, 2);
});

// ---------------------------------------------------------------------------
// 2. Isolation stricte CA ➔ reunion & Anti-escalade de type
// ---------------------------------------------------------------------------
await check('1.2 Profil CA pur : autorisé sur reunion, rejeté sur prestation/repetition/atelier, anti-escalade reunion <-> prestation et 0 droit coordinateur bénévoles concert', async () => {
  const caRoleProfile = { groupId: 'grp_a', role: 'ca', tags: ['ca'] };
  const caBadgeProfile = { groupId: 'grp_a', role: 'membre', tags: ["Conseil d'administration"] };

  for (const caProfile of [caRoleProfile, caBadgeProfile]) {
    assert.equal(canManageEvents(caProfile, assocData.permissionsMatrice, [], { tagsDisponibles }), false, 'Sans eventType, CA pur doit recevoir false');
    assert.equal(canManageEvents(caProfile, assocData.permissionsMatrice, [], { tagsDisponibles, eventType: 'reunion' }), true);
    assert.equal(evaluateCanManageAgendaEvent(caProfile, assocData.permissionsMatrice, [], { tagsDisponibles, eventType: 'prestation' }), false);
    assert.equal(evaluateCanManageAgendaEvent(caProfile, assocData.permissionsMatrice, [], { tagsDisponibles, eventType: 'repetition' }), false);
    assert.equal(evaluateCanManageAgendaEvent(caProfile, assocData.permissionsMatrice, [], { tagsDisponibles, eventType: 'atelier' }), false);
    assert.deepEqual(getAgendaCreationAccess(caProfile, assocData.permissionsMatrice, [], { tagsDisponibles }), {
      canCreateEvent: true,
      isReunionOnly: true
    });
    assert.equal(
      isEventVolunteerCoordinator({
        profileData: caProfile,
        event: { type: 'prestation' },
        canManageEvents: canManageEvents,
        permissionsMatrice: assocData.permissionsMatrice,
        tagsDisponibles
      }),
      false,
      'CA pur ne doit jamais être coordinateur bénévoles sur un concert'
    );
  }

  const { db, store } = createMockAdminDb({
    users: { u_ca: caRoleProfile, u_ca_tag: caBadgeProfile },
    events: {
      ev_reun: { groupId: 'grp_a', type: 'reunion', titre: 'CA Mensuel' },
      ev_prest: { groupId: 'grp_a', type: 'prestation', titre: 'Festival' }
    },
    associations: { grp_a: assocData }
  });

  // CA crée, modifie et supprime une réunion
  const createdReun = await handleManageAgendaEvent({
    db,
    request: { auth: { uid: 'u_ca' }, data: { action: 'create_event', groupId: 'grp_a', eventData: { titre: 'AG', type: 'reunion' } } }
  });
  assert.equal(createdReun.ok, true);

  const updatedReun = await handleManageAgendaEvent({
    db,
    request: { auth: { uid: 'u_ca_tag' }, data: { action: 'update_event', eventId: createdReun.id, updates: { titre: 'AG Extraordinaire', type: 'reunion' } } }
  });
  assert.equal(updatedReun.ok, true);

  const deletedReun = await handleManageAgendaEvent({
    db,
    request: { auth: { uid: 'u_ca' }, data: { action: 'delete_event', eventId: createdReun.id } }
  });
  assert.equal(deletedReun.ok, true);

  // CA rejeté en création sur prestation, repetition, atelier
  for (const forbiddenType of ['prestation', 'repetition', 'atelier']) {
    await assert.rejects(
      handleManageAgendaEvent({
        db,
        request: { auth: { uid: 'u_ca' }, data: { action: 'create_event', groupId: 'grp_a', eventData: { titre: 'Interdit', type: forbiddenType } } }
      }),
      (err) => err?.code === 'permission-denied'
    );
  }

  // Anti-escalade : mutation reunion -> prestation interdite
  await assert.rejects(
    handleManageAgendaEvent({
      db,
      request: { auth: { uid: 'u_ca' }, data: { action: 'update_event', eventId: 'ev_reun', updates: { type: 'prestation' } } }
    }),
    (err) => err?.code === 'permission-denied'
  );

  // Anti-escalade : mutation prestation -> reunion interdite
  await assert.rejects(
    handleManageAgendaEvent({
      db,
      request: { auth: { uid: 'u_ca' }, data: { action: 'update_event', eventId: 'ev_prest', updates: { type: 'reunion' } } }
    }),
    (err) => err?.code === 'permission-denied'
  );

  // CA rejeté en suppression sur prestation
  await assert.rejects(
    handleManageAgendaEvent({
      db,
      request: { auth: { uid: 'u_ca' }, data: { action: 'delete_event', eventId: 'ev_prest' } }
    }),
    (err) => err?.code === 'permission-denied'
  );
  assert.equal(store.events.ev_prest.type, 'prestation');
});

// ---------------------------------------------------------------------------
// 3. Exception Rédacteur CR & Rejets stricts (membre simple, isNew, autre groupId)
// ---------------------------------------------------------------------------
await check('1.3 Exception Rédacteur désigné (CR autorisé, isPublic/status/date refusés) + rejet membre simple, isNew et groupId étranger', async () => {
  const { db, store } = createMockAdminDb({
    users: {
      u_red: { groupId: 'grp_a', role: 'membre', tags: [] },
      u_member: { groupId: 'grp_a', role: 'membre', tags: [] },
      u_new: { groupId: 'grp_a', role: 'bureau', isNew: true, tags: [] },
      u_other: { groupId: 'grp_b', role: 'mestre', tags: [] }
    },
    events: {
      ev_r: { groupId: 'grp_a', type: 'reunion', titre: 'Réunion CA', redacteurId: 'u_red', isPublic: false, status: 'confirme', date: '2026-10-01T19:00' }
    },
    associations: { grp_a: assocData }
  });

  // Rédacteur peut enregistrer le compte-rendu
  const okCr = await handleManageAgendaEvent({
    db,
    request: {
      auth: { uid: 'u_red' },
      data: {
        action: 'update_event',
        eventId: 'ev_r',
        updates: { pointsOrdreDuJour: [{ id: '1', titre: 'Bilan', notesCR: 'Validé' }], compteRenduStatus: 'brouillon' }
      }
    }
  });
  assert.equal(okCr.ok, true);
  assert.equal(okCr.isReportRedacteurOnly, true);
  assert.equal(store.events.ev_r.compteRenduStatus, 'brouillon');

  // Rédacteur rejeté s'il tente de toucher isPublic, status ou date
  for (const illegalPatch of [{ isPublic: true }, { status: 'annule' }, { date: '2026-12-25T20:00' }]) {
    await assert.rejects(
      handleManageAgendaEvent({
        db,
        request: { auth: { uid: 'u_red' }, data: { action: 'update_event', eventId: 'ev_r', updates: illegalPatch } }
      }),
      (err) => err?.code === 'permission-denied'
    );
  }

  // Rejet membre simple, isNew: true et groupId étranger
  for (const deniedUid of ['u_member', 'u_new', 'u_other']) {
    await assert.rejects(
      handleManageAgendaEvent({
        db,
        request: { auth: { uid: deniedUid }, data: { action: 'update_event', eventId: 'ev_r', updates: { titre: 'Hack' } } }
      }),
      (err) => err?.code === 'permission-denied'
    );
  }
  assert.equal(canCallerManageAgendaEvent({ callerData: { groupId: 'grp_a', role: 'bureau', isNew: true }, assocData, eventGroupId: 'grp_a', existingType: 'reunion', action: 'delete_event' }).allowed, false);
});

// ---------------------------------------------------------------------------
// 4. Mode Démo complet sans réseau (functionsDemoAdapter)
// ---------------------------------------------------------------------------
await check('1.4 Mode Démo : manageAgendaEvent complet sans réseau + respect RBAC CA ➔ reunion', () => {
  const memStorage = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
    setItem: (k, v) => memStorage.set(k, String(v)),
    removeItem: (k) => memStorage.delete(k)
  };
  globalThis.window = { dispatchEvent: () => {} };
  globalThis.CustomEvent = class CustomEvent { constructor(name, init) { this.type = name; this.detail = init?.detail; } };
  try {
    initDemoSession();
    const demoGroupId = 'maracatu-na-chuva';
    const created = simulateDemoCallable('manageAgendaEvent', {
      action: 'create_event',
      groupId: demoGroupId,
      eventData: { titre: 'Concert Démo', type: 'prestation', date: '2026-09-10T20:00' }
    });
    assert.equal(created.ok, true);
    assert.equal(created.demo, true);
    assert.equal(getDemoDoc('events', created.id)?.titre, 'Concert Démo');

    const updated = simulateDemoCallable('manageAgendaEvent', {
      action: 'update_event',
      eventId: created.id,
      updates: { titre: 'Concert Démo MAJ' }
    });
    assert.equal(updated.ok, true);
    assert.equal(getDemoDoc('events', created.id)?.titre, 'Concert Démo MAJ');

    const batch = simulateDemoCallable('manageAgendaEvent', {
      action: 'batch_create_events',
      groupId: demoGroupId,
      events: [
        { titre: 'Répétition 1', type: 'repetition', date: '2026-09-12T19:00' },
        { titre: 'Répétition 2', type: 'repetition', date: '2026-09-19T19:00' }
      ]
    });
    assert.equal(batch.count, 2);

    const deleted = simulateDemoCallable('manageAgendaEvent', { action: 'delete_event', eventId: created.id });
    assert.equal(deleted.ok, true);
    assert.equal(getDemoDoc('events', created.id), null);

    // Bascule profil démo en CA pur : réunion OK, prestation refusée
    setDemoDoc('associations', demoGroupId, { permissionsMatrice: {}, tagsDisponibles: [] });
    updateDemoDoc('users', 'demo_mestre_nachuva', { role: 'ca', isSystemAdmin: false, tags: ['CA'] });
    const caReun = simulateDemoCallable('manageAgendaEvent', {
      action: 'create_event',
      groupId: demoGroupId,
      eventData: { titre: 'CA Démo', type: 'reunion' }
    });
    assert.equal(caReun.ok, true);
    assert.throws(
      () => simulateDemoCallable('manageAgendaEvent', {
        action: 'create_event',
        groupId: demoGroupId,
        eventData: { titre: 'Concert CA interdit', type: 'prestation' }
      }),
      (err) => err?.code === 'permission-denied'
    );
  } finally {
    delete globalThis.window;
    delete globalThis.sessionStorage;
    delete globalThis.CustomEvent;
  }
});

// ---------------------------------------------------------------------------
// 5. Zéro alert( dans tout le Pôle Agenda
// ---------------------------------------------------------------------------
await check('2.1 Zéro alert() natif dans WidgetAgenda, EventDetails, agenda/**, event-details/**, useEvent*.js et usePollDispatchActions.js', () => {
  const targets = [
    path.join(ROOT, 'src/components/WidgetAgenda.jsx'),
    path.join(ROOT, 'src/components/EventDetails.jsx'),
    path.join(ROOT, 'src/hooks/usePollDispatchActions.js')
  ];

  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(?:js|jsx)$/i.test(entry.name)) targets.push(full);
    }
  };
  walk(path.join(ROOT, 'src/components/agenda'));
  walk(path.join(ROOT, 'src/components/event-details'));

  for (const name of fs.readdirSync(path.join(ROOT, 'src/hooks'))) {
    if (/^useEvent.*\.(?:js|jsx)$/i.test(name)) {
      targets.push(path.join(ROOT, 'src/hooks', name));
    }
  }

  const hits = [];
  for (const filePath of targets) {
    const src = fs.readFileSync(filePath, 'utf8');
    if (/\balert\s*\(/.test(src)) {
      hits.push(path.relative(ROOT, filePath));
    }
  }
  assert.deepEqual(hits, [], `Occurrences alert() résiduelles détectées : ${hits.join(', ')}`);
});

// ---------------------------------------------------------------------------
// 6. Multi-tenant Commissions & Parité i18n stricte 1:1
// ---------------------------------------------------------------------------
await check('3.1 Commissions multi-tenant : prepareCommissionData inclut groupId et rejette si groupId est absent', () => {
  const valid = prepareCommissionData({ titre: 'Buvette', groupId: 'grp_a' });
  assert.equal(valid.groupId, 'grp_a');
  const validFallback = prepareCommissionData({ titre: 'Accueil' }, 'grp_b');
  assert.equal(validFallback.groupId, 'grp_b');
  assert.throws(() => prepareCommissionData({ titre: 'Sans groupe' }), /COMMISSION_GROUP_ID_REQUIRED/);
  assert.throws(() => prepareCommissionData({ titre: 'Vide', groupId: '   ' }), /COMMISSION_GROUP_ID_REQUIRED/);
});

await check('4.1 Parité stricte 1:1 des clés i18n entre fr.js et pt.js (incluant agendaToasts)', () => {
  const collectLeafKeys = (obj, prefix = '') => {
    const out = [];
    for (const [k, v] of Object.entries(obj || {})) {
      const fullKey = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...collectLeafKeys(v, fullKey));
      else out.push(fullKey);
    }
    return out;
  };
  const frSet = new Set(collectLeafKeys(fr));
  const ptSet = new Set(collectLeafKeys(pt));
  assert.deepEqual([...frSet].filter((k) => !ptSet.has(k)), [], 'Clés présentes dans fr.js mais absentes de pt.js');
  assert.deepEqual([...ptSet].filter((k) => !frSet.has(k)), [], 'Clés présentes dans pt.js mais absentes de fr.js');
  assert.ok(fr.agendaToasts?.missingGroupId && pt.agendaToasts?.missingGroupId);
  assert.ok(fr.agendaToasts?.carpoolAddedSuccess && pt.agendaToasts?.carpoolAddedSuccess);
  assert.ok(fr.agendaToasts?.setlistReorderError && pt.agendaToasts?.setlistReorderError);
  assert.ok(fr.agendaToasts?.reunionTypeLockedHint && pt.agendaToasts?.reunionTypeLockedHint);
});

console.log(`\n🎉 Lot 5.4-B — ${passed}/${passed} vérifications réussies.`);
