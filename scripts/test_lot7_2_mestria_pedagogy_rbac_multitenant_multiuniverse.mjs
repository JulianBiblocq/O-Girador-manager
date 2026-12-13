/**
 * Suite de tests automatisés — Lot 7.2 :
 * - Étanchéité Multi-Tenant `mestre_signals` (lecture client + mutations serveur)
 * - Cloisonnement RBAC `mestre` vs `pedagogie` (`permissionsMatrice` + BFS `inheritsFrom`)
 * - Blocage sas d'onboarding (`isNew: true`) sur `manageMestriaPedagogy` & *Mon Parcours*
 * - Intégrité JSON `Sequenciador` sur `presets`
 * - Audit statique 22/22 des gardes `uid || isDemoMode()` du Lot 7
 * - Neutralisation Multi-Univers Trombinoscope (`batucada` vs `maracatu`) & Profil/Casting/Pédagogie
 * - Mode Démo sans réseau (`functionsDemoAdapter`) & Parité 1:1 `fr.js` <-> `pt.js`
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  buildTrombinoscopePupitres,
  resolveMemberPrimaryPupitre,
  distributeTrombinoscopeMembers
} from '../src/utils/trombinoscopeUtils.js';
import {
  canAccessMestrePoleClient,
  canAccessPedagogyPoleClient,
  isBlockedByOnboardingSas
} from '../src/utils/mestriaPedagogyAccessUtils.js';
import { TAB_TO_POLE_MAP } from '../src/utils/permissionUtils.js';
import { initDemoSession, setDemoDoc, getDemoDoc, getDemoProfileData, exitDemoMode } from '../src/demo/demoManager.js';
import { simulateDemoCallable } from '../src/demo/functionsDemoAdapter.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { handleManageMestriaPedagogy } = require('../functions/helpers/mestriaPedagogyCallableHelper.js');

const ROOT = process.cwd();
let passed = 0;

async function test(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

/** Fabrique une base Firestore en mémoire avec support sous-collections et `FieldValue.arrayUnion`. */
function createMockDb(seed = {}) {
  const store = new Map();
  let autoCounter = 1;
  for (const [colPath, docs] of Object.entries(seed)) {
    const colMap = new Map();
    for (const [id, data] of Object.entries(docs)) {
      colMap.set(id, structuredClone(data));
    }
    store.set(colPath, colMap);
  }
  const getCol = (colPath) => {
    if (!store.has(colPath)) store.set(colPath, new Map());
    return store.get(colPath);
  };
  const applyPatch = (obj, patch) => {
    const next = structuredClone(obj || {});
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === 'object' && Array.isArray(v.elements)) {
        const prevArr = Array.isArray(next[k]) ? next[k] : [];
        next[k] = [...prevArr, ...v.elements];
      } else if (k.includes('.')) {
        const [head, ...rest] = k.split('.');
        next[head] = { ...(next[head] || {}), [rest.join('.')]: v };
      } else {
        next[k] = structuredClone(v);
      }
    }
    return next;
  };
  const makeColRef = (colPath) => ({
    doc(id) {
      return makeDocRef(colPath, id || `auto_${autoCounter++}`);
    },
    where(field, op, val) {
      return {
        async get() {
          const docs = [];
          for (const [id, data] of getCol(colPath).entries()) {
            if (op === '==' && data[field] === val) {
              docs.push({ id, data: () => structuredClone(data), ref: makeDocRef(colPath, id) });
            }
          }
          return { docs };
        }
      };
    }
  });
  const makeDocRef = (colPath, id) => ({
    id,
    collection(subName) {
      return makeColRef(`${colPath}/${id}/${subName}`);
    },
    async get() {
      const col = getCol(colPath);
      return { exists: col.has(id), id, data: () => structuredClone(col.get(id)) };
    },
    async set(data, opts = {}) {
      const col = getCol(colPath);
      col.set(id, opts.merge && col.has(id) ? { ...col.get(id), ...structuredClone(data) } : structuredClone(data));
    },
    async update(patch) {
      const col = getCol(colPath);
      if (!col.has(id)) throw new Error(`Missing doc ${colPath}/${id}`);
      col.set(id, applyPatch(col.get(id), patch));
    },
    async delete() {
      getCol(colPath).delete(id);
    }
  });
  return { store, collection: makeColRef };
}

