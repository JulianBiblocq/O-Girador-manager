/**
 * Tests automatisés — Mégaphone RBAC (`manageCommsStudioVitrine`), Email RBAC (`sendAssociationEmail`),
 * normalisation du genre Anniversaires (`getLocalizedBirthdayRole`) et édition admin `genre`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

import { getLocalizedBirthdayRole } from '../src/utils/birthdayRoleUtils.js';
import { buildInitialMemberFormData } from '../src/utils/memberProfileModalUtils.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { handleManageCommsStudioVitrine } = require('../functions/helpers/commsStudioVitrineCallableHelper.js');
const { authorizeGroupEmailSender } = require('../functions/helpers/associationEmailGuardHelper.js');

/** Résolveur simple de traduction pour les tests unitaires. */
function makeTranslator(dict) {
  return (key) => key.split('.').reduce((acc, part) => (acc ? acc[part] : ''), dict) || key;
}

/** Fabrique une base Firestore en mémoire compatible Admin SDK (`in`, `==`, `batch`, sous-collections). */
function createInMemoryDb(seed = {}) {
  const store = new Map();
  let autoId = 1;
  let committedBatches = 0;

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

  const cloneSafe = (val) => {
    if (val && typeof val === 'object' && val.constructor?.name === 'ServerTimestampTransform') {
      return { __serverTimestamp: true };
    }
    if (Array.isArray(val)) return val.map(cloneSafe);
    if (val && typeof val === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(val)) out[k] = cloneSafe(v);
      return out;
    }
    return val;
  };

  const makeDocRef = (colPath, id) => ({
    id,
    path: `${colPath}/${id}`,
    colPath,
    async get() {
      const val = ensureCol(colPath).get(id);
      return { exists: val !== undefined, id, data: () => (val ? cloneSafe(val) : undefined) };
    },
    async set(data, opts = {}) {
      const m = ensureCol(colPath);
      const prev = opts.merge && m.has(id) ? m.get(id) : {};
      m.set(id, { ...prev, ...cloneSafe(data) });
    },
    async update(data) {
      const m = ensureCol(colPath);
      m.set(id, { ...(m.get(id) || {}), ...cloneSafe(data) });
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
        const ok = filters.every((f) => {
          if (f.op === '==') return data[f.field] === f.value;
          if (f.op === 'in') return Array.isArray(f.value) && f.value.includes(data[f.field]);
          return false;
        });
        if (ok) docs.push({ id, ref: makeDocRef(colPath, id), data: () => cloneSafe(data) });
      }
      return { empty: docs.length === 0, size: docs.length, docs, forEach: (cb) => docs.forEach(cb) };
    }
  });

  const makeColRef = (colPath) => ({
    doc(id) {
      return makeDocRef(colPath, id || `auto_${autoId++}`);
    },
    async add(data) {
      const id = `auto_${autoId++}`;
      const ref = makeDocRef(colPath, id);
      await ref.set(data);
      return ref;
    },
    where(field, op, value) {
      return makeQuery(colPath, [{ field, op, value }]);
    }
  });

  return {
    collection: makeColRef,
    batch() {
      const ops = [];
      return {
        set(ref, data, opts) { ops.push({ type: 'set', ref, data, opts }); },
        update(ref, data) { ops.push({ type: 'update', ref, data }); },
        delete(ref) { ops.push({ type: 'delete', ref }); },
        async commit() {
          committedBatches += 1;
          for (const op of ops) {
            if (op.type === 'set') await op.ref.set(op.data, op.opts);
            else if (op.type === 'update') await op.ref.update(op.data);
            else if (op.type === 'delete') await op.ref.delete();
          }
        }
      };
    },
    _store: store,
    _getBatchCount: () => committedBatches
  };
}

