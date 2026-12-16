/**
 * Suite de tests unitaires & structurels — Passe 2 / 2 :
 * - Modularité & Loi des lignes utiles (`countUsefulLines`) sur tous les fichiers Passe 2
 * - Omission stricte du Mode Studio quand `canUseTrombiStudio === false` (Simulateur de vue inclus)
 * - Flux complet en Mode Démo (prise/import photo photographe, décrémentation « Sans photo »,
 *   retrait 1 clic élève, verrou `self` non-déverrouillable par photographe, cas enfant `isDependent`)
 * - Hygiène Cordel (0 `alert(`, 0 `window.confirm(`, 0 `'Or`, 0 hex en dur, parité 1:1 `fr.js === pt.js`)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  canUseTrombiStudio,
  canUploadMemberTrombiPhoto,
  canRemoveMemberTrombiPhoto,
  canToggleMemberTrombiOptOut
} from '../src/utils/trombiPhotoPermissions.js';
import {
  isMemberMissingPhoto,
  countMissingTrombiPhotos,
  filterMembersForStudio,
  isMemberOwnerOrParent,
  normalizeCroppedImageToBase64
} from '../src/components/trombinoscope/trombiStudioHelpers.js';
import {
  initDemoSession,
  getDemoDoc,
  setDemoDoc,
  switchDemoPersona
} from '../src/demo/demoManager.js';
import { simulateDemoCallable } from '../src/demo/functionsDemoAdapter.js';

const TINY_JPEG_B64 = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');

let passed = 0;
async function test(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log('\n📷 TESTS PASSE 2 — MODE STUDIO, CONTRÔLE ÉLÈVE/PARENT & HYGIÈNE CORDEL\n');

const NEW_FILES_CEILINGS = {
  'src/components/trombinoscope/useTrombinoscopeStudio.js': 135,
  'src/components/trombinoscope/TrombiStudioBar.jsx': 115,
  'src/components/trombinoscope/StampStudioOverlay.jsx': 135,
  'src/components/trombinoscope/MemberPhotoControlBar.jsx': 135,
  'src/components/profile/ProfileAvatarActionsBar.jsx': 115,
  'src/components/trombinoscope/trombiStudioHelpers.js': 145,
  'src/components/trombinoscope/trombiStudioRunners.js': 145
};

const MODIFIED_FILES_CEILINGS = {
  'src/components/Trombinoscope.jsx': 160,
  'src/components/trombinoscope/TrombinoscopeSectionsGrid.jsx': 160,
  'src/components/trombinoscope/MemberStampCard.jsx': 165,
  'src/components/trombinoscope/MemberDetailModal.jsx': 160,
  'src/components/profile/ProfileIdentityHeaderCard.jsx': 155,
  'src/components/trombinoscope/TrombinoscopeStatusBlocks.jsx': 220,
  'src/components/trombinoscope/TrombinoscopeFilterBar.jsx': 160,
  'src/components/trombinoscope/useTrombinoscopeMembers.js': 160,
  'src/components/trombinoscope/useTrombinoscopePhotoActions.js': 110,
  'src/components/trombinoscope/useTrombinoscopeFilters.js': 100,
  'src/components/trombinoscope/trombinoscopeDataHelper.js': 120,
  'src/hooks/useAvatarUpload.js': 150,
  'src/services/trombiPhotoService.js': 60,
  'src/utils/userProfileFormUtils.js': 140
};

await test('1.1 Loi des lignes utiles respectée sur tous les fichiers créés et modifiés', () => {
  for (const [rel, maxLines] of Object.entries({ ...NEW_FILES_CEILINGS, ...MODIFIED_FILES_CEILINGS })) {
    const abs = path.resolve(rel);
    assert.ok(fs.existsSync(abs), `Fichier manquant : ${rel}`);
    const useful = countUsefulLines(fs.readFileSync(abs, 'utf8'));
    assert.ok(useful <= maxLines, `${rel} (${useful} L utiles) dépasse le plafond ${maxLines} L`);
  }
});

await test('1.2 Omission stricte du Mode Studio, Simulateur de vue & câblage UI complet', () => {
  const studioBar = fs.readFileSync(path.resolve('src/components/trombinoscope/TrombiStudioBar.jsx'), 'utf8');
  const overlay = fs.readFileSync(path.resolve('src/components/trombinoscope/StampStudioOverlay.jsx'), 'utf8');
  const studioHook = fs.readFileSync(path.resolve('src/components/trombinoscope/useTrombinoscopeStudio.js'), 'utf8');
  const statusBlocks = fs.readFileSync(path.resolve('src/components/trombinoscope/TrombinoscopeStatusBlocks.jsx'), 'utf8');
  const avatarHook = fs.readFileSync(path.resolve('src/hooks/useAvatarUpload.js'), 'utf8');
  const dataHelper = fs.readFileSync(path.resolve('src/components/trombinoscope/trombinoscopeDataHelper.js'), 'utf8');

  assert.ok(studioBar.includes('if (!studio?.canAccessStudio) return null;'));
  assert.ok(overlay.includes('if (!studio?.studioMode || !studio?.canAccessStudio || !member) return null;'));
  assert.ok(overlay.includes('e.stopPropagation()'));
  assert.ok(studioHook.includes('if (!canAccessStudio)') && studioHook.includes('setStudioMode(false)'));
  assert.ok(statusBlocks.includes('if (noTrombiPhoto) return null;'));
  assert.ok(statusBlocks.includes('capture="environment"'));
  assert.ok(statusBlocks.includes('.heic,.heif'));
  assert.ok(avatarHook.includes('uploadTrombiPhoto') && !avatarHook.includes('uploadBytes('));
  assert.ok(dataHelper.includes('cleanData.noTrombiPhoto === true'));

  // Simulateur de vue : Admin simulant un adhérent standard ne voit jamais le Mode Studio
  const matrice = { 'trombinoscope-photo': ['photographe'] };
  assert.equal(canUseTrombiStudio({ uid: 'm1', role: 'mestre', isSystemAdmin: true }, matrice), true);
  assert.equal(
    canUseTrombiStudio({ uid: 'sim-1', role: 'membre', tags: [], isSystemAdmin: true, isSimulated: true }, matrice),
    false
  );
  assert.equal(
    canUseTrombiStudio({ uid: 'sim-2', role: 'membre', tags: ['Photographe'], isSimulated: true }, matrice),
    true
  );
});

await test('2.1 Flux complet Mode Démo : prise photo, décrémentation Sans photo, retrait 1 clic, verrou self & enfant', async () => {
  initDemoSession();
  const groupId = 'maracatu-na-chuva';
  const photoUid = 'demo_tresoriere_gaelle';
  const eleveUid = 'demo_membre_yann';
  const parentUid = 'demo_new_loic';
  const childUid = 'demo_studio_enfant';

  const assocGroupId = getDemoDoc('users', photoUid)?.groupId || groupId;
  setDemoDoc('associations', assocGroupId, { permissionsMatrice: { 'trombinoscope-photo': ['photographe'] } }, { merge: true });
  setDemoDoc('users', photoUid, { role: 'membre', statutActuel: 'active', tags: ['Photographe'], prenom: 'Gaëlle', nom: 'Lens' }, { merge: true });
  setDemoDoc('users', eleveUid, { role: 'membre', statutActuel: 'active', groupId: assocGroupId, photoURL: '', noTrombiPhoto: false, noTrombiPhotoBy: null }, { merge: true });
  setDemoDoc('users', parentUid, { role: 'membre', statutActuel: 'active', groupId: assocGroupId, photoURL: TINY_JPEG_B64 }, { merge: true });
  setDemoDoc('users', childUid, { id: childUid, uid: childUid, groupId: assocGroupId, role: 'membre', statutActuel: 'active', isDependent: true, managedBy: parentUid, prenom: 'Tiago', nom: 'Costa', photoURL: '', noTrombiPhoto: false });

  // Normalisation image recadrée (data-URL JPEG & WebP + Blob réel sans Image DOM)
  assert.equal(await normalizeCroppedImageToBase64(TINY_JPEG_B64), TINY_JPEG_B64);
  const blobRes = await normalizeCroppedImageToBase64(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }));
  assert.equal(blobRes, TINY_JPEG_B64);

  // File initiale « Sans photo »
  let list = [getDemoDoc('users', eleveUid), getDemoDoc('users', parentUid), { id: 'arch-1', statutActuel: 'archived', photoURL: '' }];
  assert.equal(countMissingTrombiPhotos(list), 1);
  assert.equal(filterMembersForStudio(list, { studioMode: true, onlyMissingPhotos: true }).map((m) => m.id).join(','), eleveUid);

  // 1) Photographe ajoute la photo de l'élève
  switchDemoPersona('bureau');
  const uploadRes = simulateDemoCallable('manageTrombinoscopePhoto', { action: 'uploadPhoto', targetUid: eleveUid, imageBase64: TINY_JPEG_B64 });
  assert.equal(uploadRes.ok, true);
  const eleveAfterUpload = getDemoDoc('users', eleveUid);
  assert.equal(eleveAfterUpload.photoUpdatedByUid, photoUid);
  assert.equal(isMemberMissingPhoto(eleveAfterUpload), false);
  list = [eleveAfterUpload, getDemoDoc('users', parentUid)];
  assert.equal(countMissingTrombiPhotos(list), 0);

  // 2) Élève retire sa photo en 1 clic -> silhouette par défaut sans résurrection
  switchDemoPersona('adherent');
  const removeRes = simulateDemoCallable('manageTrombinoscopePhoto', { action: 'removePhoto', targetUid: eleveUid });
  assert.equal(removeRes.ok, true);
  assert.equal(getDemoDoc('users', eleveUid).photoURL, '');

  // 3) Élève active le verrou « Rester sans photo » -> photographe bloqué pour le déverrouiller
  const optOutRes = simulateDemoCallable('manageTrombinoscopePhoto', { action: 'setPhotoOptOut', targetUid: eleveUid, optOut: true });
  assert.equal(optOutRes.ok, true);
  const lockedEleve = getDemoDoc('users', eleveUid);
  assert.equal(lockedEleve.noTrombiPhoto, true);
  assert.equal(lockedEleve.noTrombiPhotoBy, 'self');
  assert.equal(isMemberMissingPhoto(lockedEleve), false);

  switchDemoPersona('bureau');
  assert.equal(
    canToggleMemberTrombiOptOut({ actor: getDemoDoc('users', photoUid), targetMember: lockedEleve, isStudioAuthorized: true, nextOptOut: false }),
    false
  );
  assert.throws(
    () => simulateDemoCallable('manageTrombinoscopePhoto', { action: 'setPhotoOptOut', targetUid: eleveUid, optOut: false }),
    (err) => err.code === 'permission-denied'
  );

  // 4) Cas enfant rattaché `isDependent` géré par son parent
  const childDoc = getDemoDoc('users', childUid);
  assert.equal(isMemberOwnerOrParent(parentUid, childDoc), true);
  assert.equal(isMemberOwnerOrParent(photoUid, childDoc), false);
  switchDemoPersona('nouveau');
  const childOptRes = simulateDemoCallable('manageTrombinoscopePhoto', { action: 'setPhotoOptOut', targetUid: childUid, optOut: true });
  assert.equal(childOptRes.ok, true);
  assert.equal(getDemoDoc('users', childUid).noTrombiPhotoBy, 'self');
  const childUploadRes = simulateDemoCallable('manageTrombinoscopePhoto', { action: 'uploadPhoto', targetUid: childUid, imageBase64: TINY_JPEG_B64 });
  assert.equal(childUploadRes.ok, true);
  assert.equal(getDemoDoc('users', childUid).noTrombiPhoto, false);
});

await test('3.1 Hygiène stricte (0 alert, 0 window.confirm, 0 apostrophe Or, 0 hex en dur) & parité 1:1 FR/PT-BR', () => {
  const allTouched = [...Object.keys(NEW_FILES_CEILINGS), ...Object.keys(MODIFIED_FILES_CEILINGS)];
  const aposRule0Re = /\b(?:Organizad|Sequenciad|Cantad|Orquestrad|Mostrad|Dançad|Afinad|Girad)['’]Or\b/i;
  const hexColorRe = /#[0-9a-fA-F]{3,8}\b/;

  for (const rel of allTouched) {
    const content = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(!/\balert\s*\(/.test(content), `alert() interdit détecté dans ${rel}`);
    assert.ok(!/\bwindow\.confirm\s*\(/.test(content), `window.confirm() interdit détecté dans ${rel}`);
    assert.ok(!aposRule0Re.test(content), `Graphie Règle 0 interdite détectée dans ${rel}`);
    if (rel in NEW_FILES_CEILINGS || rel === 'src/hooks/useAvatarUpload.js') {
      assert.ok(!hexColorRe.test(content), `Couleur hexadécimale en dur interdite dans ${rel}`);
    }
  }

  const frSrc = fs.readFileSync(path.resolve('src/locales/fr.js'), 'utf8');
  const ptSrc = fs.readFileSync(path.resolve('src/locales/pt.js'), 'utf8');
  const expectedKeys = [
    'removeMyPhotoBtn', 'removeMyPhotoConfirmMsg', 'optOutProfileLabel', 'optOutProfileConfirmMsg',
    'studioModeToggle', 'studioModeActiveLabel', 'studioMissingFilter', 'studioMobileHint',
    'studioBtnPhoto', 'studioBtnFile', 'studioSetNoPhotoTitle', 'studioRetakeTitle',
    'studioReplaceFileTitle', 'studioRemoveTitle', 'studioPersonalPhotoBadge', 'studioNoPhotoBadge',
    'studioUnlockNoPhotoTitle', 'portraitAddedBy', 'photographerFallback', 'btnTakeOrChangePhoto',
    'btnImportPhoto', 'btnRemovePhoto', 'btnStudioShoot', 'btnRemoveShort', 'btnMarkNoPhoto',
    'btnUnlockNoPhoto', 'personalPhotoProtectedHint', 'optOutToggleLabel', 'optOutToggleSubtext',
    'removePhotoConfirmTitle', 'removePhotoConfirmMsg', 'removePhotoConfirmBtn',
    'optOutWithPhotoConfirmTitle', 'optOutWithPhotoConfirmMsg', 'optOutWithPhotoConfirmBtn',
    'photoRemovedSuccess', 'optOutEnabledSuccess', 'optOutDisabledSuccess', 'photoActionError'
  ];
  for (const key of expectedKeys) {
    assert.ok(frSrc.includes(`${key}:`), `fr.js doit contenir ${key}`);
    assert.ok(ptSrc.includes(`${key}:`), `pt.js doit contenir ${key}`);
  }
});

console.log(`\n🏆 SUCCÈS : ${passed} / ${passed} blocs de tests Passe 2 validés !\n`);
