/**
 * Suite de tests unitaires — Passe 1 / 2 :
 * - Matrice RBAC `trombiPhotoPermissions.js` (Photographe vs photo perso, verrou `self` vs `photographer`, enfant `isDependent`, Simulateur de vue)
 * - Isolation barre latérale (`computeAppPoleAccessFlags` avec seul badge `trombinoscope-photo`)
 * - Cloud Function `manageTrombinoscopePhoto` (URL `getDownloadURL`, purge Storage, notifications membre & parent, `groupId` insensible à la casse)
 * - Miroir Mode Démo (`demoTrombinoscopePhotoHandler.js` & `simulateDemoCallable`)
 * - Garde Simulateur de vue dans `trombiPhotoService.js`
 * - Parité i18n 1:1 `fr.js` / `pt.js`
 */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

import {
  canUseTrombiStudio,
  canUploadMemberTrombiPhoto,
  canRemoveMemberTrombiPhoto,
  canToggleMemberTrombiOptOut
} from '../src/utils/trombiPhotoPermissions.js';
import { computeAppPoleAccessFlags } from '../src/utils/appPoleAccessFlags.js';
import { canAccessTabPermission } from '../src/utils/permissionUtils.js';
import {
  initDemoSession,
  getDemoDoc,
  setDemoDoc,
  getDemoCollection,
  switchDemoPersona
} from '../src/demo/demoManager.js';
import { simulateDemoTrombinoscopePhoto } from '../src/demo/demoTrombinoscopePhotoHandler.js';
import { simulateDemoCallable } from '../src/demo/functionsDemoAdapter.js';
import { uploadMemberTrombiPhoto } from '../src/services/trombiPhotoService.js';

const require = createRequire(import.meta.url);
const { handleManageTrombinoscopePhoto } = require('../functions/src/trombinoscopePhotoCallableHelper.js');

const TINY_JPEG_B64 = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');

