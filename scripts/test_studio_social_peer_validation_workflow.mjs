import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { filterPendingStudioValidationsForProfile } from '../src/utils/studioValidationFilterUtils.js';
import { initDemoSession, getDemoDoc, setDemoDoc, switchDemoPersona } from '../src/demo/demoManager.js';
import { simulateDemoCommsStudioVitrine } from '../src/demo/demoCommsStudioVitrineSimulator.js';
import { fr as frLocale } from '../src/locales/fr.js';
import { pt as ptLocale } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { handleManageCommsStudioVitrine } = require('../functions/helpers/commsStudioVitrineCallableHelper');
const { autoValidateStudioPublications } = require('../functions/helpers/studioValidationAutoCronHelper');
const { resolveEligibleValidators } = require('../functions/helpers/studioValidationPolicyHelper');

/**
 * Suite de tests automatisés — Passe 2 : Circuit de Validation Pair-à-Pair Studio Social.
 */

function createInMemoryDb(seed = {}) {
  const store = new Map();
  let seq = 1;
  const setAt = (fullPath, data) => store.set(fullPath, JSON.parse(JSON.stringify(data)));
  for (const [col, docs] of Object.entries(seed)) {
    for (const [id, data] of Object.entries(docs)) setAt(`${col}/${id}`, data);
  }

  const makeDocRef = (colPath, id) => {
    const fullPath = `${colPath}/${id}`;
    return {
      id,
      path: fullPath,
      async get() {
        const val = store.get(fullPath);
        return { exists: val !== undefined, id, ref: this, data: () => (val ? JSON.parse(JSON.stringify(val)) : undefined) };
      },
      async set(data, opts = {}) {
        const prev = opts.merge && store.has(fullPath) ? store.get(fullPath) : {};
        setAt(fullPath, { ...prev, ...data });
      },
      async update(updates) {
        const prev = store.get(fullPath) || {};
        setAt(fullPath, { ...prev, ...updates });
      },
      collection(subName) {
        return makeColRef(`${fullPath}/${subName}`);
      }
    };
  };

  const makeQuery = (colPath, filters = []) => ({
    where(field, op, value) {
      return makeQuery(colPath, [...filters, { field, op, value }]);
    },
    async get() {
      const prefix = `${colPath}/`;
      const docs = [];
      for (const [fullPath, data] of store.entries()) {
        if (!fullPath.startsWith(prefix)) continue;
        const rest = fullPath.slice(prefix.length);
        if (rest.includes('/')) continue;
        const match = filters.every(({ field, op, value }) => {
          const v = data[field];
          if (op === '==') return v === value;
          if (op === 'in') return Array.isArray(value) && value.includes(v);
          return false;
        });
        if (match) {
          const ref = makeDocRef(colPath, rest);
          docs.push({ id: rest, ref, data: () => JSON.parse(JSON.stringify(data)) });
        }
      }
      return { empty: docs.length === 0, docs, forEach: (cb) => docs.forEach(cb) };
    }
  });

  const makeColRef = (colPath) => ({
    doc(id) { return makeDocRef(colPath, id); },
    async add(data) {
      const id = `doc_${seq++}`;
      setAt(`${colPath}/${id}`, data);
      return makeDocRef(colPath, id);
    },
    where(field, op, value) { return makeQuery(colPath, [{ field, op, value }]); }
  });

  return { store, collection: (name) => makeColRef(name) };
}

const GROUP_ID = 'troupe_baque';
const TAGS_CATALOG = [
  { id: 'communiquant', nomM: 'Communiquant', nomF: 'Communicante', inheritsFrom: [] },
  { id: 'referent_com', nomM: 'Référent Com', nomF: 'Référente Com', inheritsFrom: ['communiquant'] },
  { id: 'bureau', nomM: 'Bureau', nomF: 'Bureau', inheritsFrom: [] }
];

