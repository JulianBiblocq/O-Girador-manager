/**
 * Suite de tests de validation — Lot 5.4-A :
 * 1. RBAC Piste A (`manageEventPoll`, `canCallerManagePoll` & `evaluateCanManagePoll`) + Mode Démo ;
 * 2. Option 2 (Renforts `ancienInstrumentRenfort` / `instrumentSecondaire`, éligibilité vote & RSVP,
 *    matrice `secondaryAvailableMembers` & Quorum Titulaires 100 % + `claim_full_pupitre_quorum` + `tags`) ;
 * 3. Verrouillage multi-tenant `pollEditSyncUtils` & fin des listes Maracatu codées en dur ;
 * 4. Hygiène : 0 `alert()` dans `EventPollSection.jsx` / `usePollDispatchActions.js` et parité 1:1 FR <-> PT-BR.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const { canCallerManagePoll, canCallerClaimPollQuorum } = require(
  path.join(ROOT, 'functions/helpers/eventPollPolicyHelper.js')
);
const { handleManageEventPoll } = require(
  path.join(ROOT, 'functions/helpers/eventPollActionHelper.js')
);

const { evaluateCanManagePoll, evaluateCanDeletePoll } = await import('../src/utils/eventPollAccessUtils.js');
const { resolveMemberPollPupitres, buildPollPupitreMatrix } = await import('../src/utils/pollAllocationUtils.js');
const { evaluatePollVoteEligibility } = await import('../src/utils/pollVoteUtils.js');
const { doesMemberMatchTargetPupitres, partitionWorkshopParticipants } = await import('../src/utils/workshopSanctuaryUtils.js');
const { checkAndNotifyFullPupitreParticipation } = await import('../src/utils/pollPupitreAlertUtils.js');
const { fetchPollSiblingsForEdit, syncPollGroupOnSave } = await import('../src/utils/pollEditSyncUtils.js');
const { resolveDynamicPupitresList } = await import('../src/utils/associationSectionsHelper.js');
const { simulateDemoCallable } = await import('../src/demo/functionsDemoAdapter.js');
const { setDemoDoc, getDemoDoc, initDemoSession } = await import('../src/demo/demoManager.js');
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');

let passed = 0;
async function check(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log('🧪 Lot 5.4-A — Sondages Multi-Dates & Ateliers par Pupitre (RBAC Piste A, Renforts Option 2, Quorum 100 %, i18n)\n');

// ---------------------------------------------------------------------------
// Mock Firestore Admin pour tester handleManageEventPoll (batch + runTransaction + where)
// ---------------------------------------------------------------------------
function createMockAdminDb({ users = {}, events = {}, associations = {} }) {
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
      return val ? { exists: true, id, ref: makeDocRef(col, id), data: () => ({ ...val }) } : { exists: false, id, ref: makeDocRef(col, id) };
    },
    update: async (patch) => {
      if (store[col]?.[id]) store[col][id] = { ...store[col][id], ...patch };
    }
  });

  const db = {
    collection: (col) => ({
      doc: (id) => makeDocRef(col, id),
      where: (field, op, value) => ({
        get: async () => {
          const docs = Object.entries(store[col] || {})
            .filter(([, data]) => op === '==' && data?.[field] === value)
            .map(([id, data]) => ({
              id,
              ref: makeDocRef(col, id),
              data: () => ({ ...data })
            }));
          return {
            empty: docs.length === 0,
            forEach: (cb) => docs.forEach(cb)
          };
        }
      })
    }),
    batch: () => {
      const ops = [];
      return {
        update: (ref, patch) => ops.push({ type: 'update', ref, patch }),
        delete: (ref) => ops.push({ type: 'delete', ref }),
        commit: async () => {
          for (const op of ops) {
            if (op.type === 'update' && store[op.ref.col]?.[op.ref.id]) {
              store[op.ref.col][op.ref.id] = { ...store[op.ref.col][op.ref.id], ...op.patch };
            } else if (op.type === 'delete') {
              delete store[op.ref.col][op.ref.id];
            }
          }
        }
      };
    },
    runTransaction: async (fn) => {
      const txOps = [];
      const tx = {
        get: (ref) => ref.get(),
        update: (ref, patch) => txOps.push({ ref, patch })
      };
      const result = await fn(tx);
      for (const op of txOps) {
        if (store[op.ref.col]?.[op.ref.id]) {
          store[op.ref.col][op.ref.id] = { ...store[op.ref.col][op.ref.id], ...op.patch };
        }
      }
      return result;
    }
  };

  return { db, store };
}

// ---------------------------------------------------------------------------
// 1. RBAC Piste A (Serveur, Client & Mode Démo)
// ---------------------------------------------------------------------------
const tagsDisponibles = [
  { id: 'chef-pupitre', nomM: 'Chef de pupitre', nomF: 'Cheffe de pupitre' },
  { id: 'adjoint-atelier', nomM: 'Adjoint Atelier', nomF: 'Adjointe Atelier', inheritsFrom: ['chef-pupitre'] },
  { id: 'agenda-manager', nomM: 'Agenda', nomF: 'Agenda' },
  { id: 'coord-reunion', nomM: 'Coord Réunion', nomF: 'Coord Réunion' },
  { id: 'ca', nomM: 'CA', nomF: 'CA' }
];

const assocData = {
  tagsDisponibles,
  permissionsMatrice: {
    mestre: ['chef-pupitre'],
    'studio-events': ['agenda-manager'],
    'reunion-manager': ['coord-reunion']
  }
};

await check('1.1 RBAC Piste A sur pupitre_dispatch : autorise Mestre, Exécutif & badge délégué mestre (inheritsFrom), rejette Secrétariat/studio-events & CA', async () => {
  const allowed = [
    { groupId: 'grp_a', role: 'mestre', tags: [] },
    { groupId: 'grp_a', role: 'bureau', tags: [] },
    { groupId: 'grp_a', role: 'president', tags: [] },
    { groupId: 'grp_a', role: 'membre', tags: ['chef-pupitre'] },
    { groupId: 'grp_a', role: 'membre', tags: ['adjoint-atelier'] }
  ];
  const denied = [
    { groupId: 'grp_a', role: 'secretaire', tags: [] },
    { groupId: 'grp_a', role: 'membre', tags: ['agenda-manager'] },
    { groupId: 'grp_a', role: 'ca', tags: ['ca'] },
    { groupId: 'grp_a', role: 'membre', tags: ['ca'] },
    { groupId: 'grp_a', role: 'mestre', isNew: true, tags: [] },
    { groupId: 'grp_b', role: 'mestre', tags: [] }
  ];

  for (const profile of allowed) {
    assert.equal(canCallerManagePoll({ callerData: profile, assocData, pollMode: 'pupitre_dispatch', eventType: 'atelier', eventGroupId: 'grp_a' }), true);
    assert.equal(evaluateCanManagePoll({ profileData: profile, permissionsMatrice: assocData.permissionsMatrice, tagsDisponibles, pollMode: 'pupitre_dispatch', eventType: 'atelier', eventGroupId: 'grp_a' }), true);
  }
  for (const profile of denied) {
    assert.equal(canCallerManagePoll({ callerData: profile, assocData, pollMode: 'pupitre_dispatch', eventType: 'atelier', eventGroupId: 'grp_a' }), false);
    assert.equal(evaluateCanManagePoll({ profileData: profile, permissionsMatrice: assocData.permissionsMatrice, tagsDisponibles, pollMode: 'pupitre_dispatch', eventType: 'atelier', eventGroupId: 'grp_a' }), false);
  }

  // Vérification callable serveur : Secrétariat / studio-events pur refusé avec permission-denied
  const { db } = createMockAdminDb({
    users: {
      u_sec: { groupId: 'grp_a', role: 'secretaire', tags: ['agenda-manager'] },
      u_ca: { groupId: 'grp_a', role: 'ca', tags: ['ca'] },
      u_adj: { groupId: 'grp_a', role: 'membre', tags: ['adjoint-atelier'] }
    },
    events: {
      ev1: { groupId: 'grp_a', pollGroupId: 'pg1', pollMode: 'pupitre_dispatch', type: 'atelier', status: 'sondage', titre: 'Atelier', date: '2026-06-10T19:00', pollTargetPupitres: ['Alfaias', 'Caixas'] },
      ev2: { groupId: 'grp_a', pollGroupId: 'pg1', pollMode: 'pupitre_dispatch', type: 'atelier', status: 'sondage', titre: 'Atelier', date: '2026-06-12T19:00', pollTargetPupitres: ['Alfaias', 'Caixas'] }
    },
    associations: { grp_a: assocData }
  });

  for (const deniedUid of ['u_sec', 'u_ca']) {
    await assert.rejects(
      handleManageEventPoll({
        db,
        request: {
          auth: { uid: deniedUid },
          data: { action: 'confirm_pupitre_funnel_slot', pollGroupId: 'pg1', targetEventId: 'ev1', pupitre: 'Alfaias', otherPupitresPolicy: 'strict' }
        }
      }),
      (err) => err?.code === 'permission-denied'
    );
  }

  // Adjoint héritant de chef-pupitre autorisé en entonnoir
  const res = await handleManageEventPoll({
    db,
    request: {
      auth: { uid: 'u_adj' },
      data: { action: 'confirm_pupitre_funnel_slot', pollGroupId: 'pg1', targetEventId: 'ev1', pupitre: 'Alfaias', otherPupitresPolicy: 'strict', allowLatecomers: true }
    }
  });
  assert.equal(res.ok, true);
  assert.equal(res.policy, 'strict');
});

await check('1.2 RBAC Piste A sur single_winner : règle stricte CA (autorisé uniquement sur reunion, refusé sur atelier/prestation/repetition), isNew & autre groupId refusés', async () => {
  const assocSimple = {
    tagsDisponibles,
    permissionsMatrice: { 'studio-events': ['agenda-manager'] }
  };
  const mestre = { groupId: 'grp_a', role: 'mestre', tags: [] };
  const bureau = { groupId: 'grp_a', role: 'bureau', tags: [] };
  const secretaire = { groupId: 'grp_a', role: 'secretaire', tags: [] };
  const agendaBadge = { groupId: 'grp_a', role: 'membre', tags: ['agenda-manager'] };
  const caPure = { groupId: 'grp_a', role: 'ca', tags: ['ca'] };
  const caBadgePure = { groupId: 'grp_a', role: 'membre', tags: ["Conseil d'administration"] };
  const newUser = { groupId: 'grp_a', role: 'bureau', isNew: true, tags: [] };
  const otherGroup = { groupId: 'grp_b', role: 'mestre', tags: [] };

  for (const p of [mestre, bureau, secretaire, agendaBadge]) {
    assert.equal(canCallerManagePoll({ callerData: p, assocData: assocSimple, pollMode: 'single_winner', eventType: 'prestation', eventGroupId: 'grp_a' }), true);
    assert.equal(evaluateCanManagePoll({ profileData: p, permissionsMatrice: assocSimple.permissionsMatrice, tagsDisponibles, pollMode: 'single_winner', eventType: 'prestation', eventGroupId: 'grp_a' }), true);
  }

  // CA pur : OUI sur reunion, NON sur atelier / prestation / repetition
  for (const caProfile of [caPure, caBadgePure]) {
    assert.equal(canCallerManagePoll({ callerData: caProfile, assocData: assocSimple, pollMode: 'single_winner', eventType: 'reunion', eventGroupId: 'grp_a' }), true);
    assert.equal(evaluateCanManagePoll({ profileData: caProfile, permissionsMatrice: assocSimple.permissionsMatrice, tagsDisponibles, pollMode: 'single_winner', eventType: 'reunion', eventGroupId: 'grp_a' }), true);
    assert.equal(evaluateCanDeletePoll({ profileData: caProfile, permissionsMatrice: assocSimple.permissionsMatrice, tagsDisponibles, pollMode: 'single_winner', eventType: 'reunion', eventGroupId: 'grp_a' }), true);

    for (const nonReunionType of ['atelier', 'prestation', 'repetition']) {
      assert.equal(canCallerManagePoll({ callerData: caProfile, assocData: assocSimple, pollMode: 'single_winner', eventType: nonReunionType, eventGroupId: 'grp_a' }), false);
      assert.equal(evaluateCanManagePoll({ profileData: caProfile, permissionsMatrice: assocSimple.permissionsMatrice, tagsDisponibles, pollMode: 'single_winner', eventType: nonReunionType, eventGroupId: 'grp_a' }), false);
    }
  }

  // isNew & autre groupId refusés partout
  for (const bad of [newUser, otherGroup]) {
    assert.equal(canCallerManagePoll({ callerData: bad, assocData: assocSimple, pollMode: 'single_winner', eventType: 'reunion', eventGroupId: 'grp_a' }), false);
    assert.equal(evaluateCanManagePoll({ profileData: bad, permissionsMatrice: assocSimple.permissionsMatrice, tagsDisponibles, pollMode: 'single_winner', eventType: 'reunion', eventGroupId: 'grp_a' }), false);
  }

  // Test serveur confirm_single_winner : CA autorisé sur reunion, refusé sur prestation
  const { db, store } = createMockAdminDb({
    users: { u_ca: caPure, u_new: newUser, u_other: otherGroup },
    events: {
      r1: { groupId: 'grp_a', pollGroupId: 'pg_reun', pollMode: 'single_winner', type: 'reunion', status: 'sondage', votes: { m1: 'dispo' }, inscriptions: [] },
      r2: { groupId: 'grp_a', pollGroupId: 'pg_reun', pollMode: 'single_winner', type: 'reunion', status: 'sondage', votes: {} },
      p1: { groupId: 'grp_a', pollGroupId: 'pg_prest', pollMode: 'single_winner', type: 'prestation', status: 'sondage', votes: {} }
    },
    associations: { grp_a: assocSimple }
  });

  await assert.rejects(
    handleManageEventPoll({ db, request: { auth: { uid: 'u_ca' }, data: { action: 'confirm_single_winner', pollGroupId: 'pg_prest', winningEventId: 'p1' } } }),
    (err) => err?.code === 'permission-denied'
  );
  await assert.rejects(
    handleManageEventPoll({ db, request: { auth: { uid: 'u_new' }, data: { action: 'confirm_single_winner', pollGroupId: 'pg_reun', winningEventId: 'r1' } } }),
    (err) => err?.code === 'permission-denied'
  );
  await assert.rejects(
    handleManageEventPoll({ db, request: { auth: { uid: 'u_other' }, data: { action: 'confirm_single_winner', pollGroupId: 'pg_reun', winningEventId: 'r1' } } }),
    (err) => err?.code === 'permission-denied'
  );

  const okReun = await handleManageEventPoll({
    db,
    request: { auth: { uid: 'u_ca' }, data: { action: 'confirm_single_winner', pollGroupId: 'pg_reun', winningEventId: 'r1', userNamesMap: { m1: 'Camille' } } }
  });
  assert.equal(okReun.ok, true);
  assert.deepEqual(okReun.deletedSiblingIds, ['r2']);
  assert.equal(store.events.r1.status, 'confirme');
  assert.equal(store.events.r1.inscriptions[0].userName, 'Camille');
  assert.equal(store.events.r2, undefined);
});

await check('1.3 Mode Démo : simulation locale de manageEventPoll sans appel réseau via functionsDemoAdapter', () => {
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
    setDemoDoc('events', 'demo_poll_1', { id: 'demo_poll_1', groupId: 'maracatu_na_chuva', pollGroupId: 'pg_demo', pollMode: 'pupitre_dispatch', status: 'sondage', isPoll: true, titre: 'Atelier Démo', date: '2026-07-01T19:00', pollTargetPupitres: ['Alfaias'] });
    setDemoDoc('events', 'demo_poll_2', { id: 'demo_poll_2', groupId: 'maracatu_na_chuva', pollGroupId: 'pg_demo', pollMode: 'pupitre_dispatch', status: 'sondage', isPoll: true, titre: 'Atelier Démo', date: '2026-07-03T19:00', pollTargetPupitres: ['Alfaias'] });

    const claim1 = simulateDemoCallable('manageEventPoll', { action: 'claim_full_pupitre_quorum', pollGroupId: 'pg_demo', pupitre: 'Alfaias' });
    const claim2 = simulateDemoCallable('manageEventPoll', { action: 'claim_full_pupitre_quorum', pollGroupId: 'pg_demo', pupitre: 'Alfaias' });
    assert.equal(claim1.claimed, true);
    assert.equal(claim2.claimed, false);

    const delRes = simulateDemoCallable('manageEventPoll', { action: 'delete_poll_group', pollGroupId: 'pg_demo' });
    assert.equal(delRes.ok, true);
    assert.equal(delRes.demo, true);
    assert.equal(delRes.deletedCount, 2);
    assert.equal(getDemoDoc('events', 'demo_poll_1'), null);
  } finally {
    delete globalThis.window;
    delete globalThis.sessionStorage;
    delete globalThis.CustomEvent;
  }
});

// ---------------------------------------------------------------------------
// 2. Option 2 (Renforts & Secondaires) + Quorum 100 % & tags
// ---------------------------------------------------------------------------
await check('2.1 Option 2 : membre Gonguê + ancienInstrumentRenfort Alfaia volontaire éligible au vote, remonté dans secondaryAvailableMembers, RSVP strict autorisé, et non bloquant pour le quorum 100 %', async () => {
  const renfortMember = {
    id: 'u_renf',
    uid: 'u_renf',
    prenom: 'Léo',
    instrumentPrincipal: 'Gonguê',
    ancienInstrumentRenfort: 'Alfaia',
    volontaireAncienInstrument: true
  };
  const titular1 = { id: 'u_tit1', uid: 'u_tit1', prenom: 'Ana', instrumentPrincipal: 'Alfaia' };
  const titular2 = { id: 'u_tit2', uid: 'u_tit2', prenom: 'Tom', instrumentPrincipal: 'Alfaia' };

  const resolved = resolveMemberPollPupitres(renfortMember, ['Alfaias'], []);
  assert.equal(resolved.primary, '');
  assert.deepEqual(resolved.secondaries, ['Alfaias']);

  // Éligibilité au vote sur sondage ciblant ['Alfaias']
  const elig = evaluatePollVoteEligibility({
    event: { pollMode: 'pupitre_dispatch', pollTargetPupitres: ['Alfaias'] },
    profileData: renfortMember,
    effectiveTargetPupitres: ['Alfaias'],
    isPupitreDispatch: true,
    linkedInstruments: []
  });
  assert.equal(elig.eligible, true);

  // Matrice : Léo remonte dans secondaryAvailableMembers (pas dans le score titulaire count)
  const slot1 = {
    id: 's1',
    groupId: 'grp_a',
    pollGroupId: 'pg_opt2',
    pollMode: 'pupitre_dispatch',
    status: 'sondage',
    titre: 'Atelier Alfaias',
    date: '2026-06-15T19:00',
    pollTargetPupitres: ['Alfaias'],
    votes: { u_tit1: 'dispo', u_tit2: 'indispo', u_renf: 'dispo' }
  };
  const matrix = buildPollPupitreMatrix({
    pollEvents: [slot1],
    allUsers: [titular1, titular2, renfortMember],
    targetPupitres: ['Alfaias']
  });
  assert.equal(matrix.s1.Alfaias.count, 1);
  assert.equal(matrix.s1.Alfaias.totalPupitre, 2);
  assert.deepEqual(matrix.s1.Alfaias.secondaryAvailableMembers.map((m) => m.uid), ['u_renf']);

  // Confirmation atelier : auto-inscription réservée aux titulaires (u_tit1), pas auto-inscrit pour u_renf
  const triaged = partitionWorkshopParticipants({
    event: slot1,
    targetPupitres: ['Alfaias'],
    policy: 'strict',
    allUsersMap: { u_tit1: titular1, u_tit2: titular2, u_renf: renfortMember },
    pupitresList: ['Alfaias', 'Gonguê']
  });
  assert.deepEqual(triaged.titulairesPresent.map((i) => i.userId), ['u_tit1']);

  // RSVP sur atelier confirmé en mode strict : titulaires ET secondaires/renforts autorisés
  assert.equal(doesMemberMatchTargetPupitres(renfortMember, ['Alfaias'], ['Alfaias', 'Gonguê'], [], null, { includeSecondaries: true }), true);
  assert.equal(doesMemberMatchTargetPupitres(renfortMember, ['Alfaias'], ['Alfaias', 'Gonguê'], [], null, { includeSecondaries: false }), false);

  // Quorum 100 % : même si u_renf n'a PAS voté, quand u_tit1 + u_tit2 ont voté -> quorum atteint !
  const slotWithoutRenfortVote = { ...slot1, votes: { u_tit1: 'dispo', u_tit2: 'indispo' } };
  const notifCalls = [];
  const { db } = createMockAdminDb({
    users: { u_tit2: { groupId: 'grp_a', role: 'membre' } },
    events: { s1: slotWithoutRenfortVote },
    associations: { grp_a: {} }
  });

  const callServerQuorum = (payload) => handleManageEventPoll({ db, request: { auth: { uid: 'u_tit2' }, data: payload } });
  const alerted1 = await checkAndNotifyFullPupitreParticipation({
    pollOptions: [slotWithoutRenfortVote],
    event: slotWithoutRenfortVote,
    voterUid: 'u_tit2',
    updatedOptionId: 's1',
    updatedVotesForOption: slotWithoutRenfortVote.votes,
    effectiveAllUsers: [titular1, titular2, renfortMember],
    pupitresList: ['Alfaias'],
    callManageEventPoll: callServerQuorum,
    notifyMembersByTagFn: async (args) => notifCalls.push(args)
  });
  assert.equal(alerted1, true);
  assert.equal(notifCalls.length, 1);
  assert.ok(Array.isArray(notifCalls[0].tags) && notifCalls[0].tags.includes('Mestre'), 'notifyMembersByTag doit recevoir la clé tags');
  assert.equal(notifCalls[0].targetTags, undefined, 'targetTags ne doit plus être transmis');

  // Idempotence : 2e appel claim_full_pupitre_quorum -> claimed: false et 0 nouvelle notif
  const claimAgain = await callServerQuorum({ action: 'claim_full_pupitre_quorum', pollGroupId: 'pg_opt2', pupitre: 'Alfaias' });
  assert.equal(claimAgain.claimed, false);
  assert.equal(canCallerClaimPollQuorum({ callerData: { groupId: 'grp_b', role: 'membre' }, eventGroupId: 'grp_a' }), false);
});

// ---------------------------------------------------------------------------
// 3. Verrouillage multi-tenant pollEditSyncUtils & fin des listes Maracatu en dur
// ---------------------------------------------------------------------------
await check('3.1 pollEditSyncUtils refuse toute requête sans uid ou sans groupId', async () => {
  const mockDb = {};
  await assert.rejects(
    fetchPollSiblingsForEdit(mockDb, { id: 'e1', pollGroupId: 'pg1', groupId: 'grp_a' }, { user: null }),
    /POLL_SYNC_AUTH_REQUIRED/
  );
  await assert.rejects(
    fetchPollSiblingsForEdit(mockDb, { id: 'e1', pollGroupId: 'pg1' }, { user: { uid: 'u1' }, resolvedGroupId: '' }),
    /POLL_SYNC_GROUP_REQUIRED/
  );
  await assert.rejects(
    syncPollGroupOnSave({ db: mockDb, event: { id: 'e1', pollGroupId: 'pg1', groupId: 'grp_a' }, editForm: { pollDates: ['2026-07-01T19:00', '2026-07-02T19:00'] }, sharedUpdates: {}, resolvedGroupId: 'grp_a', user: null }),
    /POLL_SYNC_AUTH_REQUIRED/
  );
  await assert.rejects(
    syncPollGroupOnSave({ db: mockDb, event: { id: 'e1', pollGroupId: 'pg1' }, editForm: { pollDates: ['2026-07-01T19:00', '2026-07-02T19:00'] }, sharedUpdates: {}, resolvedGroupId: '', user: { uid: 'u1' } }),
    /POLL_SYNC_GROUP_REQUIRED/
  );
});

await check('3.2 Multi-Univers : zéro liste Maracatu codée en dur dans les composants Sondages/Quotas et repli dynamique Batucada', () => {
  const checkedFiles = [
    'src/components/event-details/PollPupitreDispatchPanel.jsx',
    'src/components/agenda/EventPollFormSection.jsx',
    'src/components/agenda/EventPupitresQuotasFields.jsx',
    'src/components/EventDetails.jsx',
    'src/components/WidgetAgenda.jsx'
  ];
  for (const rel of checkedFiles) {
    const src = readSrc(rel);
    assert.equal(/'Alfaias'|"Alfaias"|'Gonguê'|"Gonguê"/.test(src), false, `Liste Maracatu en dur détectée dans ${rel}`);
  }
  const batucadaPupitres = resolveDynamicPupitresList({ universeId: 'batucada' });
  assert.ok(batucadaPupitres.some((p) => /surdo/i.test(p)), 'Le repli Batucada doit contenir des Surdos');
  assert.equal(batucadaPupitres.some((p) => /alfaia|gonguê/i.test(p)), false, 'Zéro fuite Maracatu en Batucada');
});

// ---------------------------------------------------------------------------
// 4. Hygiène : 0 alert() & parité stricte 1:1 fr.js <-> pt.js
// ---------------------------------------------------------------------------
await check('4.1 Hygiène : 0 alert() dans EventPollSection.jsx et usePollDispatchActions.js & parité 1:1 fr.js <-> pt.js', () => {
  for (const rel of ['src/components/event-details/EventPollSection.jsx', 'src/hooks/usePollDispatchActions.js']) {
    const src = readSrc(rel);
    assert.equal(/\balert\s*\(/.test(src), false, `Appel alert() interdit détecté dans ${rel}`);
  }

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
  assert.ok(fr.pollSection?.officialCloseTitle && pt.pollSection?.officialCloseTitle);
  assert.ok(fr.pollOptionCard?.selectDateBtn && pt.pollOptionCard?.selectDateBtn);
  assert.ok(fr.pollActions?.batchDispatchSuccess && pt.pollActions?.batchDispatchSuccess);
  assert.ok(fr.pollMatrix?.secondaryRenfortBadge && pt.pollMatrix?.secondaryRenfortBadge);
  assert.ok(fr.agenda?.quotaObjectiveShort && pt.agenda?.quotaObjectiveShort);
  assert.ok(fr.agenda?.pollOptionIndexLabel && pt.agenda?.pollOptionIndexLabel);
});

console.log(`\n🎉 Lot 5.4-A — ${passed}/${passed} vérifications réussies.`);
