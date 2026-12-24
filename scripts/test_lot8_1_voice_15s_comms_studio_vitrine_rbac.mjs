/**
 * Suite de tests de certification du Lot 8.1 :
 * 1. Dictée vocale continue + coupe-circuit de silence à 15 s (horloge simulée, auto-relance,
 *    réarmement, visibilitychange, déduplication Chrome Android, non-démontage menu `+`).
 * 2. Callable RBAC `manageCommsStudioVitrine` + `ReunionManager` (Forum, Varal par pôle,
 *    Studio, Vitrine, listes blanches, BFS inheritsFrom, cross-tenant, sas isNew).
 * 3. Gardes `uid || isDemoMode()` sur les 11 modules privés, verrous sas `isNew`,
 *    et préservation 100 % anonyme des 6 modules publics de Mostrador.
 * 4. Simulateur Mode Démo hors-ligne & parité stricte 1:1 `fr.js` <-> `pt.js`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

import {
  SILENCE_TIMEOUT_MS,
  AUTO_RESTART_DELAY_MS,
  normalizeSpeechLang,
  appendSpokenSegment,
  createContinuousSpeechController
} from '../src/utils/speechSilenceWatchdog.js';
import {
  initDemoSession,
  exitDemoMode,
  setDemoDoc,
  updateDemoDoc
} from '../src/demo/demoManager.js';
import { simulateDemoCallable } from '../src/demo/functionsDemoAdapter.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { handleManageCommsStudioVitrine } = require('../functions/helpers/commsStudioVitrineCallableHelper.js');
const { canCallerManageAgendaEvent } = require('../functions/helpers/agendaEventPolicyHelper.js');

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** Fabrique une horloge virtuelle déterministe pour tester le watchdog 15 s sans attente réelle. */
function createVirtualClock(startMs = 100000) {
  let current = startMs;
  let nextId = 1;
  const timers = new Map();

  const setTimer = (fn, ms) => {
    const id = nextId++;
    timers.set(id, { fn, runAt: current + Math.max(0, ms) });
    return id;
  };
  const clearTimer = (id) => {
    timers.delete(id);
  };
  const advance = (ms) => {
    const target = current + ms;
    while (true) {
      let earliestId = null;
      let earliestAt = Infinity;
      for (const [id, entry] of timers.entries()) {
        if (entry.runAt <= target && entry.runAt < earliestAt) {
          earliestAt = entry.runAt;
          earliestId = id;
        }
      }
      if (earliestId === null) break;
      const entry = timers.get(earliestId);
      timers.delete(earliestId);
      current = entry.runAt;
      entry.fn();
    }
    current = target;
  };
  return { now: () => current, setTimer, clearTimer, advance, pendingCount: () => timers.size };
}

/** Fabrique un faux document DOM pour tester `visibilitychange`. */
function createMockDocument() {
  const listeners = new Map();
  const doc = {
    visibilityState: 'visible',
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    setVisibility(nextState) {
      doc.visibilityState = nextState;
      for (const fn of listeners.get('visibilitychange') || []) fn();
    }
  };
  return doc;
}