// 1. Résolution H/F + inheritsFrom, exclusion stricte Mestre/CA/archivés/sas
{
  const members = [
    { id: 'u_hom', prenom: 'Léo', nom: 'Silva', groupId: GROUP_ID, role: 'membre', tags: ['Communiquant'] },
    { id: 'u_fem', prenom: 'Ana', nom: 'Costa', groupId: GROUP_ID, role: 'membre', tags: ['Communicante'] },
    { id: 'u_child', prenom: 'Inès', nom: 'Dias', groupId: GROUP_ID, role: 'membre', tags: ['Référente Com'] },
    { id: 'u_mestre', prenom: 'Mestre', nom: 'João', groupId: GROUP_ID, role: 'mestre', tags: [] },
    { id: 'u_ca', prenom: 'Paul', nom: 'CA', groupId: GROUP_ID, role: 'membre', tags: ['CA', 'Bureau'] },
    { id: 'u_sas', prenom: 'Nouveau', nom: 'Sas', groupId: GROUP_ID, role: 'membre', isNew: true, tags: ['Communiquant'] },
    { id: 'u_arch', prenom: 'Ancien', nom: 'Arch', groupId: GROUP_ID, role: 'membre', statutActuel: 'archived', tags: ['Communiquant'] }
  ];
  const { eligibleValidatorIds } = resolveEligibleValidators(members, ['communiquant'], TAGS_CATALOG);
  assert.deepEqual(eligibleValidatorIds.sort(), ['u_child', 'u_fem', 'u_hom'], 'Seuls les porteurs explicites actifs H/F et enfants inheritsFrom doivent être éligibles.');
}