let passed = 0;
async function test(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log('\n📸 TESTS PASSE 1 — RBAC PHOTOGRAPHE, CLOUD FUNCTION & MIROIR DÉMO\n');

// ---------------------------------------------------------------------------
// 1. Matrice `trombiPhotoPermissions.js` & Simulateur de vue
// ---------------------------------------------------------------------------
await test('1.1 canUseTrombiStudio évalue exclusivement effectiveUser (Simulateur de vue)', () => {
  const matrice = { 'trombinoscope-photo': ['photographe'] };

  // Mestre réel -> autorisé
  assert.equal(canUseTrombiStudio({ uid: 'm1', role: 'mestre', isSystemAdmin: true }, matrice), true);

  // Mestre simulant un adhérent standard (isSystemAdmin neutralisé + rôle membre sans badge) -> refusé
  assert.equal(
    canUseTrombiStudio({ uid: 'sim-std', role: 'membre', tags: [], isSystemAdmin: false, isSimulated: true }, matrice),
    false
  );
  // Même si isSystemAdmin traînait avec isSimulated: true, il doit être ignoré
  assert.equal(
    canUseTrombiStudio({ uid: 'sim-std', role: 'membre', tags: [], isSystemAdmin: true, isSimulated: true }, matrice),
    false
  );

  // Mestre simulant un porteur du badge Photographe -> autorisé
  assert.equal(
    canUseTrombiStudio({ uid: 'sim-tag', role: 'membre', tags: ['Photographe'], isSimulated: true }, matrice),
    true
  );

  // Repli par défaut photographe/fotografo uniquement si clé undefined
  assert.equal(canUseTrombiStudio({ uid: 'p1', role: 'membre', tags: ['Fotógrafo'] }, {}), true);
  // Clé explicitement vide [] -> aucun repli
  assert.equal(canUseTrombiStudio({ uid: 'p1', role: 'membre', tags: ['Photographe'] }, { 'trombinoscope-photo': [] }), false);
});

await test('1.2 Matrice upload/remove/optOut : Photographe vs photo perso, verrou self vs photographer, enfant isDependent', () => {
  const photoActor = { uid: 'photo-1', role: 'membre', groupId: 'Samambaia', tags: ['photographe'] };
  const adminActor = { uid: 'mestre-1', role: 'mestre', groupId: 'samambaia' };
  const owner = { uid: 'eleve-1', role: 'membre', groupId: 'samambaia' };
  const parent = { uid: 'parent-1', role: 'membre', groupId: 'samambaia' };

  const memberNoPhoto = { id: 'eleve-1', groupId: 'samambaia', photoURL: '' };
  const memberPersonalPhoto = { id: 'eleve-1', groupId: 'samambaia', photoURL: 'https://cdn/perso.jpg', photoUpdatedByUid: 'eleve-1' };
  const memberPhotographerPhoto = { id: 'eleve-1', groupId: 'samambaia', photoURL: 'https://cdn/studio.jpg', photoUpdatedByUid: 'photo-1' };
  const memberSelfOptOut = { id: 'eleve-1', groupId: 'samambaia', noTrombiPhoto: true, noTrombiPhotoBy: 'self' };
  const memberPhotoOptOut = { id: 'eleve-1', groupId: 'samambaia', noTrombiPhoto: true, noTrombiPhotoBy: 'photographer' };
  const dependentChild = { id: 'child-1', groupId: 'samambaia', isDependent: true, managedBy: 'parent-1', noTrombiPhoto: true, noTrombiPhotoBy: 'self' };

  // Upload
  assert.equal(canUploadMemberTrombiPhoto({ actor: photoActor, targetMember: memberNoPhoto, isStudioAuthorized: true }), true);
  assert.equal(canUploadMemberTrombiPhoto({ actor: photoActor, targetMember: memberPhotographerPhoto, isStudioAuthorized: true }), true);
  assert.equal(canUploadMemberTrombiPhoto({ actor: photoActor, targetMember: memberPersonalPhoto, isStudioAuthorized: true }), false);
  assert.equal(canUploadMemberTrombiPhoto({ actor: photoActor, targetMember: memberSelfOptOut, isStudioAuthorized: true }), false);
  assert.equal(canUploadMemberTrombiPhoto({ actor: adminActor, targetMember: memberSelfOptOut, isStudioAuthorized: true }), false);
  assert.equal(canUploadMemberTrombiPhoto({ actor: owner, targetMember: memberSelfOptOut, isStudioAuthorized: false }), true);
  assert.equal(canUploadMemberTrombiPhoto({ actor: parent, targetMember: dependentChild, isStudioAuthorized: false }), true);

  // Remove
  assert.equal(canRemoveMemberTrombiPhoto({ actor: photoActor, targetMember: memberPhotographerPhoto, isStudioAuthorized: true }), true);
  assert.equal(canRemoveMemberTrombiPhoto({ actor: photoActor, targetMember: memberPersonalPhoto, isStudioAuthorized: true }), false);
  assert.equal(canRemoveMemberTrombiPhoto({ actor: adminActor, targetMember: memberPersonalPhoto, isStudioAuthorized: true }), true);
  assert.equal(canRemoveMemberTrombiPhoto({ actor: owner, targetMember: memberPhotographerPhoto, isStudioAuthorized: false }), true);

  // Opt-out
  assert.equal(canToggleMemberTrombiOptOut({ actor: photoActor, targetMember: memberPersonalPhoto, isStudioAuthorized: true, nextOptOut: true }), false);
  assert.equal(canToggleMemberTrombiOptOut({ actor: photoActor, targetMember: memberPhotographerPhoto, isStudioAuthorized: true, nextOptOut: true }), true);
  assert.equal(canToggleMemberTrombiOptOut({ actor: photoActor, targetMember: memberSelfOptOut, isStudioAuthorized: true, nextOptOut: false }), false);
  assert.equal(canToggleMemberTrombiOptOut({ actor: owner, targetMember: memberSelfOptOut, isStudioAuthorized: false, nextOptOut: false }), true);
  assert.equal(canToggleMemberTrombiOptOut({ actor: adminActor, targetMember: memberSelfOptOut, isStudioAuthorized: true, nextOptOut: false }), true);
  assert.equal(canToggleMemberTrombiOptOut({ actor: photoActor, targetMember: memberPhotoOptOut, isStudioAuthorized: true, nextOptOut: false }), true);

  // Isolation cross-tenant
  assert.equal(
    canUploadMemberTrombiPhoto({ actor: photoActor, targetMember: { ...memberNoPhoto, groupId: 'autre-groupe' }, isStudioAuthorized: true }),
    false
  );
});

// ---------------------------------------------------------------------------
// 2. Isolation barre latérale (aucun pôle Studio fantôme)
// ---------------------------------------------------------------------------
await test('2.1 Badge unique sur trombinoscope-photo ne déverrouille PAS le pôle Studio dans la sidebar', () => {
  const photographerUser = { uid: 'p-only', role: 'membre', tags: ['photographe'] };
  const matrice = { 'trombinoscope-photo': ['photographe'] };
  const checkTabAccess = (tabId, poleId) =>
    canAccessTabPermission(tabId, poleId, photographerUser, matrice, ['photographe'], false, []);

  const flags = computeAppPoleAccessFlags({
    profileData: photographerUser,
    permissionsMatrice: matrice,
    userTags: ['photographe'],
    tagsDisponibles: [{ id: 'photographe', nomM: 'Photographe', nomF: 'Photographe' }],
    isMasterKeyActive: false,
    isSystemOrSuperAdminOrMestre: false,
    checkTabAccess,
    polesConfig: []
  });

  assert.equal(flags.hasAccessStudio, false, 'hasAccessStudio doit rester false');
  assert.equal(flags.hasAnyUnlockedAdminPole, false, 'hasAnyUnlockedAdminPole doit rester false');
  assert.equal(flags.isAdministrativeUser, false, 'isAdministrativeUser doit rester false');
});

// ---------------------------------------------------------------------------
// 3. Cloud Function `manageTrombinoscopePhoto` (mock Firestore + Storage)
// ---------------------------------------------------------------------------
function createMockBackend(seedUsers, seedAssociations) {
  const users = new Map(Object.entries(seedUsers).map(([k, v]) => [k, { ...v }]));
  const associations = new Map(Object.entries(seedAssociations).map(([k, v]) => [k, { ...v }]));
  const notifications = [];
  const storageFiles = new Map([
    ['avatars/eleve-1/old_portrait.jpg', { deleted: false }],
    ['avatars/child-1/old_child.jpg', { deleted: false }]
  ]);
  const deletedFiles = [];
  let signedUrlCalled = false;

  const db = {
    collection(colName) {
      if (colName === 'users') {
        return {
          doc(id) {
            return {
              async get() {
                const data = users.get(id);
                return { exists: Boolean(data), id, data: () => (data ? { ...data } : undefined) };
              },
              async update(patch) {
                const prev = users.get(id) || {};
                users.set(id, { ...prev, ...patch });
              },
              collection(subCol) {
                if (subCol === 'in_app_notifications') {
                  return {
                    async add(docData) {
                      const notifId = `notif_${notifications.length + 1}`;
                      notifications.push({ recipientUid: id, id: notifId, ...docData });
                      return { id: notifId };
                    }
                  };
                }
                throw new Error(`Unexpected subcollection: ${subCol}`);
              }
            };
          }
        };
      }
      if (colName === 'associations') {
        return {
          doc(id) {
            return {
              async get() {
                const data = associations.get(id);
                return { exists: Boolean(data), id, data: () => (data ? { ...data } : undefined) };
              }
            };
          }
        };
      }
      throw new Error(`Unexpected collection: ${colName}`);
    }
  };

  const bucket = {
    file(filePath) {
      return {
        name: filePath,
        async save(buf, opts) {
          storageFiles.set(filePath, { buf, opts });
        },
        async getSignedUrl() {
          signedUrlCalled = true;
          throw new Error('getSignedUrl interdit');
        }
      };
    },
    async getFiles({ prefix }) {
      const matching = Array.from(storageFiles.keys())
        .filter((name) => name.startsWith(prefix))
        .map((name) => ({
          name,
          async delete() {
            deletedFiles.push(name);
            storageFiles.delete(name);
          }
        }));
      return [matching];
    }
  };

  const getFileDownloadUrl = async (fileRef) =>
    `https://firebasestorage.googleapis.com/v0/b/o-girador/o/${encodeURIComponent(fileRef.name)}?alt=media&token=perm-tok`;

  return {
    db,
    bucket,
    getFileDownloadUrl,
    users,
    notifications,
    storageFiles,
    deletedFiles,
    wasSignedUrlCalled: () => signedUrlCalled
  };
}

await test('3.1 Cloud Function uploadPhoto : getDownloadURL permanent, purge Storage, casse groupId & notifications membre/parent', async () => {
  const backend = createMockBackend(
    {
      'photo-1': { groupId: 'Samambaia', role: 'membre', statutActuel: 'active', tags: ['reporter'], prenom: 'Camille', nom: 'Lens' },
      'eleve-1': { groupId: 'samambaia', role: 'membre', statutActuel: 'active', prenom: 'Léo', nom: 'Silva', photoURL: '' },
      'parent-1': { groupId: 'samambaia', role: 'membre', statutActuel: 'active', prenom: 'Ana', nom: 'Costa' },
      'child-1': { groupId: 'samambaia', role: 'membre', statutActuel: 'active', isDependent: true, managedBy: 'parent-1', prenom: 'Tiago', nom: 'Costa' }
    },
    {
      samambaia: { permissionsMatrice: { 'trombinoscope-photo': ['reporter'] } }
    }
  );

  // Upload sur membre adulte
  const resAdult = await handleManageTrombinoscopePhoto({
    db: backend.db,
    bucket: backend.bucket,
    getFileDownloadUrl: backend.getFileDownloadUrl,
    request: {
      auth: { uid: 'photo-1' },
      data: { action: 'uploadPhoto', targetUid: 'eleve-1', imageBase64: TINY_JPEG_B64 }
    }
  });
  assert.equal(resAdult.ok, true);
  assert.ok(resAdult.photoURL.includes('firebasestorage.googleapis.com') && resAdult.photoURL.includes('token=perm-tok'));
  assert.equal(backend.wasSignedUrlCalled(), false);
  assert.ok(backend.deletedFiles.includes('avatars/eleve-1/old_portrait.jpg'), 'Ancien avatar purgé');
  assert.equal(backend.notifications.length, 1);
  assert.equal(backend.notifications[0].recipientUid, 'eleve-1');
  assert.equal(backend.notifications[0].isRead, false);

  // Upload sur enfant rattaché -> notification envoyée au parent (managedBy)
  const resChild = await handleManageTrombinoscopePhoto({
    db: backend.db,
    bucket: backend.bucket,
    getFileDownloadUrl: backend.getFileDownloadUrl,
    request: {
      auth: { uid: 'photo-1' },
      data: { action: 'uploadPhoto', targetUid: 'child-1', imageBase64: TINY_JPEG_B64 }
    }
  });
  assert.equal(resChild.ok, true);
  assert.equal(backend.notifications.length, 2);
  assert.equal(backend.notifications[1].recipientUid, 'parent-1');
  assert.ok(backend.notifications[1].message.includes('Tiago'));
});

await test('3.2 Cloud Function validations & rejets stricts (format, taille, verrou self, photo perso)', async () => {
  const backend = createMockBackend(
    {
      'photo-1': { groupId: 'samambaia', role: 'membre', statutActuel: 'active', tags: ['photographe'], prenom: 'Luc', nom: 'Pro' },
      'eleve-perso': { groupId: 'samambaia', role: 'membre', statutActuel: 'active', photoURL: 'https://cdn/perso.jpg', photoUpdatedByUid: 'eleve-perso' },
      'eleve-optout': { groupId: 'samambaia', role: 'membre', statutActuel: 'active', noTrombiPhoto: true, noTrombiPhotoBy: 'self' }
    },
    { samambaia: {} }
  );

  // Rejet format PNG
  await assert.rejects(
    () => handleManageTrombinoscopePhoto({
      db: backend.db,
      bucket: backend.bucket,
      getFileDownloadUrl: backend.getFileDownloadUrl,
      request: { auth: { uid: 'photo-1' }, data: { action: 'uploadPhoto', targetUid: 'photo-1', imageBase64: 'data:image/png;base64,AAAA' } }
    }),
    (err) => err.code === 'invalid-argument'
  );

  // Rejet taille >= 1.5 Mo
  const bigB64 = 'data:image/jpeg;base64,' + Buffer.alloc(1.6 * 1024 * 1024).toString('base64');
  await assert.rejects(
    () => handleManageTrombinoscopePhoto({
      db: backend.db,
      bucket: backend.bucket,
      getFileDownloadUrl: backend.getFileDownloadUrl,
      request: { auth: { uid: 'photo-1' }, data: { action: 'uploadPhoto', targetUid: 'photo-1', imageBase64: bigB64 } }
    }),
    (err) => err.code === 'invalid-argument'
  );

  // Rejet écrasement photo perso
  await assert.rejects(
    () => handleManageTrombinoscopePhoto({
      db: backend.db,
      bucket: backend.bucket,
      getFileDownloadUrl: backend.getFileDownloadUrl,
      request: { auth: { uid: 'photo-1' }, data: { action: 'uploadPhoto', targetUid: 'eleve-perso', imageBase64: TINY_JPEG_B64 } }
    }),
    (err) => err.code === 'permission-denied'
  );

  // Rejet suppression photo perso
  await assert.rejects(
    () => handleManageTrombinoscopePhoto({
      db: backend.db,
      bucket: backend.bucket,
      getFileDownloadUrl: backend.getFileDownloadUrl,
      request: { auth: { uid: 'photo-1' }, data: { action: 'removePhoto', targetUid: 'eleve-perso' } }
    }),
    (err) => err.code === 'permission-denied'
  );

  // Rejet levée verrou self par photographe
  await assert.rejects(
    () => handleManageTrombinoscopePhoto({
      db: backend.db,
      bucket: backend.bucket,
      getFileDownloadUrl: backend.getFileDownloadUrl,
      request: { auth: { uid: 'photo-1' }, data: { action: 'setPhotoOptOut', targetUid: 'eleve-optout', optOut: false } }
    }),
    (err) => err.code === 'permission-denied'
  );
});

// ---------------------------------------------------------------------------
// 4. Miroir Mode Démo & Blocage Simulateur dans trombiPhotoService
// ---------------------------------------------------------------------------
await test('4.1 Miroir Mode Démo (simulateDemoTrombinoscopePhoto & functionsDemoAdapter)', () => {
  initDemoSession();
  switchDemoPersona('mestre');
  const demoTargetId = 'demo_membre_yann';
  setDemoDoc('users', demoTargetId, { photoURL: '', photoUpdatedByUid: null, noTrombiPhoto: false }, { merge: true });

  const uploadRes = simulateDemoCallable('manageTrombinoscopePhoto', {
    action: 'uploadPhoto',
    targetUid: demoTargetId,
    imageBase64: TINY_JPEG_B64
  });
  assert.equal(uploadRes.ok, true);
  assert.equal(uploadRes.demo, true);
  assert.equal(getDemoDoc('users', demoTargetId).photoURL, TINY_JPEG_B64);

  const notifs = getDemoCollection('in_app_notifications', `users/${demoTargetId}/in_app_notifications`);
  assert.ok(notifs.some((n) => n.icon === '📸'));

  const optOutRes = simulateDemoTrombinoscopePhoto({
    action: 'setPhotoOptOut',
    targetUid: demoTargetId,
    optOut: true
  });
  assert.equal(optOutRes.ok, true);
  assert.equal(getDemoDoc('users', demoTargetId).noTrombiPhoto, true);
  assert.equal(getDemoDoc('users', demoTargetId).photoURL, '');
});

await test('4.2 trombiPhotoService bloque toute écriture si Simulateur actif hors Mode Démo', async () => {
  let toastText = null;
  let invokerCalled = false;
  const res = await uploadMemberTrombiPhoto({
    targetUid: 'eleve-1',
    imageBase64: TINY_JPEG_B64,
    isSimulating: true,
    showToast: (msg) => {
      toastText = msg;
    },
    invoker: () => {
      invokerCalled = true;
      return { ok: true };
    }
  });
  assert.equal(res.blocked, true);
  assert.equal(invokerCalled, false);
  assert.ok(toastText && toastText.includes('Simulateur'));
});

// ---------------------------------------------------------------------------
// 5. Parité i18n 1:1 fr.js / pt.js
// ---------------------------------------------------------------------------
await test('5.1 Parité i18n 1:1 FR | PT-BR pour les clés ajoutées', () => {
  const frSrc = fs.readFileSync(path.resolve('src/locales/fr.js'), 'utf8');
  const ptSrc = fs.readFileSync(path.resolve('src/locales/pt.js'), 'utf8');
  ['permTrombinoscopePhoto:', 'permTrombinoscopePhotoDesc:', 'simulationWriteBlocked:'].forEach((key) => {
    assert.ok(frSrc.includes(key), `fr.js doit contenir ${key}`);
    assert.ok(ptSrc.includes(key), `pt.js doit contenir ${key}`);
  });
});

console.log(`\n🏆 SUCCÈS : ${passed} / ${passed} blocs de tests Passe 1 validés !\n`);