/** Fabrique une base Firestore en mémoire compatible Admin SDK v14 pour tester la callable serveur. */
function createInMemoryDb(seed = {}) {
  const store = new Map();
  for (const [col, docs] of Object.entries(seed)) {
    const colMap = new Map();
    for (const [id, data] of Object.entries(docs)) {
      colMap.set(id, structuredClone(data));
    }
    store.set(col, colMap);
  }
  const ensureCol = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  };
  let autoId = 1;

  const makeDocRef = (colPath, id) => ({
    id,
    path: `${colPath}/${id}`,
    async get() {
      const m = ensureCol(colPath);
      const val = m.get(id);
      return { exists: val !== undefined, id, data: () => (val ? structuredClone(val) : undefined) };
    },
    async set(data, opts = {}) {
      const m = ensureCol(colPath);
      const prev = opts.merge && m.has(id) ? m.get(id) : {};
      const next = { ...prev };
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === 'object' && v.constructor?.name === 'DeleteTransform') delete next[k];
        else next[k] = structuredClone(v);
      }
      m.set(id, next);
    },
    async update(data) {
      const m = ensureCol(colPath);
      const prev = m.get(id) || {};
      m.set(id, { ...prev, ...structuredClone(data) });
    },
    async delete() {
      ensureCol(colPath).delete(id);
    },
    collection(subCol) {
      return makeColRef(`${colPath}/${id}/${subCol}`);
    }
  });

  const makeQuery = (colPath, filters = []) => ({
    where(field, op, value) {
      return makeQuery(colPath, [...filters, { field, op, value }]);
    },
    async get() {
      const m = ensureCol(colPath);
      const docs = [];
      for (const [id, data] of m.entries()) {
        const ok = filters.every((f) => f.op === '==' && data[f.field] === f.value);
        if (ok) docs.push({ id, ref: makeDocRef(colPath, id), data: () => structuredClone(data) });
      }
      return { empty: docs.length === 0, size: docs.length, docs, forEach: (cb) => docs.forEach(cb) };
    }
  });

  const makeColRef = (colPath) => ({
    doc(id) {
      return makeDocRef(colPath, id);
    },
    async add(data) {
      const id = `auto_${autoId++}`;
      ensureCol(colPath).set(id, structuredClone(data));
      return makeDocRef(colPath, id);
    },
    where(field, op, value) {
      return makeQuery(colPath, [{ field, op, value }]);
    }
  });

  return {
    store,
    collection: (name) => makeColRef(name),
    batch() {
      const ops = [];
      return {
        update: (ref, data) => ops.push(() => ref.update(data)),
        delete: (ref) => ops.push(() => ref.delete()),
        set: (ref, data, opts) => ops.push(() => ref.set(data, opts)),
        async commit() {
          for (const op of ops) await op();
        }
      };
    }
  };
}