// 2. Scénario complet backend (config + sync matrice + ouverture salon + unanimité + 1er accord + forçage + retouche + anti-doublon + auto-validation)
{
  const db = createInMemoryDb({
    associations: {
      [GROUP_ID]: {
        nom: 'Troupe Baque',
        tagsDisponibles: TAGS_CATALOG,
        permissionsMatrice: { agenda: ['bureau'] }
      }
    },
    forum_channels: {
      ch_bureau: { groupId: GROUP_ID, name: 'Bureau', readRoles: ['bureau'], writeRoles: ['bureau'] },
      ch_com_priv: { groupId: GROUP_ID, name: 'Atelier Com', readRoles: ['bureau'], writeRoles: ['bureau'] }
    },
    users: {
      u_mestre: { groupId: GROUP_ID, prenom: 'Mestre', nom: 'João', role: 'mestre', tags: [] },
      u_ca: { groupId: GROUP_ID, prenom: 'Claire', nom: 'CA', role: 'membre', tags: ['CA'] },
      u_author: { groupId: GROUP_ID, prenom: 'Léo', nom: 'Rédac', role: 'membre', tags: ['Communiquant'] },
      u_peer1: { groupId: GROUP_ID, prenom: 'Ana', nom: 'Pair1', role: 'membre', tags: ['Communicante'] },
      u_peer2: { groupId: GROUP_ID, prenom: 'Inès', nom: 'Pair2', role: 'membre', tags: ['Référente Com'] }
    },
    events: {
      evt_1: { groupId: GROUP_ID, titre: 'Cortejo de Juin', date: '2026-06-21' }
    }
  });

  const callAs = (uid, data) => handleManageCommsStudioVitrine({ db, request: { auth: { uid }, data } });

  // 2a. save_studio_validation_config : synchro permissionsMatrice['studio-social'] + fusion readRoles/writeRoles du salon cible
  const cfgRes = await callAs('u_mestre', {
    action: 'save_studio_validation_config',
    groupId: GROUP_ID,
    studioValidationConfig: {
      reviewerTags: ['communiquant'],
      channelId: 'ch_com_priv',
      approvalMode: 'unanimity',
      autoValidateHours: 48
    }
  });
  assert.equal(cfgRes.ok, true);
  const assocAfterCfg = db.store.get(`associations/${GROUP_ID}`);
  assert.deepEqual(assocAfterCfg.permissionsMatrice['studio-social'], ['communiquant'], 'permissionsMatrice[studio-social] doit être synchronisé.');
  const chanAfterCfg = db.store.get('forum_channels/ch_com_priv');
  assert.ok(chanAfterCfg.readRoles.includes('communiquant'), 'Le badge valideur doit être fusionné dans readRoles.');
  assert.ok(chanAfterCfg.writeRoles.includes('communiquant'), 'Le badge valideur doit être fusionné dans writeRoles.');

  // 2b. submit_studio_validation (événement lié) : accord auto de l'auteur + notifications uniquement aux coéquipiers
  const sub1 = await callAs('u_author', {
    action: 'submit_studio_validation',
    groupId: GROUP_ID,
    eventId: 'evt_1',
    titre: 'Cortejo de Juin',
    texte: 'Rendez-vous place Royale !',
    mediaUrls: ['https://cdn.example/p1.jpg']
  });
  assert.equal(sub1.ok, true);
  assert.equal(sub1.validationData.approvals.u_author?.approved, true, 'L auteur badgé doit être pré-approuvé.');
  assert.equal(sub1.validationData.approvals.u_author?.isAuthor, true);
  assert.ok(sub1.validationData.autoValidateAt, 'Un délai auto 48 h doit être planifié.');
  assert.equal(db.store.get('events/evt_1').publicationValidationThreadId, sub1.threadId);

  // Vérification notifications : u_peer1 et u_peer2 notifiés, PAS u_author ni u_mestre
  const notifKeys = Array.from(db.store.keys()).filter((k) => k.includes('/in_app_notifications/'));
  assert.ok(notifKeys.some((k) => k.startsWith('users/u_peer1/')), 'u_peer1 doit recevoir une cloche.');
  assert.ok(notifKeys.some((k) => k.startsWith('users/u_peer2/')), 'u_peer2 doit recevoir une cloche.');
  assert.ok(!notifKeys.some((k) => k.startsWith('users/u_author/')), 'L auteur ne doit pas recevoir sa propre cloche.');
  assert.ok(!notifKeys.some((k) => k.startsWith('users/u_mestre/')), 'Mestre sans badge ne doit pas être notifié.');

  // 2c. Mode Unanimité 100 % : u_peer1 valide -> reste en_attente ; u_peer2 valide -> approuvé !
  const rev1 = await callAs('u_peer1', {
    action: 'review_studio_validation',
    groupId: GROUP_ID,
    threadId: sub1.threadId,
    decision: 'approve'
  });
  assert.equal(rev1.statut, 'en_attente', 'En unanimité 100 %, 2/3 accords doit rester en attente.');
  assert.equal(rev1.approved, false);

  // Mestre sans badge ne peut pas voter "approve"
  await assert.rejects(
    () => callAs('u_mestre', { action: 'review_studio_validation', groupId: GROUP_ID, threadId: sub1.threadId, decision: 'approve' }),
    /badge/i,
    'Un Mestre sans badge ne doit pas pouvoir voter en mode pair.'
  );

  const rev2 = await callAs('u_peer2', {
    action: 'review_studio_validation',
    groupId: GROUP_ID,
    threadId: sub1.threadId,
    decision: 'approve'
  });
  assert.equal(rev2.statut, 'approuve', 'Le 3e accord complète l unanimité 100 % -> approuvé.');
  assert.equal(db.store.get('events/evt_1').statutPublication, 'approuve');
  assert.equal(db.store.get(`forum/${sub1.threadId}`).isStudioValidationPending, false);

  // 2d. Retouche stoppe le compte à rebours + re-soumission sur le MÊME fil (anti-doublon)
  const subFree = await callAs('u_author', {
    action: 'submit_studio_validation',
    groupId: GROUP_ID,
    titre: 'Post Libre Souvenir',
    texte: 'Version 1 libre',
    mediaUrls: ['https://cdn.example/free1.jpg']
  });
  const retRes = await callAs('u_peer1', {
    action: 'review_studio_validation',
    groupId: GROUP_ID,
    threadId: subFree.threadId,
    decision: 'request_retouche',
    note: 'Corriger la date svp'
  });
  assert.equal(retRes.statut, 'retouche_demandee');
  assert.equal(retRes.validationData.autoValidateAt, null, 'Demander retouche doit couper le compte à rebours.');
  assert.equal(db.store.get(`forum/${subFree.threadId}`).isStudioValidationPending, false);

  // Re-soumission du post libre avec existingThreadId -> met à jour le MÊME fil
  const subFreeV2 = await callAs('u_author', {
    action: 'submit_studio_validation',
    groupId: GROUP_ID,
    titre: 'Post Libre Souvenir',
    texte: 'Version 2 corrigée',
    mediaUrls: ['https://cdn.example/free1.jpg', 'https://cdn.example/free2.jpg'],
    existingThreadId: subFree.threadId
  });
  assert.equal(subFreeV2.threadId, subFree.threadId, 'La re-soumission en publication libre doit réutiliser le même fil.');
  assert.equal(subFreeV2.updatedExisting, true);
  assert.equal(subFreeV2.validationData.texte, 'Version 2 corrigée');

  // 2e. Forçage par l'auteur (Option B)
  const forceRes = await callAs('u_author', {
    action: 'review_studio_validation',
    groupId: GROUP_ID,
    threadId: subFree.threadId,
    decision: 'force_approve'
  });
  assert.equal(forceRes.statut, 'approuve', 'L auteur doit pouvoir forcer la validation.');
  assert.equal(forceRes.validationData.forcedBy, 'u_author');

  // 2f. Mode first_peer + auto-création du salon Validation Publications si config pointe sur #bureau verrouillé
  await callAs('u_mestre', {
    action: 'save_studio_validation_config',
    groupId: GROUP_ID,
    studioValidationConfig: { reviewerTags: ['communiquant'], channelId: '', approvalMode: 'first_peer', autoValidateHours: 24 }
  });
  const subFirst = await callAs('u_author', {
    action: 'submit_studio_validation',
    groupId: GROUP_ID,
    titre: 'Annonce Atelier',
    texte: 'Venez nombreux !',
    mediaUrls: ['https://cdn.example/a.jpg']
  });
  const createdChan = db.store.get(`forum_channels/${subFirst.channelId}`);
  assert.equal(createdChan.name, 'Validation Publications', 'Un salon dédié Validation Publications doit être auto-créé.');
  const revFirst = await callAs('u_peer1', {
    action: 'review_studio_validation',
    groupId: GROUP_ID,
    threadId: subFirst.threadId,
    decision: 'approve'
  });
  assert.equal(revFirst.statut, 'approuve', 'En mode first_peer, le 1er accord coéquipier valide immédiatement.');

  // 2g. Auto-validation à échéance dépassée via Cron batch
  const subCron = await callAs('u_author', {
    action: 'submit_studio_validation',
    groupId: GROUP_ID,
    titre: 'Post Auto Cron',
    texte: 'Auto-validation test',
    mediaUrls: ['https://cdn.example/cron.jpg']
  });
  const futureMs = Date.now() + 26 * 3600000;
  const cronReport = await autoValidateStudioPublications(db, futureMs);
  assert.equal(cronReport.validated, 1, 'Le cron doit auto-valider le sujet dont l échéance est dépassée.');
  assert.equal(db.store.get(`forum/${subCron.threadId}`).validationData.statut, 'approuve');
  assert.equal(db.store.get(`forum/${subCron.threadId}`).validationData.autoValidated, true);
}