function collectLeaves(obj, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(obj || {})) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) collectLeaves(v, p, out);
    else out.set(p, v);
  }
  return out;
}

const seededData = {
  associations: {
    asso_a: {
      universeId: 'maracatu',
      tagsDisponibles: [
        { id: 'DirArtistique', nomM: 'Direction Artistique', nomF: 'Direction Artistique', inheritsFrom: [] },
        { id: 'AdjointMestria', nomM: 'Adjoint Mestria', nomF: 'Adjointe Mestria', inheritsFrom: ['DirArtistique'] },
        { id: 'RefPedago', nomM: 'Référent Pédagogie', nomF: 'Référente Pédagogie', inheritsFrom: [] },
        { id: 'TutoratPedago', nomM: 'Tutorat Pédagogie', nomF: 'Tutorat Pédagogie', inheritsFrom: ['RefPedago'] }
      ],
      permissionsMatrice: {
        mestre: ['DirArtistique'],
        pedagogie: ['RefPedago']
      }
    },
    asso_b: { universeId: 'batucada', tagsDisponibles: [], permissionsMatrice: {} }
  },
  users: {
    mestre_badge: { groupId: 'asso_a', role: 'membre', status: 'active', statutActuel: 'active', isNew: false, tags: ['AdjointMestria'] },
    pedago_badge: { groupId: 'asso_a', role: 'membre', status: 'active', statutActuel: 'active', isNew: false, tags: ['TutoratPedago'] },
    active_student: { groupId: 'asso_a', role: 'membre', prenom: 'Inès', status: 'active', statutActuel: 'active', isNew: false, tags: [] },
    sas_student: { groupId: 'asso_a', role: 'membre', status: 'pending', statutActuel: 'pending', isNew: true, onboardingCompleted: false, tags: [] },
    asso_b_mestre: { groupId: 'asso_b', role: 'mestre', status: 'active', statutActuel: 'active', isNew: false, tags: [] }
  },
  events: {
    ev_a1: { groupId: 'asso_a', titre: 'Répétition Mardi', dateDebut: '2027-01-10', type: 'repetition', setlist: [] },
    ev_b1: { groupId: 'asso_b', titre: 'Répétition Autre Asso', dateDebut: '2027-01-10', type: 'repetition', setlist: [] }
  },
  mestre_signals: {
    sig_a1: { groupId: 'asso_a', name: 'Appel 4 temps', type: 'visuel' },
    sig_b1: { groupId: 'asso_b', name: 'Break Batucada B', type: 'sonore' }
  },
  presets: {
    preset_a1: { groupId: 'asso_a', name: 'Luanda', bpm: 108, patterns: [{ id: 'p1', steps: [1, 0, 1, 0] }] }
  }
};

console.log('🧪 Lot 7.2 — Étanchéité mestre_signals, manageMestriaPedagogy RBAC, Gardes 22/22 & Multi-Univers\n');