async function runTests() {
  console.log('=== Lot 8.1 : Certification Dictée Continue 15 s, RBAC Comms/Studio/Vitrine & Gardes ===');

  // ---------------------------------------------------------------------------
  // 1. DICTÉE VOCALE CONTINUE & WATCHDOG 15 SECONDES
  // ---------------------------------------------------------------------------
  assert.equal(SILENCE_TIMEOUT_MS, 15000);
  assert.equal(normalizeSpeechLang(null, 'pt'), 'pt-BR');
  assert.equal(normalizeSpeechLang(null, 'fr'), 'fr-FR');
  assert.equal(normalizeSpeechLang('es-ES', 'fr'), 'es-ES');
  assert.equal(appendSpokenSegment('Bonjour', 'la troupe'), 'Bonjour la troupe');
  assert.equal(appendSpokenSegment('', 'Salut'), 'Salut');

  const clock = createVirtualClock(10000);
  const mockDoc = createMockDocument();
  const instances = [];
  const transcripts = [];
  const listeningStates = [];
  const errors = [];

  class FakeSpeechRecognition {
    constructor() {
      this.started = false;
      this.stopped = false;
      this.aborted = false;
      instances.push(this);
    }
    start() {
      this.started = true;
      this.onstart?.();
    }
    stop() {
      this.stopped = true;
      this.onend?.();
    }
    abort() {
      this.aborted = true;
      this.onend?.();
    }
  }

  const ctrl = createContinuousSpeechController({
    getCtor: () => FakeSpeechRecognition,
    lang: 'fr-FR',
    onTranscript: (txt) => transcripts.push(txt),
    onListeningChange: (v) => listeningStates.push(v),
    onError: (code) => errors.push(code),
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    doc: mockDoc
  });

  // Démarrage manuel : deadline = t0 + 15000, continuous = true, interimResults = true
  assert.equal(ctrl.start(), true);
  assert.equal(instances.length, 1);
  assert.equal(instances[0].continuous, true);
  assert.equal(instances[0].interimResults, true);
  assert.equal(ctrl.isListening(), true);
  assert.equal(ctrl.getSilenceDeadline(), 25000);

  // À t = +4s (< 15s), le navigateur déclenche onerror('no-speech') + onend : auto-relance transparente SANS reset deadline ni isListening=false
  clock.advance(4000);
  instances[0].onerror({ error: 'no-speech' });
  instances[0].onend();
  assert.equal(ctrl.isListening(), true, 'isListening ne doit pas passer à false lors d une pause < 15s');
  assert.equal(ctrl.getSilenceDeadline(), 25000, 'La deadline ne doit PAS être réinitialisée sur auto-relance');

  clock.advance(AUTO_RESTART_DELAY_MS);
  assert.equal(instances.length, 2, 'Une nouvelle instance doit être relancée après ~150 ms');
  assert.equal(instances[1].started, true);

  // À t = +10s depuis start (14000 -> 20000), un résultat intérimaire puis final réarme la deadline à now + 15000
  clock.advance(5850); // t = 20000
  instances[1].onresult({
    resultIndex: 0,
    results: [{ isFinal: false, 0: { transcript: 'Bonjour' } }]
  });
  assert.equal(ctrl.getSilenceDeadline(), 35000, 'Un mot intérimaire doit réarmer le watchdog à +15000 ms');
  assert.equal(transcripts.length, 0, 'Un segment intérimaire ne doit pas être émis dans le texte final');

  // Segment final 1 + doublon de préfixe Chrome Android sur segment final 2
  clock.advance(2000); // t = 22000
  instances[1].onresult({
    resultIndex: 0,
    results: [{ isFinal: true, 0: { transcript: 'Bonjour tout le monde' } }]
  });
  assert.equal(ctrl.getSilenceDeadline(), 37000);
  assert.deepEqual(transcripts, ['Bonjour tout le monde']);

  instances[1].onresult({
    resultIndex: 1,
    results: [
      { isFinal: true, 0: { transcript: 'Bonjour tout le monde' } },
      { isFinal: true, 0: { transcript: 'Bonjour tout le monde comment ça va' } }
    ]
  });
  assert.deepEqual(transcripts, ['Bonjour tout le monde', 'comment ça va']);

  // Silence complet de 14 999 ms : toujours actif !
  clock.advance(14999);
  assert.equal(ctrl.isListening(), true, 'Encore actif à 14 999 ms de silence');
  // 1 ms de plus (exactement 15 000 ms de silence) : coupure automatique exacte !
  clock.advance(1);
  assert.equal(ctrl.isListening(), false, 'Doit couper exactement à 15 000 ms de silence');
  assert.equal(ctrl.wantsListening(), false);
  assert.equal(instances[1].stopped, true);

  // Coupe-circuit immédiat sur visibilityState === 'hidden'
  ctrl.start();
  assert.equal(ctrl.isListening(), true);
  mockDoc.setVisibility('hidden');
  assert.equal(ctrl.isListening(), false, 'Passage onglet en arrière-plan doit couper immédiatement le micro');

  // Coupe-circuit immédiat sur erreur fatale 'not-allowed'
  mockDoc.setVisibility('visible');
  ctrl.start();
  const lastInst = instances[instances.length - 1];
  lastInst.onerror({ error: 'not-allowed' });
  assert.equal(ctrl.isListening(), false);
  assert.ok(errors.includes('not-allowed'));

  // Vérification structurelle : menu `+` ne démonte plus VoiceDictationButton et le micro pulsant est dans la barre
  const chatPlusSrc = readSrc('src/components/forum/ChatComposerPlusMenu.jsx');
  const chatComposerSrc = readSrc('src/components/forum/PrivateChatComposer.jsx');
  const privateChatSrc = readSrc('src/components/PrivateChatView.jsx');
  const replyMobileSrc = readSrc('src/components/forum/thread/ReplyMobileToolsMenu.jsx');
  const replyBarSrc = readSrc('src/components/forum/thread/ThreadReplyBar.jsx');
  const reportSpeechSrc = readSrc('src/utils/eventReportSpeechHelper.js');

  assert.ok(!chatPlusSrc.includes('<VoiceDictationButton'), 'ChatComposerPlusMenu ne doit plus monter son propre VoiceDictationButton');
  assert.ok(!replyMobileSrc.includes('<VoiceDictationButton'), 'ReplyMobileToolsMenu ne doit plus monter son propre VoiceDictationButton');
  assert.ok(chatComposerSrc.includes('voiceDictation && (') && chatComposerSrc.includes('<VoiceDictationButton'), 'PrivateChatComposer doit afficher le bouton VoiceDictationButton en permanence quand voiceDictation est fourni');
  assert.ok(privateChatSrc.includes('voiceDictation.stopListening()'), 'PrivateChatView doit couper le micro à l envoi');
  assert.ok(replyBarSrc.includes('voiceDictation.isListening') && replyBarSrc.includes('voiceDictation.stopListening()'), 'ThreadReplyBar doit héberger la dictée et couper à l envoi');
  assert.ok(reportSpeechSrc.includes('createContinuousSpeechController'), 'eventReportSpeechHelper doit utiliser le moteur continu 15s');
  console.log('  ✅ 1. Dictée vocale continue, watchdog 15 s, auto-relance et 6 coupe-circuits : PASS');

  // ---------------------------------------------------------------------------
  // 2. CALLABLE RBAC `manageCommsStudioVitrine` & `ReunionManager`
  // ---------------------------------------------------------------------------
  const tagsDisponibles = [
    { id: 'tag_comm_parent', nomM: 'Studio Parent', nomF: 'Studio Parent' },
    { id: 'tag_comm_child', nomM: 'Photo Junior', nomF: 'Photo Junior', inheritsFrom: ['tag_comm_parent'] },
    { id: 'tag_vitrine', nomM: 'Webmaster Vitrine', nomF: 'Webmaster Vitrine' },
    { id: 'tag_lutherie', nomM: 'Atelier Lutherie', nomF: 'Atelier Lutherie' },
    { id: 'tag_costumerie', nomM: 'Atelier Costumerie', nomF: 'Atelier Costumerie' },
    { id: 'tag_pedagogie', nomM: 'Référent Pédagogie', nomF: 'Référente Pédagogie' },
    { id: 'tag_forum_mod', nomM: 'Animateur Forum', nomF: 'Animatrice Forum' },
    { id: 'tag_gov', nomM: 'Délégué Gouvernance', nomF: 'Déléguée Gouvernance' }
  ];

  const db = createInMemoryDb({
    associations: {
      grp_a: {
        tagsDisponibles,
        permissionsMatrice: {
          studio: ['tag_comm_parent'],
          vitrine: ['tag_vitrine'],
          lutherie: ['tag_lutherie'],
          costumerie: ['tag_costumerie'],
          pedagogie: ['tag_pedagogie'],
          forum: ['tag_forum_mod'],
          gouvernance: ['tag_gov']
        }
      },
      grp_b: { tagsDisponibles: [], permissionsMatrice: {} }
    },
    users: {
      u_studio_inherited: { groupId: 'grp_a', role: 'membre', statut: 'actif', tags: ['tag_comm_child'] },
      u_vitrine: { groupId: 'grp_a', role: 'membre', statut: 'actif', tags: ['tag_vitrine'] },
      u_lutherie: { groupId: 'grp_a', role: 'membre', statut: 'actif', tags: ['tag_lutherie'] },
      u_costumerie: { groupId: 'grp_a', role: 'membre', statut: 'actif', tags: ['tag_costumerie'] },
      u_pedagogie: { groupId: 'grp_a', role: 'membre', statut: 'actif', tags: ['tag_pedagogie'] },
      u_forum_mod: { groupId: 'grp_a', role: 'membre', statut: 'actif', tags: ['tag_forum_mod'] },
      u_member_plain: { groupId: 'grp_a', role: 'membre', statut: 'actif', tags: [] },
      u_sas_new: { groupId: 'grp_a', role: 'admin', isNew: true, onboardingCompleted: false, tags: ['tag_comm_parent'] },
      u_other_group: { groupId: 'grp_b', role: 'admin', statut: 'actif', tags: ['tag_comm_parent'] }
    },
    forum_channels: {
      ch_general_a: { groupId: 'grp_a', name: 'Général', order: 0 },
      ch_other_b: { groupId: 'grp_b', name: 'Salon B', order: 1 }
    },
    documents: {
      doc_b: { groupId: 'grp_b', titre: 'Doc B', type: 'fabrication', thematiqueFabrication: 'lutherie' }
    }
  });

  const callServer = (uid, data) => handleManageCommsStudioVitrine({ db, request: { auth: uid ? { uid } : null, data } });

  // 2.1 Studio délégué via BFS inheritsFrom
  const studioOk = await callServer('u_studio_inherited', {
    action: 'save_studio_settings',
    groupId: 'grp_a',
    assocPatch: { studioSocialTags: ['#Maracatu'], studioLexique: ['baque'] }
  });
  assert.equal(studioOk.ok, true);

  // Rejet champ hors liste blanche sur Studio
  await assert.rejects(
    () => callServer('u_studio_inherited', {
      action: 'save_studio_settings',
      groupId: 'grp_a',
      assocPatch: { permissionsMatrice: { admin: ['hacker'] } }
    }),
    (err) => err?.code === 'permission-denied'
  );

  // Rejet Studio sur périmètre Vitrine
  await assert.rejects(
    () => callServer('u_studio_inherited', {
      action: 'save_vitrine_settings',
      groupId: 'grp_a',
      assocPatch: { seoTitle: 'Pirate' }
    }),
    (err) => err?.code === 'permission-denied'
  );

  // 2.2 Vitrine délégué OK + rejet hors liste blanche
  const vitrineOk = await callServer('u_vitrine', {
    action: 'save_vitrine_settings',
    groupId: 'grp_a',
    assocPatch: { seoTitle: 'Vitrine Officielle', publicTheme: { isPublished: true, brevoApiKey: 'secret-must-strip' } }
  });
  assert.equal(vitrineOk.ok, true);
  assert.equal(db.store.get('associations').get('grp_a').publicTheme.brevoApiKey, undefined, 'brevoApiKey doit être retirée de publicTheme');

  await assert.rejects(
    () => callServer('u_vitrine', {
      action: 'save_vitrine_settings',
      groupId: 'grp_a',
      assocPatch: { iban: 'FR761234' }
    }),
    (err) => err?.code === 'permission-denied'
  );

  // 2.3 Varal par pôle strict : lutherie / costumerie / pedagogie
  const luthDoc = await callServer('u_lutherie', {
    action: 'save_varal_document',
    groupId: 'grp_a',
    docData: { titre: 'Tuto Alfaia', type: 'fabrication', categoryId: 'TutosFabrication', thematiqueFabrication: 'lutherie' }
  });
  assert.equal(luthDoc.ok, true);

  // Lutherie ne peut PAS créer un document Culture (pôle pedagogie) ni Costumerie
  await assert.rejects(
    () => callServer('u_lutherie', {
      action: 'save_varal_document',
      groupId: 'grp_a',
      docData: { titre: 'Fiche Culture', type: 'culture_fiche', categoryId: 'Culture' }
    }),
    (err) => err?.code === 'permission-denied'
  );

  const costDoc = await callServer('u_costumerie', {
    action: 'save_varal_document',
    groupId: 'grp_a',
    docData: { titre: 'Patron Jupe', type: 'fabrication', categoryId: 'TutosFabrication', thematiqueFabrication: 'costumerie' }
  });
  assert.equal(costDoc.ok, true);

  const pedDoc = await callServer('u_pedagogie', {
    action: 'save_varal_document',
    groupId: 'grp_a',
    docData: { titre: 'Toada X', type: 'song', categoryId: 'Toadas' }
  });
  assert.equal(pedDoc.ok, true);

  // 2.4 Salons Porte-Voix : modérateur / délégué forum
  const chCreated = await callServer('u_forum_mod', {
    action: 'save_forum_channel',
    groupId: 'grp_a',
    channelData: { name: 'Répétitions', readRoles: ['all'], writeRoles: ['all'], order: 2 }
  });
  assert.equal(chCreated.ok, true);
  const chReordered = await callServer('u_forum_mod', {
    action: 'reorder_forum_channels',
    groupId: 'grp_a',
    items: [{ id: chCreated.id, order: 1 }]
  });
  assert.equal(chReordered.ok, true);
  const chDeleted = await callServer('u_forum_mod', {
    action: 'delete_forum_channel',
    groupId: 'grp_a',
    channelId: chCreated.id
  });
  assert.equal(chDeleted.ok, true);

  // Refus suppression salon Général
  await assert.rejects(
    () => callServer('u_forum_mod', { action: 'delete_forum_channel', groupId: 'grp_a', channelId: 'ch_general_a' }),
    (err) => err?.code === 'failed-precondition'
  );

  // 2.5 Rejets cross-tenant, compte sas isNew et membre sans droit
  await assert.rejects(
    () => callServer('u_other_group', {
      action: 'save_studio_settings',
      groupId: 'grp_a',
      assocPatch: { studioLexique: ['hack'] }
    }),
    (err) => err?.code === 'permission-denied'
  );
  await assert.rejects(
    () => callServer('u_sas_new', {
      action: 'save_studio_settings',
      groupId: 'grp_a',
      assocPatch: { studioLexique: ['sas'] }
    }),
    (err) => err?.code === 'permission-denied'
  );
  await assert.rejects(
    () => callServer('u_member_plain', {
      action: 'save_forum_channel',
      groupId: 'grp_a',
      channelData: { name: 'Interdit' }
    }),
    (err) => err?.code === 'permission-denied'
  );

  // 2.6 Délégué 'gouvernance' sur manageAgendaEvent : autorisé uniquement sur type === 'reunion'
  const govCaller = { groupId: 'grp_a', role: 'membre', statut: 'actif', tags: ['tag_gov'] };
  const assocA = db.store.get('associations').get('grp_a');
  assert.equal(
    canCallerManageAgendaEvent({
      callerData: govCaller,
      assocData: assocA,
      eventGroupId: 'grp_a',
      nextType: 'reunion',
      action: 'create_event'
    }).allowed,
    true,
    'Délégué gouvernance doit pouvoir créer une réunion'
  );
  assert.equal(
    canCallerManageAgendaEvent({
      callerData: govCaller,
      assocData: assocA,
      eventGroupId: 'grp_a',
      nextType: 'prestation',
      action: 'create_event'
    }).allowed,
    false,
    'Délégué gouvernance ne doit PAS pouvoir créer une prestation'
  );

  const reunionMgrSrc = readSrc('src/components/ReunionManager.jsx');
  const reunionSvcSrc = readSrc('src/utils/reunionCreationService.js');
  assert.ok(reunionMgrSrc.includes('canManageReunions(profileData, permissionsMatrice'), 'ReunionManager doit passer le vrai permissionsMatrice');
  assert.ok(reunionSvcSrc.includes('createAgendaEvent') && reunionSvcSrc.includes('batchCreateAgendaEvents'), 'ReunionManager doit passer par manageAgendaEvent');
  console.log('  ✅ 2. Callable RBAC manageCommsStudioVitrine + ReunionManager : PASS');

  // ---------------------------------------------------------------------------
  // 3. GARDES UID PRIVÉES, VERROUS SAS & PRÉSERVATION MOSTRADOR PUBLIC ANONYME
  // ---------------------------------------------------------------------------
  const studioSocialSrc = readSrc('src/components/StudioSocial.jsx');
  assert.ok(studioSocialSrc.includes('useStudioSocialData'), 'StudioSocial doit déléguer ses écoutes temps réel à useStudioSocialData');
  assert.ok(!studioSocialSrc.includes('onSnapshot('), 'StudioSocial ne doit plus contenir d appel onSnapshot( direct');

  const privateGuardFiles = [
    'src/hooks/useVaralData.js',
    'src/hooks/useStudioSocialData.js',
    'src/components/studio/StudioEventsManager.jsx',
    'src/components/studio/StudioEventsMediaTable.jsx',
    'src/components/studio/StudioLexiqueManager.jsx',
    'src/hooks/useNewsletterData.js',
    'src/components/WidgetForum.jsx',
    'src/components/Forum.jsx',
    'src/components/ForumChannelsManager.jsx',
    'src/components/ReunionManager.jsx',
    'src/hooks/useDancadorData.js'
  ];
  for (const rel of privateGuardFiles) {
    const src = readSrc(rel);
    const hasUidGuard = src.includes('auth?.currentUser?.uid') || src.includes('user?.uid');
    assert.ok(src.includes('isDemoMode()') && hasUidGuard, `Garde uid || isDemoMode() manquante dans ${rel}`);
  }

  const sasGuardFiles = [
    'src/components/Forum.jsx',
    'src/components/forum/thread/ThreadReplyBar.jsx',
    'src/components/forum/WidgetZapPanel.jsx',
    'src/hooks/usePoll.js',
    'src/components/PrivateChatView.jsx',
    'src/components/DocumentUploadForm.jsx',
    'src/hooks/useDancadorData.js'
  ];
  for (const rel of sasGuardFiles) {
    const src = readSrc(rel);
    assert.ok(src.includes('isBlockedByOnboardingSas'), `Garde anti-sas isBlockedByOnboardingSas manquante dans ${rel}`);
  }

  // Vérification stricte : AUCUN verrou user?.uid bloquant sur les 6 modules publics Mostrador
  const mostradorPublicFiles = [
    'src/hooks/usePublicTheme.js',
    'src/hooks/usePublicEvents.js',
    'src/components/public/PublicNewsletterForm.jsx',
    'src/components/public/volunteers/PublicVolunteerCallPage.jsx',
    'src/components/public/PublicBookingModal.jsx'
  ];
  for (const rel of mostradorPublicFiles) {
    const src = readSrc(rel);
    assert.ok(!/if\s*\([^)]*!.*(?:user\?\.uid|auth\?\.currentUser\?\.uid)/.test(src), `Verrou auth bloquant interdit sur module public Mostrador : ${rel}`);
  }
  const publicHomeSrc = readSrc('src/components/PublicHome.jsx');
  assert.ok(publicHomeSrc.includes('vitrineViews: increment(1)'), 'PublicHome doit conserver le compteur anonyme vitrineViews');
  assert.ok(!/if\s*\([^)]*!.*user\?\.uid[^)]*\)[^{]*vitrineViews/s.test(publicHomeSrc), 'vitrineViews ne doit jamais exiger user?.uid');
  console.log('  ✅ 3. 11 gardes uid privées, 7 verrous sas isNew & 6 modules Mostrador 100 % anonymes : PASS');

  // ---------------------------------------------------------------------------
  // 4. MODE DÉMO SANS RÉSEAU & PARITÉ STRICTE 1:1 FR <-> PT-BR
  // ---------------------------------------------------------------------------
  const memStorage = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
    setItem: (k, v) => memStorage.set(k, String(v)),
    removeItem: (k) => memStorage.delete(k)
  };
  globalThis.window = { dispatchEvent: () => {}, location: { href: '' } };
  globalThis.CustomEvent = class CustomEvent { constructor(name, init) { this.type = name; this.detail = init?.detail; } };
  initDemoSession();
  try {
    const demoGroupId = 'maracatu-na-chuva';
    setDemoDoc('associations', demoGroupId, { permissionsMatrice: {}, tagsDisponibles: [] }, { merge: true });
    const demoStudio = simulateDemoCallable('manageCommsStudioVitrine', {
      action: 'save_studio_settings',
      groupId: demoGroupId,
      assocPatch: { studioSocialTags: ['#DemoMaracatu'] }
    });
    assert.equal(demoStudio.ok, true);
    assert.equal(demoStudio.demo, true);

    assert.throws(
      () => simulateDemoCallable('manageCommsStudioVitrine', {
        action: 'save_vitrine_settings',
        groupId: demoGroupId,
        assocPatch: { permissionsMatrice: {} }
      }),
      (err) => err?.code === 'permission-denied'
    );

    updateDemoDoc('users', 'demo_mestre_nachuva', { isNew: true, onboardingCompleted: false, isSystemAdmin: false });
    assert.throws(
      () => simulateDemoCallable('manageCommsStudioVitrine', {
        action: 'save_studio_settings',
        groupId: demoGroupId,
        assocPatch: { studioLexique: ['sas'] }
      }),
      (err) => err?.code === 'permission-denied'
    );
  } finally {
    exitDemoMode();
  }

  // Parité stricte 1:1 FR <-> PT-BR sur toutes les clés ajoutées
  assert.ok(fr.voiceDictation && pt.voiceDictation, 'Section voiceDictation requise dans fr.js et pt.js');
  const frVoiceKeys = Object.keys(fr.voiceDictation).sort();
  const ptVoiceKeys = Object.keys(pt.voiceDictation).sort();
  assert.deepEqual(frVoiceKeys, ptVoiceKeys, 'Parité stricte 1:1 voiceDictation FR <-> PT-BR');
  for (const k of frVoiceKeys) {
    assert.ok(String(fr.voiceDictation[k] || '').trim().length > 0, `fr.voiceDictation.${k} vide`);
    assert.ok(String(pt.voiceDictation[k] || '').trim().length > 0, `pt.voiceDictation.${k} vide`);
  }
  assert.ok(String(fr.onboarding?.sasWriteBlocked || '').trim().length > 0, 'fr.onboarding.sasWriteBlocked requis');
  assert.ok(String(pt.onboarding?.sasWriteBlocked || '').trim().length > 0, 'pt.onboarding.sasWriteBlocked requis');
  console.log('  ✅ 4. Mode Démo hors-ligne & parité stricte 1:1 FR <-> PT-BR : PASS');
  console.log('🎉 LOT 8.1 — TOUS LES TESTS SONT AU VERT !');
}

runTests().catch((err) => {
  console.error('❌ Échec test Lot 8.1 :', err);
  process.exit(1);
});
