/**
 * Tests unitaires ciblés :
 * - Blindage Brevo (`trim`, détection `xsmtpsib-`, repli plateforme `fallbackToPlatform: true`)
 * - Résolution multi-tenant `pending_payments` (`${groupId}__${email}`, legacy, repli `payerEmail`, exclusion `reconciled`)
 * - Résolution robuste `users` (exclusion archivés, repli insensible casse/espaces sur le groupe + normalisation email)
 * - Provisionnement Auth à la volée Cas B (`createUser` + gestion `auth/email-already-exists`)
 * - Réconciliation `onUserCreate` sur `${groupId}__${email}` avec déblocage du statut `pending -> active`
 * - Contrôles `invoker: "public"`, `HttpsError("unavailable")` et parité FR/PT
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const {
  DEFAULT_SENDER_EMAIL,
  normalizeBrevoApiKey,
  isSmtpRelayKey,
  sendEmailForAssociation
} = require('../functions/emails/brevoTransactional.js');
const { findPendingPaymentForUser } = require('../functions/helpers/helloAssoSecurityHelper.js');
const {
  isArchivedMemberProfile,
  findActiveUserDocForReset,
  resolveMemberContextForReset,
  provisionAuthAccountForReset
} = require('../functions/auth/memberResetResolverHelper.js');
const {
  reconcilePendingPaymentOnUserCreate
} = require('../functions/helpers/userCreateReconciliationHelper.js');

console.log('🧪 Tests unitaires : Rétablissement Brevo & Déblocage Mot de passe oublié / HelloAsso');

// Fabrique un mock Firestore minimaliste supportant doc/get/update et where/get
function createMockFirestore(initialCollections = {}) {
  const cols = new Map();
  for (const [colName, docsObj] of Object.entries(initialCollections)) {
    cols.set(colName, new Map(Object.entries(docsObj).map(([id, data]) => [id, { ...data }])));
  }
  const getColMap = (name) => {
    if (!cols.has(name)) cols.set(name, new Map());
    return cols.get(name);
  };
  const makeDocRef = (colPath, id) => ({
    id,
    async get() {
      const data = getColMap(colPath).get(id);
      return { id, exists: Boolean(data), data: () => (data ? { ...data } : undefined), ref: makeDocRef(colPath, id) };
    },
    async update(patch) {
      const map = getColMap(colPath);
      const prev = map.get(id) || {};
      map.set(id, { ...prev, ...patch });
    },
    collection(subName) {
      return makeCollection(`${colPath}/${id}/${subName}`);
    }
  });
  const makeCollection = (colPath) => ({
    doc: (id) => makeDocRef(colPath, id),
    select: () => ({
      async get() {
        const docs = [];
        for (const [id, data] of getColMap(colPath).entries()) {
          const ref = makeDocRef(colPath, id);
          docs.push({ id, exists: true, data: () => ({ ...data }), ref });
        }
        return { empty: docs.length === 0, docs };
      }
    }),
    async get() {
      const docs = [];
      for (const [id, data] of getColMap(colPath).entries()) {
        const ref = makeDocRef(colPath, id);
        docs.push({ id, exists: true, data: () => ({ ...data }), ref });
      }
      return { empty: docs.length === 0, docs };
    },
    where: (field, op, val) => ({
      async get() {
        const docs = [];
        for (const [id, data] of getColMap(colPath).entries()) {
          if (op === '==' && data[field] === val) {
            const ref = makeDocRef(colPath, id);
            docs.push({ id, exists: true, data: () => ({ ...data }), ref });
          }
        }
        return { empty: docs.length === 0, docs };
      }
    })
  });
  return {
    cols,
    collection: (name) => makeCollection(name)
  };
}

// ---------------------------------------------------------------------------
// 1. Blindage Brevo : trim, détection xsmtpsib- et fallbackToPlatform
// ---------------------------------------------------------------------------
assert.equal(normalizeBrevoApiKey('  xkeysib-abc \r\n'), 'xkeysib-abc');
assert.equal(isSmtpRelayKey('xsmtpsib-12345'), true);
assert.equal(isSmtpRelayKey('xkeysib-12345'), false);

const originalFetch = globalThis.fetch;
try {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    const apiKey = init.headers['api-key'];
    calls.push({ url, apiKey, sender: body.sender, replyTo: body.replyTo });
    if (apiKey === 'xkeysib-bad-custom') {
      return { ok: false, status: 401, json: async () => ({ message: 'Key not found' }) };
    }
    return { ok: true, status: 201, json: async () => ({ messageId: 'msg-ok-1' }) };
  };

  // 1a. Mode custom avec clé xsmtpsib- + fallbackToPlatform: true -> bascule directe plateforme sans appel custom
  const dbSmtp = createMockFirestore({
    associations: {
      AssoTest: { nom: 'Asso Test', emailReplyTo: 'contact@asso-test.fr', emailDeliveryMode: 'custom' }
    },
    'associations/AssoTest/private_settings': {
      credentials: { emailProviderApiKey: '  xsmtpsib-wrong-key  ' }
    }
  });
  const resSmtpFallback = await sendEmailForAssociation(dbSmtp, {
    groupId: 'AssoTest',
    defaultBrevoApiKey: '  xkeysib-platform-key\n',
    to: 'eleve@test.fr',
    subject: 'Test',
    htmlContent: '<p>Test</p>',
    fallbackToPlatform: true
  });
  assert.equal(resSmtpFallback.ok, true);
  assert.equal(resSmtpFallback.usedPlatformFallback, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].apiKey, 'xkeysib-platform-key');
  assert.equal(calls[0].sender.email, DEFAULT_SENDER_EMAIL);
  assert.equal(calls[0].replyTo.email, 'contact@asso-test.fr');

  // 1b. Mode custom avec clé xkeysib- rejetée en 401 + fallbackToPlatform: true -> retry plateforme
  calls.length = 0;
  const dbCustom401 = createMockFirestore({
    associations: {
      AssoTest: { nom: 'Asso Test', emailReplyTo: 'contact@asso-test.fr', emailDeliveryMode: 'custom' }
    },
    'associations/AssoTest/private_settings': {
      credentials: { emailProviderApiKey: 'xkeysib-bad-custom' }
    }
  });
  const res401Fallback = await sendEmailForAssociation(dbCustom401, {
    groupId: 'AssoTest',
    defaultBrevoApiKey: 'xkeysib-platform-key',
    to: 'eleve@test.fr',
    subject: 'Test',
    htmlContent: '<p>Test</p>',
    fallbackToPlatform: true
  });
  assert.equal(res401Fallback.ok, true);
  assert.equal(res401Fallback.usedPlatformFallback, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].apiKey, 'xkeysib-bad-custom');
  assert.equal(calls[1].apiKey, 'xkeysib-platform-key');
  assert.equal(calls[1].replyTo.email, 'contact@asso-test.fr');

  // 1c. Mode custom sans fallbackToPlatform -> retourne l'erreur 401 sans retry
  calls.length = 0;
  const resNoFallback = await sendEmailForAssociation(dbCustom401, {
    groupId: 'AssoTest',
    defaultBrevoApiKey: 'xkeysib-platform-key',
    to: 'eleve@test.fr',
    subject: 'Test',
    htmlContent: '<p>Test</p>',
    fallbackToPlatform: false
  });
  assert.equal(resNoFallback.ok, false);
  assert.equal(resNoFallback.status, 401);
  assert.equal(calls.length, 1);
} finally {
  globalThis.fetch = originalFetch;
}
console.log('  ✅ [PASS] Blindage Brevo (trim, détection xsmtpsib-, fallbackToPlatform)');

// ---------------------------------------------------------------------------
// 2. Résolution multi-tenant pending_payments (scoped, legacy, payerEmail, reconciled)
// ---------------------------------------------------------------------------
const dbPending = createMockFirestore({
  pending_payments: {
    'assoa__alice@test.fr': { groupId: 'AssoA', payerEmail: 'alice@test.fr', amountEuros: 135, reconciled: false },
    'assob__bob@test.fr': { groupId: 'AssoB', payerEmail: 'bob@test.fr', amountEuros: 90, reconciled: true },
    'assoc__clara@test.fr': { groupId: 'AssoC', payerEmail: 'clara@test.fr', amountEuros: 100, reconciled: false }
  }
});

const foundScoped = await findPendingPaymentForUser(dbPending, {
  groupId: 'AssoA',
  email: 'alice@test.fr',
  ignoreReconciled: true
});
assert.equal(foundScoped?.data.amountEuros, 135);

// Reconciled ignoré
const ignoredReconciled = await findPendingPaymentForUser(dbPending, {
  groupId: 'AssoB',
  email: 'bob@test.fr',
  ignoreReconciled: true,
  allowAnyGroupFallback: true
});
assert.equal(ignoredReconciled, null);

// Repli payerEmail quand groupId absent ou différent (avec allowAnyGroupFallback: true)
const foundByFallbackNoGroup = await findPendingPaymentForUser(dbPending, {
  groupId: '',
  email: 'clara@test.fr',
  ignoreReconciled: true,
  allowAnyGroupFallback: true
});
assert.equal(foundByFallbackNoGroup?.data.groupId, 'AssoC');

const foundByFallbackWrongGroup = await findPendingPaymentForUser(dbPending, {
  groupId: 'AssoA',
  email: 'clara@test.fr',
  ignoreReconciled: true,
  allowAnyGroupFallback: true
});
assert.equal(foundByFallbackWrongGroup?.data.groupId, 'AssoC');

// Isolement cross-tenant strict maintenu quand allowAnyGroupFallback: false
const blockedCrossTenant = await findPendingPaymentForUser(dbPending, {
  groupId: 'AssoA',
  email: 'clara@test.fr',
  ignoreReconciled: true,
  allowAnyGroupFallback: false
});
assert.equal(blockedCrossTenant, null);
console.log('  ✅ [PASS] Résolution multi-tenant pending_payments & repli payerEmail');

// ---------------------------------------------------------------------------
// 3. Résolution robuste users (archivés ignorés + repli insensible casse/espaces + normalisation)
// ---------------------------------------------------------------------------
assert.equal(isArchivedMemberProfile({ statutActuel: 'archived' }), true);
assert.equal(isArchivedMemberProfile({ status: 'archived' }), true);
assert.equal(isArchivedMemberProfile({ isArchived: true }), true);
assert.equal(isArchivedMemberProfile({ statutActuel: 'active' }), false);

const dbUsers = createMockFirestore({
  users: {
    doc_archived: { email: 'marie@test.fr', groupId: 'AssoA', statutActuel: 'archived', prenom: 'Marie', nom: 'Archivée' },
    doc_mixed_case: { email: '  Marie@Test.FR  ', groupId: 'AssoA', statutActuel: 'active', prenom: 'Marie', nom: 'Active' }
  },
  associations: {
    AssoA: { nom: 'Asso A' }
  }
});

const activeUser = await findActiveUserDocForReset(dbUsers, {
  authUser: null,
  cleanEmail: 'marie@test.fr',
  requestedGroupId: 'assoa'
});
assert.equal(activeUser?.id, 'doc_mixed_case');
assert.equal(activeUser?.data.email, 'marie@test.fr');
// Vérifier normalisation persistée dans Firestore
assert.equal(dbUsers.cols.get('users').get('doc_mixed_case').email, 'marie@test.fr');

const ctx = await resolveMemberContextForReset(dbUsers, {
  authUser: null,
  cleanEmail: 'marie@test.fr',
  requestedGroupId: 'AssoA'
});
assert.equal(ctx.resolvedGroupId, 'AssoA');
assert.equal(ctx.associationName, 'Asso A');
console.log('  ✅ [PASS] Résolution users (exclusion archivés, repli insensible casse/espaces, normalisation email)');

// ---------------------------------------------------------------------------
// 4. Provisionnement Auth Cas B (createUser + gestion auth/email-already-exists)
// ---------------------------------------------------------------------------
let createdPayload = null;
const mockAuthCreate = {
  async createUser(payload) {
    createdPayload = payload;
    return { uid: 'uid_new_1', email: payload.email, providerData: [] };
  }
};
const provRes = await provisionAuthAccountForReset(mockAuthCreate, {
  cleanEmail: 'clara@test.fr',
  userDocData: null,
  pendingData: { payerFirstName: 'Clara', payerLastName: 'Silva' }
});
assert.equal(provRes.created, true);
assert.equal(createdPayload.email, 'clara@test.fr');
assert.equal(createdPayload.emailVerified, true);
assert.equal(createdPayload.displayName, 'Clara Silva');

const mockAuthRace = {
  async createUser() {
    const err = new Error('exists');
    err.code = 'auth/email-already-exists';
    throw err;
  },
  async getUserByEmail(email) {
    return { uid: 'uid_existing', email, disabled: false, providerData: [{ providerId: 'google.com' }] };
  }
};
const raceRes = await provisionAuthAccountForReset(mockAuthRace, {
  cleanEmail: 'clara@test.fr',
  userDocData: { prenom: 'Clara', nom: 'Silva' },
  pendingData: null
});
assert.equal(raceRes.created, false);
assert.equal(raceRes.user?.uid, 'uid_existing');
console.log('  ✅ [PASS] Provisionnement Auth Cas B + gestion auth/email-already-exists');

// ---------------------------------------------------------------------------
// 5. Réconciliation premier login (onUserCreate) sur `${groupId}__${email}`
// ---------------------------------------------------------------------------
const dbOnCreate = createMockFirestore({
  users: {
    uid_precreated: {
      email: 'clara@test.fr',
      groupId: 'AssoC',
      isNew: true,
      status: 'pending',
      statutActuel: 'pending',
      onboardingCompleted: true
    }
  },
  pending_payments: {
    'assoc__clara@test.fr': {
      groupId: 'AssoC',
      payerEmail: 'clara@test.fr',
      amountEuros: 135,
      formule: 'Adhésion + Percussions',
      adhesionBase: true,
      pratiquePercussion: true,
      selectedOptions: ['percussions'],
      reconciled: false
    }
  }
});

const recRes = await reconcilePendingPaymentOnUserCreate({
  db: dbOnCreate,
  userId: 'uid_precreated',
  userData: dbOnCreate.cols.get('users').get('uid_precreated')
});
assert.equal(recRes.reconciled, true);
const updatedUser = dbOnCreate.cols.get('users').get('uid_precreated');
assert.equal(updatedUser.paymentStatus, 'paid');
assert.equal(updatedUser.cotisationAjour, true);
assert.equal(updatedUser.isNew, false);
assert.equal(updatedUser.status, 'active');
assert.equal(updatedUser.statutActuel, 'active');
const updatedPending = dbOnCreate.cols.get('pending_payments').get('assoc__clara@test.fr');
assert.equal(updatedPending.reconciled, true);
assert.equal(updatedPending.reconciledUserId, 'uid_precreated');
console.log('  ✅ [PASS] Réconciliation onUserCreate sur `${groupId}__${email}` avec déblocage actif');

// ---------------------------------------------------------------------------
// 6. Contrôles statiques & parité FR/PT
// ---------------------------------------------------------------------------
const resetFnSrc = fs.readFileSync('functions/auth/requestPasswordResetBrevo.js', 'utf8');
assert.ok(resetFnSrc.includes('invoker: "public"'), 'requestPasswordResetBrevo doit déclarer invoker: "public"');
assert.ok(resetFnSrc.includes('new HttpsError("unavailable"'), 'requestPasswordResetBrevo doit lever HttpsError("unavailable") si Brevo échoue');
assert.ok(resetFnSrc.includes('fallbackToPlatform: true'), 'requestPasswordResetBrevo doit activer fallbackToPlatform: true');

const rescueFnSrc = fs.readFileSync('functions/auth/adminMemberAccessRescue.js', 'utf8');
assert.ok(rescueFnSrc.includes('fallbackToPlatform: true'), 'adminMemberAccessRescue doit activer fallbackToPlatform: true');
assert.ok(rescueFnSrc.includes('findPendingPaymentForUser'), 'adminMemberAccessRescue doit utiliser findPendingPaymentForUser');

assert.ok(fr.login.resetEmailNeutralConfirmation.toLowerCase().includes('courriers indésirables'), 'fr.js doit rappeler les courriers indésirables');
assert.ok(pt.login.resetEmailNeutralConfirmation.toLowerCase().includes('spam'), 'pt.js doit rappeler la pasta de spam');

function collectKeys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => {
    const p = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === 'object' && !Array.isArray(v) ? collectKeys(v, p) : [p];
  });
}
assert.deepEqual(collectKeys(fr).sort(), collectKeys(pt).sort(), 'Parité 1:1 fr.js / pt.js obligatoire');
console.log('  ✅ [PASS] Contrôles statiques (invoker public, HttpsError unavailable, fallbackToPlatform) & parité 1:1 FR/PT');
console.log('🏆 TOUS LES TESTS BREVO + RESET + HELLOASSO SONT VERTS !');