// ---------------------------------------------------------------------------
// 1. Étanchéité Multi-Tenant `mestre_signals`
// ---------------------------------------------------------------------------
await test('1.1 Lecture client `mestre_signals` filtrée par `groupId` (MestreSignalsManager & QcmSignaux)', () => {
  const mgrSrc = fs.readFileSync(path.join(ROOT, 'src/components/pedagogy/MestreSignalsManager.jsx'), 'utf8');
  assert.match(mgrSrc, /where\(\s*['"]groupId['"]\s*,\s*['"]==['"]\s*,\s*effectiveGroupId\s*\)/);
  assert.equal(/getDocs\(\s*collection\(\s*db\s*,\s*['"]mestre_signals['"]\s*\)\s*\)/.test(mgrSrc), false);

  const qcmSrc = fs.readFileSync(path.join(ROOT, 'src/components/pedagogy/QcmSignaux.jsx'), 'utf8');
  assert.match(qcmSrc, /where\(\s*['"]groupId['"]\s*,\s*['"]==['"]\s*,\s*effectiveGroupId\s*\)/);
});

await test('1.2 Serveur `manageMestriaPedagogy` force `groupId` et rejette (permission-denied) toute mutation signal cross-tenant', async () => {
  const db = createMockDb(seededData);

  const created = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'pedago_badge' },
      data: { action: 'save_mestre_signal', groupId: 'asso_a', signalData: { name: 'Arrêt sec', type: 'visuel' } }
    }
  });
  assert.equal(created.ok, true);
  assert.equal(db.store.get('mestre_signals').get(created.id).groupId, 'asso_a');

  await assert.rejects(
    () => handleManageMestriaPedagogy({
      db,
      request: {
        auth: { uid: 'pedago_badge' },
        data: { action: 'save_mestre_signal', groupId: 'asso_a', signalId: 'sig_b1', signalData: { name: 'Piraté' } }
      }
    }),
    (err) => err?.code === 'permission-denied'
  );

  await assert.rejects(
    () => handleManageMestriaPedagogy({
      db,
      request: {
        auth: { uid: 'pedago_badge' },
        data: { action: 'delete_mestre_signal', groupId: 'asso_a', signalId: 'sig_b1' }
      }
    }),
    (err) => err?.code === 'permission-denied'
  );
});

// ---------------------------------------------------------------------------
// 2. Cloisonnement RBAC `mestre` vs `pedagogie` + Sas + Intégrité Sequenciador
// ---------------------------------------------------------------------------
await test('2.1 Badge délégué `mestre` (BFS inheritsFrom) gère répertoire, programmation événement, motDuMestre et customCategories', async () => {
  const db = createMockDb(seededData);

  const repRes = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'mestre_badge' },
      data: { action: 'save_repertoire_piece', groupId: 'asso_a', pieceData: { titre: 'Baque Luanda', statutSaison: 'saison' } }
    }
  });
  assert.equal(repRes.ok, true);
  assert.equal(db.store.get('associations/asso_a/repertoire').get(repRes.id).titre, 'Baque Luanda');

  const progRes = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'mestre_badge' },
      data: { action: 'program_piece_in_event', groupId: 'asso_a', eventId: 'ev_a1', nextSetlist: [{ pieceId: repRes.id, titre: 'Baque Luanda' }], dancadorChoreoId: 'choreo_1' }
    }
  });
  assert.equal(progRes.ok, true);
  assert.equal(db.store.get('events').get('ev_a1').setlist.length, 1);

  const motRes = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'mestre_badge' },
      data: { action: 'save_mot_du_mestre', groupId: 'asso_a', motDuMestre: 'Bonne répétition !', motDuMestreAuteur: 'Mestre', motDuMestrePublie: true }
    }
  });
  assert.equal(motRes.ok, true);
  assert.equal(db.store.get('associations').get('asso_a').motDuMestre, 'Bonne répétition !');

  const catRes = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'mestre_badge' },
      data: { action: 'save_custom_categories', groupId: 'asso_a', customCategories: [{ id: 'c1', name: 'Relève', color: '#2d6a4f' }] }
    }
  });
  assert.equal(catRes.ok, true);
  assert.equal(db.store.get('associations').get('asso_a').customCategories.length, 1);
});

