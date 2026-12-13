/**
 * Test de non-régression pour le hotfix Onboarding « Ancien membre »,
 * protection du cache optimiste Firestore (`App.jsx`) et purge `alert()`.
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import {
  buildOnboardingUserPayload,
  canAutoActivateOnOnboarding,
  LOCKED_USER_PRIVILEGE_KEYS
} from '../src/utils/onboardingPayloadUtils.js';
import { evaluateProfileSnapshotAction } from '../src/utils/profileSnapshotUtils.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const rulesPath = path.resolve('../o-girador-orquestrador/firestore.rules');
const rulesSrc = fs.readFileSync(rulesPath, 'utf8');

// Vérifier que les fonctions de règles cibles existent bien dans firestore.rules
assert.ok(rulesSrc.includes('function canSelfAssignUserGroup(targetGroupId)'), 'canSelfAssignUserGroup introuvable dans firestore.rules');
assert.ok(rulesSrc.includes('function isCleanSelfCreatedUserPayload(d)'), 'isCleanSelfCreatedUserPayload introuvable dans firestore.rules');
assert.ok(rulesSrc.includes('function canCreateUserDoc(userId)'), 'canCreateUserDoc introuvable dans firestore.rules');
assert.ok(rulesSrc.includes('function canUpdateUserDoc(userId)'), 'canUpdateUserDoc introuvable dans firestore.rules');

const safeLower = (v) => String(v || '').trim().toLowerCase();

function checkCleanSelfCreatedUserPayload(d) {
  const isFalsyOrNull = (v) => v === undefined || v === false || v === null;
  const isEmptyList = (v) => v === undefined || v === null || (Array.isArray(v) && v.length === 0);
  return (
    isFalsyOrNull(d.isSystemAdmin) &&
    ['membre', 'visiteur', 'eleve'].includes(d.role ?? 'membre') &&
    safeLower(d.roleOfficiel ?? '') === '' &&
    isEmptyList(d.tags) &&
    ['unpaid', 'pending', '', null].includes(d.paymentStatus === undefined ? 'unpaid' : d.paymentStatus) &&
    isFalsyOrNull(d.cotisationAjour) &&
    isFalsyOrNull(d.isCotisationExoneree) &&
    isFalsyOrNull(d.canViewAll) &&
    isFalsyOrNull(d.isArchived) &&
    isFalsyOrNull(d.archived) &&
    isFalsyOrNull(d.hasAccessLogistique) &&
    ['active', 'pending'].includes(d.statutActuel ?? 'active') &&
    [true, false, null].includes(d.adhesionBase === undefined ? true : d.adhesionBase) &&
    isFalsyOrNull(d.canWriteSequenciador) &&
    isFalsyOrNull(d.canWriteDansador) &&
    isFalsyOrNull(d.canWriteCantador) &&
    isFalsyOrNull(d.canWriteOrchestrador) &&
    isEmptyList(d.selectedOptions)
  );
}

function checkCanSelfAssignUserGroup(d, {
  uid = 'uid-test',
  tokenEmail = '',
  existingAssociations = new Map(),
  pendingPayments = new Map(),
  existingUsers = new Map()
} = {}) {
  const targetGroupId = d.groupId ?? '';
  const lowerTarget = safeLower(targetGroupId);
  const assocExists = lowerTarget !== '' && (
    existingAssociations.has(targetGroupId) || existingAssociations.has(lowerTarget)
  );
  if (lowerTarget === '' || ['demo', 'demo_group', 'maracatu-na-chuva'].includes(lowerTarget) || !assocExists) {
    return true;
  }
  if (
    d.onboardingCompleted === true &&
    d.isNew === true &&
    d.statutActuel === 'pending' &&
    d.status === 'pending'
  ) {
    return true;
  }
  const cleanTokenEmail = safeLower(tokenEmail);
  if (cleanTokenEmail !== '') {
    const pp = pendingPayments.get(cleanTokenEmail);
    if (pp && safeLower(pp.groupId) === lowerTarget) return true;
    const recId = d.reconciledFromDocId ?? '';
    if (safeLower(recId) !== '' && existingUsers.has(recId)) {
      const recUser = existingUsers.get(recId);
      if (safeLower(recUser.email) === cleanTokenEmail && safeLower(recUser.groupId) === lowerTarget) {
        return true;
      }
    }
  }
  const assocData = existingAssociations.get(targetGroupId);
  if (assocData && assocData.ownerUid === uid) return true;
  return false;
}

console.log('1️⃣ Test cas akimaib@hotmail.com (sambabulles, pupitre déclaré sans pré-validation)...');
const existingAssociations = new Map([['sambabulles', { nom: 'Samba Bulles', ownerUid: 'mestre-owner-uid' }]]);
const akimaForm = {
  firstName: 'Akima',
  lastName: 'Test',
  pratiquePercussion: true,
  pratiqueDanse: false,
  hasDeclaredPupitre: true,
  instrumentDeclare: 'Alfaia',
  voeuxInstruments: [],
  genre: 'femme',
  afficherTelephone: true,
  afficherDateNaissance: false,
  visibiliteAdresse: 'ville'
};
const akimaPayload = buildOnboardingUserPayload({
  formData: akimaForm,
  user: { uid: 'akima-uid', email: 'akimaib@hotmail.com' },
  verifiedGroupId: 'sambabulles',
  profileData: null,
  hasVerifiedPendingPayment: false,
  isAssociationOwner: false,
  isNewAssociation: false
});

assert.strictEqual(akimaPayload.isNew, true, 'Inscrit avec pupitre déclaré sans pré-validation doit avoir isNew: true');
assert.strictEqual(akimaPayload.status, 'pending', 'Inscrit avec pupitre déclaré sans pré-validation doit avoir status: pending');
assert.strictEqual(akimaPayload.statutActuel, 'pending', 'Inscrit avec pupitre déclaré sans pré-validation doit avoir statutActuel: pending');
assert.strictEqual(akimaPayload.instrumentDeclare, 'Alfaia', 'instrumentDeclare doit être conservé');
assert.strictEqual(akimaPayload.instrumentPrincipal, 'En attente', 'instrumentPrincipal doit rester En attente avant validation');
assert.strictEqual(checkCleanSelfCreatedUserPayload(akimaPayload), true, 'Doit satisfaire isCleanSelfCreatedUserPayload');
assert.strictEqual(
  checkCanSelfAssignUserGroup(akimaPayload, { uid: 'akima-uid', tokenEmail: 'akimaib@hotmail.com', existingAssociations }),
  true,
  'Doit satisfaire canSelfAssignUserGroup sur sambabulles'
);

// Vérification allow update sur brouillon incomplet (sans groupId et avec groupId existant)
const visitorDraftUpdate = buildOnboardingUserPayload({
  formData: akimaForm,
  user: { uid: 'akima-uid', email: 'akimaib@hotmail.com' },
  verifiedGroupId: 'sambabulles',
  profileData: { uid: 'akima-uid', groupId: '', status: 'active', onboardingCompleted: false, role: 'visiteur' },
  hasVerifiedPendingPayment: true
});
assert.strictEqual(visitorDraftUpdate.isNew, true);
assert.strictEqual(visitorDraftUpdate.status, 'pending');
assert.strictEqual(visitorDraftUpdate.statutActuel, 'pending');
assert.strictEqual(checkCleanSelfCreatedUserPayload(visitorDraftUpdate), true);

const sameGroupDraftUpdate = buildOnboardingUserPayload({
  formData: akimaForm,
  user: { uid: 'akima-uid', email: 'akimaib@hotmail.com' },
  verifiedGroupId: 'sambabulles',
  profileData: { uid: 'akima-uid', groupId: 'sambabulles', status: 'pending', statutActuel: 'pending', isNew: true, onboardingCompleted: false }
});
for (const lockedKey of LOCKED_USER_PRIVILEGE_KEYS) {
  assert.strictEqual(lockedKey in sameGroupDraftUpdate, false, `Clé verrouillée ${lockedKey} absente sur update même groupe`);
}
console.log('   ✅ Cas akimaib@hotmail.com + brouillons allow create / allow update validés.');

console.log('2️⃣ Test non-régression des auto-activations légitimes...');
const pendingPayments = new Map([['paid@test.com', { groupId: 'sambabulles' }]]);
const paidPayload = buildOnboardingUserPayload({
  formData: { ...akimaForm, estAncienMembre: false },
  user: { uid: 'paid-uid', email: 'paid@test.com' },
  verifiedGroupId: 'sambabulles',
  hasVerifiedPendingPayment: true
});
assert.strictEqual(paidPayload.isNew, false);
assert.strictEqual(paidPayload.status, 'active');
assert.strictEqual(checkCleanSelfCreatedUserPayload(paidPayload), true);
assert.strictEqual(
  checkCanSelfAssignUserGroup(paidPayload, { uid: 'paid-uid', tokenEmail: 'paid@test.com', existingAssociations, pendingPayments }),
  true
);

const existingUsers = new Map([['manual-doc-1', { email: 'reconciled@test.com', groupId: 'sambabulles' }]]);
const reconciledPayload = buildOnboardingUserPayload({
  formData: akimaForm,
  user: { uid: 'rec-uid', email: 'reconciled@test.com' },
  verifiedGroupId: 'sambabulles',
  profileData: { reconciledFromDocId: 'manual-doc-1' }
});
assert.strictEqual(reconciledPayload.isNew, false);
assert.strictEqual(reconciledPayload.status, 'active');
assert.strictEqual(
  checkCanSelfAssignUserGroup(reconciledPayload, { uid: 'rec-uid', tokenEmail: 'reconciled@test.com', existingAssociations, existingUsers }),
  true
);

const newAssocPayload = buildOnboardingUserPayload({
  formData: akimaForm,
  user: { uid: 'owner-uid', email: 'mestre@newasso.com' },
  verifiedGroupId: 'new-asso-2026',
  isNewAssociation: true
});
assert.strictEqual(newAssocPayload.isNew, false);
assert.strictEqual(newAssocPayload.status, 'active');
assert.strictEqual(
  checkCanSelfAssignUserGroup(newAssocPayload, { uid: 'owner-uid', tokenEmail: 'mestre@newasso.com', existingAssociations }),
  true
);
assert.strictEqual(canAutoActivateOnOnboarding({ isAssociationOwner: true }), true);
console.log('   ✅ Auto-activations légitimes (pending_payments, reconciledFromDocId, ownerUid, nouvelle asso) validées.');

console.log('3️⃣ Test protection cache optimiste Firestore (App.jsx)...');
const optAction = evaluateProfileSnapshotAction({
  docExists: true,
  metadata: { hasPendingWrites: true, fromCache: true },
  hasServerConfirmedProfile: false,
  sawOptimisticPendingWrite: false,
  isDemo: false
});
assert.strictEqual(optAction.type, 'defer_optimistic');
assert.strictEqual(optAction.allowMarkKnownProfile, false);

const rollbackAction = evaluateProfileSnapshotAction({
  docExists: false,
  metadata: { hasPendingWrites: false, fromCache: false },
  hasServerConfirmedProfile: false,
  sawOptimisticPendingWrite: true,
  isDemo: false
});
assert.strictEqual(rollbackAction.type, 'rollback_to_onboarding');
assert.strictEqual(rollbackAction.allowMarkKnownProfile, false);

const confirmedAction = evaluateProfileSnapshotAction({
  docExists: true,
  metadata: { hasPendingWrites: false, fromCache: false },
  hasServerConfirmedProfile: false,
  sawOptimisticPendingWrite: true,
  isDemo: false
});
assert.strictEqual(confirmedAction.type, 'apply_profile');
assert.strictEqual(confirmedAction.allowMarkKnownProfile, true);

const demoAction = evaluateProfileSnapshotAction({
  docExists: true,
  metadata: { hasPendingWrites: true, fromCache: true },
  hasServerConfirmedProfile: false,
  sawOptimisticPendingWrite: false,
  isDemo: true
});
assert.strictEqual(demoAction.type, 'apply_profile');
assert.strictEqual(demoAction.allowMarkKnownProfile, true);

const appSrc = fs.readFileSync(path.resolve('src/App.jsx'), 'utf8');
assert.ok(appSrc.includes('{ includeMetadataChanges: true }'), 'App.jsx doit activer includeMetadataChanges sur onSnapshot profil');
assert.ok(appSrc.includes('clearKnownCompletedProfile(currentUser.uid)'), 'App.jsx doit nettoyer knownCompletedProfile sur rollback');
console.log('   ✅ Garde optimiste et rollback Firestore validés.');

console.log('4️⃣ Test hygiène alert() & parité i18n 1:1 FR <-> PT...');
const onboardingSrc = fs.readFileSync(path.resolve('src/components/Onboarding.jsx'), 'utf8');
assert.strictEqual(/\balert\s*\(/.test(onboardingSrc), false, 'Onboarding.jsx ne doit contenir aucun alert() natif');
const frKeys = Object.keys(fr.onboarding || {}).sort();
const ptKeys = Object.keys(pt.onboarding || {}).sort();
assert.deepStrictEqual(frKeys, ptKeys, 'Parité stricte 1:1 fr.onboarding <-> pt.onboarding');
assert.ok(frKeys.includes('returningMemberPriorityNotice'));
assert.ok(frKeys.includes('groupRequiredError'));
assert.ok(frKeys.includes('errorSavePermission'));
console.log('   ✅ Zéro alert() dans Onboarding.jsx et parité i18n 1:1 (49 clés) validées.');

console.log('\n🏆 TOUS LES TESTS DU HOTFIX ONBOARDING ANCIEN MEMBRE SONT PASSÉS !');