// 3. Filtrage strict WidgetValidations (visible coéquipier badgé, masqué auteur et Mestre/CA sans badge)
{
  const assoc = { tagsDisponibles: TAGS_CATALOG, studioValidationConfig: { reviewerTags: ['communiquant'] } };
  const threads = [{
    id: 'th_1',
    isStudioValidationPending: true,
    validationData: {
      statut: 'en_attente',
      redacteurId: 'u_author',
      reviewerTags: ['communiquant'],
      approvals: { u_author: { approved: true, isAuthor: true } }
    }
  }];

  const forPeerFem = filterPendingStudioValidationsForProfile({
    threads,
    profileData: { id: 'u_fem', uid: 'u_fem', role: 'membre', statutActuel: 'active', tags: ['Communicante'] },
    associationData: assoc
  });
  assert.equal(forPeerFem.length, 1, 'Visible pour la coéquipière Communicante qui n a pas voté.');

  const forAuthor = filterPendingStudioValidationsForProfile({
    threads,
    profileData: { id: 'u_author', uid: 'u_author', role: 'membre', statutActuel: 'active', tags: ['Communiquant'] },
    associationData: assoc
  });
  assert.equal(forAuthor.length, 0, 'Masqué pour l auteur déjà pré-approuvé.');

  const forMestre = filterPendingStudioValidationsForProfile({
    threads,
    profileData: { id: 'u_mestre', uid: 'u_mestre', role: 'mestre', statutActuel: 'active', tags: [] },
    associationData: assoc
  });
  assert.equal(forMestre.length, 0, 'JAMAIS affiché pour un Mestre sans le badge configuré.');

  const forCa = filterPendingStudioValidationsForProfile({
    threads,
    profileData: { id: 'u_ca', uid: 'u_ca', role: 'membre', statutActuel: 'active', tags: ['CA', 'Bureau'] },
    associationData: assoc
  });
  assert.equal(forCa.length, 0, 'JAMAIS affiché pour le CA ou le Bureau sans le badge configuré.');
}