await test('2.2 Badge délégué `pedagogie` (BFS inheritsFrom) gère Quiz, Signaux, blocNotes, Aisance & presets meta (sans altérer Sequenciador), mais est rejeté hors pôle et cross-tenant', async () => {
  const db = createMockDb(seededData);

  const qRes = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'pedago_badge' },
      data: { action: 'save_quiz_settings', groupId: 'asso_a', quizConfig: { difficulty: 'hard', questionCount: 15 } }
    }
  });
  assert.equal(qRes.ok, true);

  const nRes = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'pedago_badge' },
      data: { action: 'create_pedagogy_note', groupId: 'asso_a', note: { id: 'note_1', titre: 'Travailler le break', contenu: 'Tempo 95' } }
    }
  });
  assert.equal(nRes.ok, true);

  const aRes = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'pedago_badge' },
      data: { action: 'update_member_aisance_pedagogy', groupId: 'asso_a', targetUserId: 'active_student', aisanceDocId: 'tr_1', aisancePatch: { stagesCompleted: [0, 1] } }
    }
  });
  assert.equal(aRes.ok, true);
  assert.deepEqual(db.store.get('users/active_student/aisance').get('tr_1').stagesCompleted, [0, 1]);

  // Métadonnées pédagogiques sur preset : conserve intact bpm & patterns Sequenciador
  const pRes = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'pedago_badge' },
      data: { action: 'update_preset_pedagogy_meta', groupId: 'asso_a', presetId: 'preset_a1', meta: { pedagogyNotes: 'Attention temps 1', bpm: 999, patterns: [] } }
    }
  });
  assert.equal(pRes.ok, true);
  const presetDoc = db.store.get('presets').get('preset_a1');
  assert.equal(presetDoc.pedagogyNotes, 'Attention temps 1');
  assert.equal(presetDoc.bpm, 108);
  assert.equal(presetDoc.patterns.length, 1);

  // Rejet hors pôle (`pedagogie` ne peut pas écrire le répertoire / motDuMestre réservé à `mestre`)
  await assert.rejects(
    () => handleManageMestriaPedagogy({
      db,
      request: { auth: { uid: 'pedago_badge' }, data: { action: 'save_mot_du_mestre', groupId: 'asso_a', motDuMestre: 'Interdit' } }
    }),
    (err) => err?.code === 'permission-denied'
  );
  await assert.rejects(
    () => handleManageMestriaPedagogy({
      db,
      request: { auth: { uid: 'pedago_badge' }, data: { action: 'save_repertoire_piece', groupId: 'asso_a', pieceData: { titre: 'Interdit' } } }
    }),
    (err) => err?.code === 'permission-denied'
  );

  // Rejet cross-tenant
  await assert.rejects(
    () => handleManageMestriaPedagogy({
      db,
      request: { auth: { uid: 'pedago_badge' }, data: { action: 'save_quiz_settings', groupId: 'asso_b', quizConfig: { difficulty: 'easy' } } }
    }),
    (err) => err?.code === 'permission-denied'
  );
});

await test('2.3 Blocage sas (`isNew: true`) sur `manageMestriaPedagogy` & *Mon Parcours* + demande révision membre actif + nettoyage `mestre-events`', async () => {
  const db = createMockDb(seededData);

  await assert.rejects(
    () => handleManageMestriaPedagogy({
      db,
      request: { auth: { uid: 'sas_student' }, data: { action: 'member_request_revision', groupId: 'asso_a', pieceId: 'p1', requested: true } }
    }),
    (err) => err?.code === 'permission-denied'
  );

  const memRev = await handleManageMestriaPedagogy({
    db,
    request: {
      auth: { uid: 'active_student' },
      data: { action: 'member_request_revision', groupId: 'asso_a', pieceId: 'p1', pieceTitle: 'Luanda', requested: true, notifyNotepad: true }
    }
  });
  assert.equal(memRev.ok, true);
  assert.equal(db.store.get('users/active_student/parcours').get('asso_a').revisionsDemandees.p1, true);
  assert.ok(db.store.get('associations/asso_a/blocNotes').has('rev_active_student_p1'));

  assert.equal(isBlockedByOnboardingSas(seededData.users.sas_student), true);
  assert.equal(isBlockedByOnboardingSas(seededData.users.active_student), false);
  assert.equal(
    canAccessPedagogyPoleClient({
      profileData: seededData.users.pedago_badge,
      permissionsMatrice: seededData.associations.asso_a.permissionsMatrice,
      tagsDisponibles: seededData.associations.asso_a.tagsDisponibles,
      targetGroupId: 'asso_a'
    }),
    true
  );
  assert.equal(
    canAccessMestrePoleClient({
      profileData: seededData.users.pedago_badge,
      permissionsMatrice: seededData.associations.asso_a.permissionsMatrice,
      tagsDisponibles: seededData.associations.asso_a.tagsDisponibles,
      targetGroupId: 'asso_a'
    }),
    false
  );
  assert.equal(Object.prototype.hasOwnProperty.call(TAB_TO_POLE_MAP, 'mestre-events'), false);

  const monParcoursSrc = fs.readFileSync(path.join(ROOT, 'src/components/pedagogy/MonParcours.jsx'), 'utf8');
  assert.ok(monParcoursSrc.includes('isBlockedByOnboardingSas'));
});