/** Exécute la suite complète de tests. */
async function run() {
  console.log('🧪 Démarrage des tests Mégaphone RBAC & Genre Anniversaires...');

  const db = createInMemoryDb({
    associations: {
      baque_sol: {
        nom: 'Baque Sol',
        tagsDisponibles: [
          { id: 'tag_comm', nomM: 'Communication', nomF: 'Communication' },
          { id: 'tag_relais', nomM: 'Relais Réseaux', nomF: 'Relais Réseaux', inheritsFrom: ['tag_comm'] },
          { id: 'tag_cycle_a', nomM: 'Cycle A', inheritsFrom: ['tag_cycle_b'] },
          { id: 'tag_cycle_b', nomM: 'Cycle B', inheritsFrom: ['tag_cycle_a', 'tag_comm'] }
        ],
        permissionsMatrice: {
          'annonces-publish': ['tag_comm']
        }
      },
      autre_asso: {
        nom: 'Autre Asso',
        tagsDisponibles: [],
        permissionsMatrice: {}
      }
    },
    users: {
      uid_direct: { prenom: 'Marie-Laure', nom: 'B.', groupId: 'baque_sol', role: 'membre', tags: ['Communication'], statutActuel: 'active' },
      uid_inherited: { prenom: 'Lucas', nom: 'R.', groupId: 'baque_sol', role: 'membre', tags: ['Relais Réseaux'], statutActuel: 'active' },
      uid_cycle: { prenom: 'Ana', nom: 'C.', groupId: 'baque_sol', role: 'membre', tags: ['Cycle A'], statutActuel: 'active' },
      uid_simple: { prenom: 'Paul', nom: 'M.', groupId: 'baque_sol', role: 'membre', tags: ['Alfaia'], statutActuel: 'active' },
      uid_isnew: { prenom: 'Nadia', nom: 'N.', groupId: 'baque_sol', role: 'membre', tags: ['Communication'], isNew: true, statutActuel: 'active' },
      uid_pending: { prenom: 'Sami', nom: 'P.', groupId: 'baque_sol', role: 'membre', tags: ['Communication'], statutActuel: 'pending' },
      uid_other_group: { prenom: 'Joao', nom: 'X.', groupId: 'autre_asso', role: 'membre', tags: ['Communication'], statutActuel: 'active' }
    },
    announcements: {
      ann_other_group: { groupId: 'autre_asso', auteurId: 'uid_other_group', titre: 'Autre', message: 'Privé' }
    }
  });

  // 1. Publication autorisée : badge délégué direct (`permissionsMatrice['annonces-publish']`)
  const resDirect = await handleManageCommsStudioVitrine({
    db,
    request: {
      auth: { uid: 'uid_direct' },
      data: {
        action: 'create_announcement',
        groupId: 'Baque_Sol',
        announcementData: {
          titre: 'Répétition déplacée',
          message: 'Rendez-vous au parc à 18h30.',
          actionLink: '/agenda',
          cibles: ['Tous'],
          sendPushNotification: true,
          publishOnApp: true
        },
        recipientIds: ['uid_simple', 'uid_direct', 'uid_other_group', 'uid_isnew']
      }
    }
  });
  assert.equal(resDirect.ok, true, 'Badge délégué direct doit pouvoir publier');
  assert.equal(resDirect.groupId, 'baque_sol', 'groupId canonique de l’association attendu');
  assert.equal(resDirect.notifiedCount, 1, 'Seul uid_simple (actif, même groupe, hors auteur) doit être notifié');

  const createdDoc = db._store.get('announcements').get(resDirect.id);
  assert.equal(createdDoc.clientNotified, true, 'clientNotified doit être forcé à true');
  assert.equal(createdDoc.auteurId, 'uid_direct', 'auteurId doit être forcé au callerUid');
  assert.equal(Object.values(createdDoc).includes(undefined), false, 'Aucune valeur undefined autorisée');

  const inAppSimple = db._store.get('users/uid_simple/in_app_notifications');
  assert.equal(inAppSimple?.size, 1, 'Notification Cloche créée pour uid_simple');
  const [inAppPayload] = Array.from(inAppSimple.values());
  assert.equal(inAppPayload.isRead, false);
  assert.equal(inAppPayload.read, false);
  assert.equal(inAppPayload.link, '/app/agenda');
  assert.equal(inAppPayload.groupId, 'baque_sol');

  const queueEntries = Array.from(db._store.get('notifications_queue')?.values() || []);
  assert.equal(queueEntries.length, 1, 'Entrée notifications_queue créée');
  assert.deepEqual(queueEntries[0].targetUserIds, ['uid_simple']);
  assert.equal(queueEntries[0].url, '/app/agenda');
  assert.equal(db._store.get('users/uid_other_group/in_app_notifications'), undefined, 'Aucun push cross-tenant');

  // 2. Publication autorisée via héritage `inheritsFrom` (simple & cyclique anti-boucle)
  const resInherited = await handleManageCommsStudioVitrine({
    db,
    request: {
      auth: { uid: 'uid_inherited' },
      data: {
        action: 'create_announcement',
        groupId: 'baque_sol',
        announcementData: { titre: 'Info Réseaux', message: 'Photos en ligne !', sendPushNotification: false }
      }
    }
  });
  assert.equal(resInherited.ok, true, 'Badge hérité via inheritsFrom doit pouvoir publier');

  const resCycle = await handleManageCommsStudioVitrine({
    db,
    request: {
      auth: { uid: 'uid_cycle' },
      data: {
        action: 'create_announcement',
        groupId: 'baque_sol',
        announcementData: { titre: 'Test cycle', message: 'Anti-cycle BFS OK', sendPushNotification: false }
      }
    }
  });
  assert.equal(resCycle.ok, true, 'BFS inheritsFrom doit résister aux cycles et autoriser');

  // 3. Modification & suppression même groupe, et refus cross-tenant
  const resUpdate = await handleManageCommsStudioVitrine({
    db,
    request: {
      auth: { uid: 'uid_direct' },
      data: { action: 'update_announcement', groupId: 'baque_sol', announcementId: resDirect.id, updates: { pinned: true } }
    }
  });
  assert.equal(resUpdate.ok, true);
  assert.equal(db._store.get('announcements').get(resDirect.id).pinned, true);

  await assert.rejects(
    () => handleManageCommsStudioVitrine({
      db,
      request: {
        auth: { uid: 'uid_direct' },
        data: { action: 'delete_announcement', groupId: 'baque_sol', announcementId: 'ann_other_group' }
      }
    }),
    (err) => err.code === 'permission-denied',
    'Suppression cross-tenant doit être rejetée'
  );

  const resDelete = await handleManageCommsStudioVitrine({
    db,
    request: {
      auth: { uid: 'uid_inherited' },
      data: { action: 'delete_announcement', groupId: 'baque_sol', announcementId: resInherited.id }
    }
  });
  assert.equal(resDelete.ok, true);
  assert.equal(db._store.get('announcements').has(resInherited.id), false);

  // 4. Refus stricts : simple membre, isNew, pending, cross-tenant
  await assert.rejects(
    () => handleManageCommsStudioVitrine({
      db,
      request: {
        auth: { uid: 'uid_simple' },
        data: { action: 'create_announcement', groupId: 'baque_sol', announcementData: { titre: 'Test', message: 'Interdit' } }
      }
    }),
    (err) => err.code === 'permission-denied',
    'Simple membre sans badge autorisé doit recevoir permission-denied'
  );

  await assert.rejects(
    () => handleManageCommsStudioVitrine({
      db,
      request: {
        auth: { uid: 'uid_isnew' },
        data: { action: 'create_announcement', groupId: 'baque_sol', announcementData: { titre: 'Test', message: 'Sas' } }
      }
    }),
    (err) => err.code === 'permission-denied',
    'Profil isNew: true doit recevoir permission-denied'
  );

  await assert.rejects(
    () => handleManageCommsStudioVitrine({
      db,
      request: {
        auth: { uid: 'uid_pending' },
        data: { action: 'create_announcement', groupId: 'baque_sol', announcementData: { titre: 'Test', message: 'Pending' } }
      }
    }),
    (err) => err.code === 'permission-denied',
    'Profil statutActuel: pending doit recevoir permission-denied'
  );

  await assert.rejects(
    () => handleManageCommsStudioVitrine({
      db,
      request: {
        auth: { uid: 'uid_other_group' },
        data: { action: 'create_announcement', groupId: 'baque_sol', announcementData: { titre: 'Test', message: 'Cross' } }
      }
    }),
    (err) => err.code === 'permission-denied',
    'Tentative cross-tenant sur un autre groupId doit recevoir permission-denied'
  );

  // 5. RBAC E-mail (`authorizeGroupEmailSender` pour `sendAssociationEmail`)
  const emailDirect = await authorizeGroupEmailSender({ db, uid: 'uid_direct', groupId: 'baque_sol' });
  assert.equal(emailDirect.ok, true, 'Délégué annonces-publish (direct) autorisé pour sendAssociationEmail');

  const emailInherited = await authorizeGroupEmailSender({ db, uid: 'uid_inherited', groupId: 'baque_sol' });
  assert.equal(emailInherited.ok, true, 'Délégué annonces-publish (via inheritsFrom) autorisé pour sendAssociationEmail');

  const emailSimple = await authorizeGroupEmailSender({ db, uid: 'uid_simple', groupId: 'baque_sol' });
  assert.equal(emailSimple.ok, false, 'Simple membre refusé sur sendAssociationEmail');
  assert.equal(emailSimple.status, 403);

  // 6. Normalisation de `getLocalizedBirthdayRole` (FR & PT-BR)
  const tFr = makeTranslator(fr);
  const tPt = makeTranslator(pt);
  assert.equal(getLocalizedBirthdayRole('féminin', tFr), `${fr.lot9Ui.birthdayArtFem}${fr.lot9Ui.birthdayQueen}`);
  assert.equal(getLocalizedBirthdayRole('Femme', tFr), `${fr.lot9Ui.birthdayArtFem}${fr.lot9Ui.birthdayQueen}`);
  assert.equal(getLocalizedBirthdayRole('homme', tFr), `${fr.lot9Ui.birthdayArtMasc}${fr.lot9Ui.birthdayKing}`);
  assert.equal(getLocalizedBirthdayRole('', tFr), `${fr.lot9Ui.birthdayArtStar}${fr.lot9Ui.birthdayStar}`);
  assert.equal(getLocalizedBirthdayRole('Féminin', tPt), `${pt.lot9Ui.birthdayArtFem}${pt.lot9Ui.birthdayQueen}`);

  // 7. Vérification sélecteur `genre` dans l'Annuaire (`MemberProfileEditModal` / `MemberProfileIdentitySection`)
  assert.equal(buildInitialMemberFormData({ genre: 'féminin' }).genre, 'femme');
  assert.equal(buildInitialMemberFormData({ genre: 'homme' }).genre, 'homme');
  assert.equal(buildInitialMemberFormData({}).genre, 'autre');
  const identitySrc = fs.readFileSync(path.resolve('src/components/admin/MemberProfileIdentitySection.jsx'), 'utf8');
  assert.ok(identitySrc.includes('name="genre"'), 'MemberProfileIdentitySection doit exposer le sélecteur genre');

  console.log('✅ Tous les tests Mégaphone RBAC, Email RBAC, Anniversaires & Annuaire sont PASS !');
}

run().catch((err) => {
  console.error('❌ Échec test_megaphone_delegated_publish :', err);
  process.exit(1);
});
