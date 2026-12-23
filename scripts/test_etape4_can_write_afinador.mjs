/**
 * Suite de tests automatisés — Étape 4 :
 * Quotas Cantador/Afinador, calcul d'usage & blocages, constantes anti-escalade,
 * parité FR | PT-BR et validation serveur `manageMemberLifecycle` (`update_member_admin`).
 */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  APP_RIGHT_DESCRIPTORS,
  applyDraftAppRightsToPayload,
  computeAppRightsQuotaFlags,
  computeDraftAppRightsUsage,
  resolveAssociationAppQuotas,
  resolveMemberActiveAppRights
} from '../src/utils/systemAdminAppRightsHelper.js';
import {
  FORBIDDEN_SELF_WRITE_KEYS,
  LOCKED_USER_PRIVILEGE_KEYS
} from '../src/utils/onboardingRuleConstants.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { handleManageMemberLifecycle } = require('../functions/helpers/memberLifecycleCallableHelper.js');

const LEGACY_ORQ_KEY = ['or', 'chestrador'].join('');
const LEGACY_ORQ_FIELD = ['canWriteOr', 'chestrador'].join('');

function createMockDb(seed = {}) {
  const store = new Map();
  for (const [col, docs] of Object.entries(seed)) {
    const colMap = new Map();
    for (const [id, data] of Object.entries(docs)) {
      colMap.set(id, structuredClone(data));
    }
    store.set(col, colMap);
  }
  const makeRef = (col, id) => ({
    id,
    async get() {
      const m = store.get(col) || new Map();
      return { exists: m.has(id), id, data: () => structuredClone(m.get(id)) };
    },
    async update(patch) {
      const m = store.get(col);
      if (!m || !m.has(id)) throw new Error(`Missing ${col}/${id}`);
      m.set(id, { ...m.get(id), ...structuredClone(patch) });
    }
  });
  return {
    store,
    collection(col) {
      return { doc: (id) => makeRef(col, id) };
    }
  };
}