// ---------------------------------------------------------------------------
// 3. Audit statique 22/22 des gardes `uid || isDemoMode()` du Lot 7
// ---------------------------------------------------------------------------
await test('3.1 Audit statique 22/22 : 100 % des fichiers d\'écoute du Lot 7 protégés par `uid || isDemoMode()`', () => {
  const lot7GuardedFiles = [
    // 4 fichiers Lot 7.1-B
    'src/components/SystemAdminPanel.jsx',
    'src/components/TagManager.jsx',
    'src/hooks/useAssociationMembers.js',
    'src/hooks/usePendingMembersNotification.js',
    // 18 fichiers Lot 7.2
    'src/components/mestre/MestreMotMestre.jsx',
    'src/components/mestre/MestrePedagogyNotepad.jsx',
    'src/components/pedagogy/MestreSignalsManager.jsx',
    'src/components/pedagogy/MonParcours.jsx',
    'src/components/pedagogy/NextRehearsalAisanceBanner.jsx',
    'src/components/pedagogy/QcmSignaux.jsx',
    'src/hooks/useMestrePedagogyData.js',
    'src/hooks/useMestreDefisConfigData.js',
    'src/hooks/useRepertoireCatalog.js',
    'src/components/Trombinoscope.jsx',
    'src/components/AdminExport.jsx',
    'src/components/mestre/MestreOrientationCasting.jsx',
    'src/components/mestre/MestreCustomCategories.jsx',
    'src/components/mestre/RepertoirePieceModal.jsx',
    'src/components/mestre/ProgramPieceModal.jsx',
    'src/hooks/useCarnetAisanceData.js',
    'src/components/pedagogy/AutoEvalQuiz.jsx',
    'src/components/student/AutoEvalQuizContainer.jsx'
  ];
  assert.equal(lot7GuardedFiles.length, 22);
  for (const rel of lot7GuardedFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes('auth?.currentUser?.uid'), `Garde auth?.currentUser?.uid absente dans ${rel}`);
    assert.ok(src.includes('isDemoMode()'), `Garde isDemoMode() absente dans ${rel}`);
  }
});