// 4. Smoke test Miroir Mode Démo
{
  initDemoSession();
  const mestre = switchDemoPersona('mestre').profile;
  const gId = mestre.groupId;
  setDemoDoc('associations', gId, { tagsDisponibles: TAGS_CATALOG }, { merge: true });
  const demoCfg = simulateDemoCommsStudioVitrine({
    action: 'save_studio_validation_config',
    groupId: gId,
    studioValidationConfig: { reviewerTags: ['communiquant'], channelId: '', approvalMode: 'unanimity', autoValidateHours: 48 }
  });
  assert.equal(demoCfg.ok, true);
  assert.deepEqual(getDemoDoc('associations', gId).permissionsMatrice['studio-social'], ['communiquant']);
  const demoSub = simulateDemoCommsStudioVitrine({
    action: 'submit_studio_validation',
    groupId: gId,
    titre: 'Démo Post',
    texte: 'Test Démo'
  });
  assert.equal(demoSub.ok, true);
  assert.ok(demoSub.threadId);
}

// 5. Chemins Storage, correctif recipientId, 0 alert()/window.confirm(), plafonds lignes & parité 1:1 FR === PT-BR
{
  const photoUploadSrc = fs.readFileSync(path.resolve('src/utils/studioPhotoUploadUtils.js'), 'utf8');
  assert.ok(photoUploadSrc.includes('forum_staging/studio_'), 'studioPhotoUploadUtils doit utiliser forum_staging/studio_.');
  assert.ok(!photoUploadSrc.includes('/studio_social/'), 'studioPhotoUploadUtils ne doit plus utiliser /studio_social/.');

  const valClientSrc = fs.readFileSync(path.resolve('src/utils/studioSocialValidationClient.js'), 'utf8');
  assert.ok(valClientSrc.includes('forum/studio_canvas_'), 'Canvas validation doit utiliser documents/{groupId}/forum/studio_canvas_.');
  assert.ok(!valClientSrc.includes('studio_validation/'), 'studio_validation/ interdit.');

  const pushQueueSrc = fs.readFileSync(path.resolve('src/utils/pushQueueService.js'), 'utf8');
  assert.ok(!pushQueueSrc.includes('createInAppNotification({\n      userId: recipientId'), 'createInAppNotification doit recevoir recipientId et non userId.');
  assert.ok(/createInAppNotification\(\{\s*recipientId\b/.test(pushQueueSrc), 'recipientId requis dans pushQueueService.js.');

  const newFiles = [
    'functions/helpers/studioValidationTagMatcherHelper.js',
    'functions/helpers/studioValidationPolicyHelper.js',
    'functions/helpers/studioValidationChannelHelper.js',
    'functions/helpers/studioValidationNotifHelper.js',
    'functions/helpers/studioValidationConfigActionHelper.js',
    'functions/helpers/studioValidationSubmitActionHelper.js',
    'functions/helpers/studioValidationReviewActionHelper.js',
    'functions/helpers/studioValidationActionsHelper.js',
    'functions/helpers/studioValidationAutoCronHelper.js',
    'src/utils/studioValidationPolicyUtils.js',
    'src/utils/studioValidationFilterUtils.js',
    'src/utils/studioSocialValidationClient.js',
    'src/demo/demoStudioValidationChannelHelper.js',
    'src/demo/demoStudioValidationReviewHelper.js',
    'src/demo/demoStudioValidationSimulator.js',
    'src/hooks/useStudioValidationConfig.js',
    'src/hooks/useStudioSocialTagHandlers.js',
    'src/hooks/useStudioSocialLexiqueHandlers.js',
    'src/hooks/usePendingStudioValidations.js',
    'src/hooks/useThreadValidationActions.js',
    'src/hooks/useLockBodyScroll.js',
    'src/components/studio/StudioValidationSummaryBar.jsx',
    'src/components/studio/StudioValidationChannelCreator.jsx',
    'src/components/studio/StudioValidationBadgeChannelFields.jsx',
    'src/components/studio/StudioValidationSettingsModal.jsx',
    'src/components/studio/StudioVideoLinkBox.jsx',
    'src/components/forum/thread/ThreadValidationProgressBox.jsx',
    'src/components/forum/thread/ThreadValidationActionBar.jsx',
    'src/components/forum/thread/ThreadStateFallback.jsx',
    'src/components/dashboard/StudioValidationAlertCard.jsx',
    'src/components/dashboard/SignatureValidationAlertCard.jsx'
  ];

  const modifiedFiles = [
    'src/components/StudioSocial.jsx',
    'src/components/forum/thread/ThreadValidationCard.jsx',
    'src/components/ThreadView.jsx',
    'src/components/dashboard/WidgetValidations.jsx',
    'src/components/forum/ForumThreadCard.jsx',
    'src/components/studio/StudioSocialPreview.jsx',
    'src/utils/studioPhotoUploadUtils.js',
    'src/utils/pushQueueService.js',
    'src/services/commsStudioVitrineService.js',
    'src/demo/demoCommsStudioVitrineSimulator.js'
  ];

  for (const rel of [...newFiles, ...modifiedFiles]) {
    const content = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(!/\balert\s*\(/.test(content), `alert() interdit dans ${rel}`);
    assert.ok(!/\bwindow\.confirm\s*\(/.test(content), `window.confirm() interdit dans ${rel}`);
  }

  for (const rel of newFiles) {
    const useful = countUsefulLines(fs.readFileSync(path.resolve(rel), 'utf8'));
    assert.ok(useful <= 150, `Nouveau fichier ${rel} dépasse 150 L utiles (${useful} L).`);
  }

  assert.ok(countUsefulLines(fs.readFileSync(path.resolve('src/components/forum/thread/ThreadValidationCard.jsx'), 'utf8')) <= 195);
  assert.ok(countUsefulLines(fs.readFileSync(path.resolve('src/components/StudioSocial.jsx'), 'utf8')) <= 675);
  assert.ok(countUsefulLines(fs.readFileSync(path.resolve('src/components/dashboard/WidgetValidations.jsx'), 'utf8')) <= 200);
  assert.ok(countUsefulLines(fs.readFileSync(path.resolve('src/components/forum/ForumThreadCard.jsx'), 'utf8')) <= 200);
  assert.ok(countUsefulLines(fs.readFileSync(path.resolve('src/components/ThreadView.jsx'), 'utf8')) <= 292);
  assert.ok(countUsefulLines(fs.readFileSync(path.resolve('functions/index.js'), 'utf8')) <= 3139);

  function flattenKeys(obj, prefix = '') {
    const out = [];
    for (const [k, v] of Object.entries(obj || {})) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flattenKeys(v, full));
      else out.push(full);
    }
    return out.sort();
  }
  assert.deepEqual(flattenKeys(frLocale), flattenKeys(ptLocale), 'Parité stricte 1:1 requise entre fr.js et pt.js.');
}

console.log('✅ Tous les tests du Circuit de Validation Pair-à-Pair Studio Social (Passe 2) sont VERTS !');