let passed = 0;
async function test(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log('🧪 Étape 4 — Quotas & délégation canWriteCantador / canWriteAfinador (Organizador)\n');

await test('1. Résout les quotas par défaut (cantador: 10, afinador: 5) et ramène à 0 si désactivé ou quota 0', () => {
  const defaults = resolveAssociationAppQuotas({ appAccess: { cantador: true, afinador: true } });
  assert.equal(defaults.cantador, 10);
  assert.equal(defaults.afinador, 5);
  assert.equal(defaults.sequenciador, 20);
  assert.equal(defaults.dansador, 10);
  assert.equal(defaults[LEGACY_ORQ_KEY], 10);

  const disabled = resolveAssociationAppQuotas({
    appAccess: { cantador: false, afinador: false },
    quotas: { cantador: 9, afinador: 4 }
  });
  assert.equal(disabled.cantador, 0);
  assert.equal(disabled.afinador, 0);

  const explicitZero = resolveAssociationAppQuotas({
    appAccess: { cantador: true, afinador: true },
    quotas: { cantador: 0, afinador: 0 }
  });
  assert.equal(explicitZero.cantador, 0);
  assert.equal(explicitZero.afinador, 0);
});

await test('2. Calcule computeDraftAppRightsUsage sur les 5 applications et applique les blocages quota 0 / atteint', () => {
  assert.equal(APP_RIGHT_DESCRIPTORS.length, 5);
  const users = [
    { id: 'u1', canWriteSequenciador: true, canWriteCantador: true, canWriteAfinador: true },
    { id: 'u2', canWriteDansador: true, canWriteAfinador: false, [LEGACY_ORQ_FIELD]: true },
    { id: 'u3', canWriteCantador: false, canWriteAfinador: false }
  ];
  const baseUsage = computeDraftAppRightsUsage(users, {});
  assert.equal(baseUsage.sequenciador, 1);
  assert.equal(baseUsage.dansador, 1);
  assert.equal(baseUsage.cantador, 1);
  assert.equal(baseUsage.afinador, 1);
  assert.equal(baseUsage[LEGACY_ORQ_KEY], 1);

  const draftUsage = computeDraftAppRightsUsage(users, {
    u1: { afinador: false },
    u2: { afinador: true, cantador: true }
  });
  assert.equal(draftUsage.afinador, 1);
  assert.equal(draftUsage.cantador, 2);

  const flags = computeAppRightsQuotaFlags({ cantador: 2, afinador: 0 }, draftUsage);
  assert.equal(flags.cantador.isReached, true);
  assert.equal(flags.cantador.isZero, false);
  assert.equal(flags.afinador.isZero, true);

  const active = resolveMemberActiveAppRights(users[1], { cantador: true });
  assert.equal(active.cantador, true);
  assert.equal(active.afinador, false);

  const blockedPayload = applyDraftAppRightsToPayload(
    {},
    { afinador: true, cantador: true },
    users[2],
    { afinador: 0, cantador: 10 }
  );
  assert.equal(Object.prototype.hasOwnProperty.call(blockedPayload, 'canWriteAfinador'), false);
  assert.equal(blockedPayload.canWriteCantador, true);
});

await test('3. Inclut canWriteAfinador et canWriteCantador dans onboardingRuleConstants et la parité FR | PT-BR', () => {
  assert.ok(LOCKED_USER_PRIVILEGE_KEYS.includes('canWriteAfinador'));
  assert.ok(LOCKED_USER_PRIVILEGE_KEYS.includes('canWriteCantador'));
  assert.ok(FORBIDDEN_SELF_WRITE_KEYS.includes('canWriteAfinador'));
  assert.ok(FORBIDDEN_SELF_WRITE_KEYS.includes('canWriteCantador'));

  assert.equal(fr.adminMembersUi.appRightAfinador, 'Afinador (Référent)');
  assert.equal(pt.adminMembersUi.appRightAfinador, 'Afinador (Referente)');
  assert.equal(fr.adminMembersUi.appRightCantador, 'Cantador (Mestre)');
  assert.equal(pt.adminMembersUi.appRightCantador, 'Cantador (Mestre)');
});

await test('4. Autorise un Mestre à écrire canWriteCantador/canWriteAfinador et rejette type invalide / auto-attribution', async () => {
  const db = createMockDb({
    associations: {
      asso_test: { nom: 'Asso Test', tagsDisponibles: [] }
    },
    users: {
      mestre_1: { role: 'mestre', groupId: 'asso_test', statutActuel: 'active', status: 'active' },
      member_1: { role: 'membre', groupId: 'asso_test', statutActuel: 'active', status: 'active' }
    }
  });

  const okRes = await handleManageMemberLifecycle({
    db,
    request: {
      auth: { uid: 'mestre_1' },
      data: {
        action: 'update_member_admin',
        groupId: 'asso_test',
        targetUserId: 'member_1',
        updates: { canWriteCantador: true, canWriteAfinador: true }
      }
    }
  });
  assert.equal(okRes.ok, true);
  assert.equal(db.store.get('users').get('member_1').canWriteCantador, true);
  assert.equal(db.store.get('users').get('member_1').canWriteAfinador, true);

  await assert.rejects(
    () => handleManageMemberLifecycle({
      db,
      request: {
        auth: { uid: 'mestre_1' },
        data: {
          action: 'update_member_admin',
          groupId: 'asso_test',
          targetUserId: 'member_1',
          updates: { canWriteAfinador: 'oui' }
        }
      }
    }),
    (err) => err?.code === 'invalid-argument'
  );

  await assert.rejects(
    () => handleManageMemberLifecycle({
      db,
      request: {
        auth: { uid: 'member_1' },
        data: {
          action: 'update_member_admin',
          groupId: 'asso_test',
          targetUserId: 'member_1',
          updates: { canWriteAfinador: true }
        }
      }
    }),
    (err) => err?.code === 'permission-denied'
  );
});

console.log(`\n🎉 ${passed} tests Étape 4 Organizador validés !`);