// ---------------------------------------------------------------------------
// 4. Multi-Univers Trombinoscope (`batucada` vs `maracatu`) & Profil/Casting
// ---------------------------------------------------------------------------
await test('4.1 Trombinoscope Batucada (Surdo, Repinique, Tamborim) : vraies sections, 0 faux En orientation, 0 Alfaia/Sementes fantôme', () => {
  const batucadaInstruments = ['Surdo', 'Repinique', 'Tamborim', 'Caixa', 'Chocalho', 'Agogô'];
  const sections = buildTrombinoscopePupitres({
    universeId: 'batucada',
    instrumentsDisponibles: batucadaInstruments,
    hasDanceSection: false
  });
  const ids = sections.map((s) => s.id);
  assert.ok(ids.includes('surdo'));
  assert.ok(ids.includes('repinique'));
  assert.ok(ids.includes('tamborim'));
  assert.equal(ids.includes('alfaias'), false);
  assert.equal(ids.includes('sementes'), false);

  const members = [
    { id: 'b1', prenom: 'Lucas', instrumentPrincipal: 'Surdo', statutActuel: 'active' },
    { id: 'b2', prenom: 'Clara', instrumentPrincipal: 'Repinique', statutActuel: 'active' },
    { id: 'b3', prenom: 'Nora', instrumentPrincipal: 'Tamborim', statutActuel: 'active' }
  ];
  const dist = distributeTrombinoscopeMembers(members, {
    universeId: 'batucada',
    instrumentsDisponibles: batucadaInstruments,
    hasDanceSection: false
  });
  assert.equal(dist.regularByPupitre.surdo.length, 1);
  assert.equal(dist.regularByPupitre.repinique.length, 1);
  assert.equal(dist.regularByPupitre.tamborim.length, 1);
  assert.equal(dist.regularByPupitre['en-orientation'].length, 0);
  assert.equal(dist.regularByPupitre.alfaias, undefined);
  assert.equal(dist.regularByPupitre.sementes, undefined);
});

await test('4.2 Trombinoscope Maracatu (Samambaia) : préservation 100 % Mestria, Alfaias, Caixas, Gonguê, Sementes (Agbê) & Danse', () => {
  const members = [
    { id: 'm0', prenom: 'Mestre', role: 'mestre', statutActuel: 'active' },
    { id: 'm1', prenom: 'Paul', instrumentPrincipal: 'Alfaia', statutActuel: 'active' },
    { id: 'm2', prenom: 'Julie', instrumentPrincipal: 'Caixa', statutActuel: 'active' },
    { id: 'm3', prenom: 'Théo', instrumentPrincipal: 'Gonguê', statutActuel: 'active' },
    { id: 'm4', prenom: 'Lina', instrumentPrincipal: 'Agbê', statutActuel: 'active' },
    { id: 'm5', prenom: 'Ana', pratiquePercussion: false, pratiqueDanse: true, instrumentPrincipal: '', statutActuel: 'active' }
  ];
  const dist = distributeTrombinoscopeMembers(members, { universeId: 'maracatu', hasDanceSection: true });
  assert.equal(dist.regularByPupitre.mestre.length, 1);
  assert.equal(dist.regularByPupitre.alfaias.length, 1);
  assert.equal(dist.regularByPupitre.caixas.length, 1);
  assert.equal(dist.regularByPupitre.gongue.length, 1);
  assert.equal(dist.regularByPupitre.sementes.length, 1);
  assert.equal(dist.regularByPupitre.danse.length, 1);
  assert.equal(resolveMemberPrimaryPupitre(members[4], true), 'sementes');
});

// ---------------------------------------------------------------------------
// 5. Mode Démo sans réseau & Parité 1:1 `fr.js` <-> `pt.js`
// ---------------------------------------------------------------------------
await test('5.1 Exécution Mode Démo `manageMestriaPedagogy` via `functionsDemoAdapter` et parité 1:1 fr.js <-> pt.js', () => {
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
    setDemoDoc('mestre_signals', 'demo_foreign_sig', { id: 'demo_foreign_sig', groupId: 'autre_asso', name: 'Étranger' });

    const created = simulateDemoCallable('manageMestriaPedagogy', {
      action: 'save_mestre_signal',
      groupId: demoGroup,
      signalData: { name: 'Appel Démo', type: 'visuel' }
    });
    assert.equal(created.ok, true);
    assert.equal(created.demo, true);
    assert.equal(getDemoDoc('mestre_signals', created.id).groupId, demoGroup);

    assert.throws(
      () => simulateDemoCallable('manageMestriaPedagogy', {
        action: 'delete_mestre_signal',
        groupId: demoGroup,
        signalId: 'demo_foreign_sig'
      }),
      (err) => err?.code === 'permission-denied'
    );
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

console.log(`\n🏆 Lot 7.2 : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
