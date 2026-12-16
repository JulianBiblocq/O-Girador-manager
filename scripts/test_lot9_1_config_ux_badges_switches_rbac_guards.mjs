/**
 * Suite de tests de certification du Lot 9.1 :
 * 1. Ergonomie Pôle Configuration : onglet dédié `config-badges` avant `config-security`,
 *    montage direct de `TagManager`, alias `tag-manager` préservé, raccourcis 1 clic
 *    (`TabSecurity`, `SystemAdminPanel`, `MemberProfileEditModal`, `CommandPaletteModal`).
 * 2. Devise (`EUR | BRL`) & Langue par défaut (`FR | PT-BR`) + repli `LanguageContext`
 *    + libellés légaux adaptatifs FR/EUR vs PT-BR/BRL.
 * 3. Interrupteurs `TabModules` (`mestre` indépendant, `costumerie<->vestiaire`, `vitrine`,
 *    `monParcoursGlobal<->memberTabsVisibility.monParcours`, nettoyage `monParcoursAtelier`),
 *    débridage d'`Afinador` et nomenclature multi-univers.
 * 4. Callable RBAC serveur `manageAssociationConfig` + Mode Démo :
 *    sauvegardes scopées, CRUD `automation_rules`, verrou Anti-Escalade Exécutif STRICT,
 *    rejet cross-tenant / sas `isNew` / `helloAssoSignatureKey`, protection `private_settings`
 *    et chemins Storage `shareUtils.js`.
 * 5. Purge RGPD (`0` `julian.bzh`, `0` repli `'Maracatu Na Chuva'` / `"Roda de Maracatu"`),
 *    16 gardes `uid || isDemoMode()` et parité stricte 1:1 `fr.js` <-> `pt.js`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

import { resolveEffectiveLanguage } from '../src/utils/languageResolutionUtils.js';
import { resolveCurrencyCode } from '../src/utils/treasuryMathUtils.js';
import { resolveAdaptiveLegalLabels } from '../src/utils/legalLocaleLabelsHelper.js';
import { isPoleEnabled, isModuleEnabled } from '../src/utils/moduleAccessUtils.js';
import {
  normalizeAssociationEnabledModules,
  normalizeAssociationMemberTabsVisibility
} from '../src/utils/associationSettingsMapper.js';
import { getCombinedSealStoragePaths } from '../src/utils/shareUtils.js';
import { TAB_TO_POLE_MAP } from '../src/utils/permissionUtils.js';
import { configIndex } from '../src/config/search-index/configIndex.js';
import {
  initDemoSession,
  exitDemoMode,
  setDemoDoc,
  getDemoDoc,
  getDemoAuthUser
} from '../src/demo/demoManager.js';
import { simulateDemoCallable } from '../src/demo/functionsDemoAdapter.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { handleManageAssociationConfig } = require('../functions/helpers/associationConfigCallableHelper.js');

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** Fabrique une base Firestore en mémoire compatible Firebase Admin v14 pour tester la callable serveur. */
function createInMemoryDb(seed = {}) {
  const store = new Map();
  for (const [col, docs] of Object.entries(seed)) {
    const colMap = new Map();
    for (const [id, data] of Object.entries(docs)) {
      colMap.set(id, structuredClone(data));
    }
    store.set(col, colMap);
  }
  const ensureCol = (colPath) => {
    if (!store.has(colPath)) store.set(colPath, new Map());
    return store.get(colPath);
  };
  let autoId = 1;

  const deepMerge = (base, patch) => {
    const out = structuredClone(base || {});
    for (const [k, v] of Object.entries(patch || {})) {
      if (v && typeof v === 'object' && v.constructor?.name === 'DeleteTransform') {
        delete out[k];
      } else if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && v.constructor === Object) {
        out[k] = deepMerge(out[k] && typeof out[k] === 'object' ? out[k] : {}, v);
      } else {
        out[k] = structuredClone(v);
      }
    }
    return out;
  };

  const makeDocRef = (colPath, id) => ({
    id,
    path: `${colPath}/${id}`,
    async get() {
      const val = ensureCol(colPath).get(id);
      return { exists: val !== undefined, id, data: () => (val ? structuredClone(val) : undefined) };
    },
    async set(data, opts = {}) {
      const m = ensureCol(colPath);
      const next = opts.merge ? deepMerge(m.get(id), data) : structuredClone(data);
      m.set(id, next);
    },
    async update(data) {
      const m = ensureCol(colPath);
      if (!m.has(id)) throw new Error(`Document introuvable : ${colPath}/${id}`);
      m.set(id, deepMerge(m.get(id), data));
    },
    async delete() {
      ensureCol(colPath).delete(id);
    },
    collection(subCol) {
      return makeColRef(`${colPath}/${id}/${subCol}`);
    }
  });

  const makeColRef = (colPath) => ({
    doc(id) {
      return makeDocRef(colPath, id || `auto_${autoId++}`);
    },
    async add(data) {
      const id = `auto_${autoId++}`;
      ensureCol(colPath).set(id, structuredClone(data));
      return makeDocRef(colPath, id);
    },
    where(field, op, value) {
      return {
        async get() {
          const docs = [];
          for (const [id, data] of ensureCol(colPath).entries()) {
            if (op === '==' && data?.[field] === value) {
              docs.push({ id, data: () => structuredClone(data) });
            }
          }
          return { docs, empty: docs.length === 0, size: docs.length };
        }
      };
    }
  });

  return {
    collection: (name) => makeColRef(name),
    _get: (colPath, id) => ensureCol(colPath).get(id)
  };
}

let passed = 0;
const step = async (label, fn) => {
  await fn();
  passed++;
  console.log(`  ✅ PASS : ${label}`);
};

console.log('\n====================================================================');
console.log('🛡️ CERTIFICATION LOT 9.1 — CONFIG UX, BADGES, SWITCHES, RBAC & GARDES');
console.log('====================================================================\n');

// =========================================================================
// 1. Onglet dédié `config-badges` & Raccourcis 1 clic
// =========================================================================
await step('1.1 `config-badges` présent juste avant `config-security` dans POLES_CONFIG, PERMISSION_POLES, TAB_TO_POLE_MAP & configIndex', () => {
  const appSrc = readSrc('src/App.jsx');
  const idxBadgesApp = appSrc.indexOf("id: 'config-badges'");
  const idxSecApp = appSrc.indexOf("id: 'config-security'");
  assert.ok(idxBadgesApp > 0 && idxSecApp > idxBadgesApp, 'config-badges doit précéder config-security dans POLES_CONFIG');

  const secSrc =
    readSrc('src/components/association-settings/TabSecurity.jsx') +
    '\n' +
    readSrc('src/components/admin/security/securityPermissionPolesConfig.js');
  const idxBadgesSec = secSrc.indexOf('id: "config-badges"');
  const idxSecSec = secSrc.indexOf('id: "config-security"');
  assert.ok(idxBadgesSec > 0 && idxSecSec > idxBadgesSec, 'config-badges doit précéder config-security dans PERMISSION_POLES');

  assert.equal(TAB_TO_POLE_MAP['config-badges'], 'config', 'TAB_TO_POLE_MAP doit associer config-badges à config');
  assert.equal(TAB_TO_POLE_MAP['tag-manager'], 'config', 'Alias tag-manager préservé dans TAB_TO_POLE_MAP');

  const badgeIdx = configIndex.findIndex((i) => i.tabId === 'config-badges');
  const secIdx = configIndex.findIndex((i) => i.tabId === 'config-security');
  assert.ok(badgeIdx >= 0 && secIdx > badgeIdx, 'cfg-badges doit précéder cfg-security dans configIndex (Ctrl+K)');
});

await step('1.2 Montage direct de TagManager dans config-badges, barre création en haut & alias tag-manager préservé', () => {
  const routerSrc = readSrc('src/components/association-settings/AssociationSettingsTabRouter.jsx');
  assert.ok(routerSrc.includes("case 'badges':") && routerSrc.includes('<TagManager'), 'AssociationSettingsTabRouter doit monter TagManager dans badges');
  const assocSettingsSrc = readSrc('src/components/AssociationSettings.jsx');
  assert.ok(assocSettingsSrc.includes("'badges-only': 'config-badges'"), 'AssociationSettings doit supporter mode badges-only');

  const tagMgrSrc = readSrc('src/components/TagManager.jsx');
  const idxCreate = tagMgrSrc.indexOf('badges.createNewBarTitle');
  const idxGuide = tagMgrSrc.indexOf('<PermissionsGuideBox');
  assert.ok(idxCreate > 0 && idxGuide > idxCreate, 'La barre « + Créer un nouveau badge » doit apparaître tout en haut avant PermissionsGuideBox');

  const appSrc = readSrc('src/App.jsx');
  const navMapSrc = readSrc('src/utils/appViewNavigationMap.js');
  assert.ok(appSrc.includes("currentTab === 'tag-manager'") && navMapSrc.includes("'tag-manager':"), 'Alias tag-manager préservé');
});

await step('1.3 Raccourcis 1 clic « Gérer / Créer des badges » présents dans TabSecurity (Étape 1 PermissionsGuideBox), SystemAdminPanel, MemberProfileEditModal & CommandPaletteModal', () => {
  const guideSrc = readSrc('src/components/PermissionsGuideBox.jsx');
  const tabSecSrc = readSrc('src/components/association-settings/TabSecurity.jsx');
  assert.ok(tabSecSrc.includes('onOpenBadges={onNavigateToTagManager}') && guideSrc.includes('guidePermissions.step1Link'));

  const sysAdminSrc = readSrc('src/components/SystemAdminPanel.jsx');
  assert.ok(sysAdminSrc.includes("onNavigateToView('config-badges')") && sysAdminSrc.includes('badges.manageOrCreateShortcut'));

  const modalSrc = readSrc('src/components/admin/MemberProfileEditModal.jsx');
  const modalTagsSrc = readSrc('src/components/admin/MemberProfileTagsSection.jsx');
  assert.ok(modalSrc.includes('MemberProfileTagsSection') && modalTagsSrc.includes('badges.manageOrCreateShortcut'));

  const cmdSrc = readSrc('src/components/common/CommandPaletteModal.jsx');
  const cmdHelperSrc = readSrc('src/components/common/commandPaletteHelper.js');
  assert.ok(cmdSrc.includes('getAuthorizedCommandItems') && cmdHelperSrc.includes("item.tabId === 'config-badges'"));
});

// =========================================================================
// 2. Devise (`EUR | BRL`), Langue par défaut (`FR | PT-BR`) & Libellés légaux
// =========================================================================
await step('2.1 Priorité stricte de résolution linguistique (`?lang=` > `localStorage` > `defaultLanguage` association > navigateur > fr)', () => {
  const fromUrl = resolveEffectiveLanguage({ urlSearch: '?lang=fr', storedLanguage: 'pt', associationDefaultLanguage: 'pt', browserLanguage: 'pt-BR' });
  assert.equal(fromUrl.locale, 'fr');
  assert.equal(fromUrl.hasExplicitPreference, true);

  const fromStorage = resolveEffectiveLanguage({ urlSearch: '', storedLanguage: 'fr', associationDefaultLanguage: 'pt', browserLanguage: 'pt-BR' });
  assert.equal(fromStorage.locale, 'fr');
  assert.equal(fromStorage.hasExplicitPreference, true);

  const fromAssoc = resolveEffectiveLanguage({ urlSearch: '', storedLanguage: null, associationDefaultLanguage: 'pt', browserLanguage: 'fr-FR' });
  assert.equal(fromAssoc.locale, 'pt');
  assert.equal(fromAssoc.source, 'association');
  assert.equal(fromAssoc.hasExplicitPreference, false);

  const fromBrowser = resolveEffectiveLanguage({ urlSearch: '', storedLanguage: null, associationDefaultLanguage: null, browserLanguage: 'pt-BR' });
  assert.equal(fromBrowser.locale, 'pt');
  assert.equal(fromBrowser.source, 'browser');

  const langCtxSrc = readSrc('src/components/LanguageContext.jsx');
  assert.ok(langCtxSrc.includes('applyAssociationDefaultLanguage'), 'LanguageContext doit exposer applyAssociationDefaultLanguage');
});

await step('2.2 Sélecteurs Devise/Langue dans TabIdentity, resolveCurrencyCode & libellés légaux adaptatifs FR/EUR vs PT-BR/BRL', () => {
  const tabIdSrc = readSrc('src/components/association-settings/TabIdentity.jsx');
  assert.ok(tabIdSrc.includes('CurrencyLanguageCard'));
  assert.equal(resolveCurrencyCode({ publicTheme: { currency: 'BRL' } }), 'BRL');
  assert.equal(resolveCurrencyCode({ currency: 'EUR' }), 'EUR');

  const frLabels = resolveAdaptiveLegalLabels({ currency: 'EUR', defaultLanguage: 'fr' }, 'fr', (_k, f) => f || _k);
  assert.equal(frLabels.isBr, false);
  const brLabels = resolveAdaptiveLegalLabels({ currency: 'BRL', defaultLanguage: 'pt' }, 'pt', (_k, f) => f || _k);
  assert.equal(brLabels.isBr, true);
  assert.ok(brLabels.taxIdLabel.includes('CNPJ'));
  assert.ok(brLabels.defaultStructure.includes('Estatuto'));
});

// =========================================================================
// 3. Interrupteurs `TabModules`, Débridage `Afinador` & Nomenclature multi-univers
// =========================================================================
await step('3.1 Interrupteurs `mestre` indépendant, synchro `costumerie<->vestiaire`, `vitrine`, `monParcoursGlobal` & suppression `monParcoursAtelier`', () => {
  const adminCardSrc = readSrc('src/components/association-settings/modules/AdminPolesSwitchesCard.jsx');
  assert.ok(adminCardSrc.includes("key: 'mestre'"), 'Interrupteur explicite mestre attendu');
  assert.ok(!adminCardSrc.includes("if (key === 'pedagogie') next.mestre"), 'mestre ne doit plus dépendre de pedagogie');

  // Indépendance mestre vs pedagogie
  const modMestreOff = { pedagogie: true, mestre: false };
  assert.equal(isPoleEnabled('mestre', { enabledModules: modMestreOff }), false);
  assert.equal(isPoleEnabled('pedagogie', { enabledModules: modMestreOff }), true);
  assert.equal(isModuleEnabled('mestre-pedagogy-dashboard', 'pedagogie', { enabledModules: modMestreOff }), true);
  assert.equal(isModuleEnabled('mestre-repertoire', 'mestre', { enabledModules: modMestreOff }), false);

  // Synchro costumerie <-> vestiaire
  const normalizedCost = normalizeAssociationEnabledModules({ costumerie: false, vestiaire: true, monParcoursAtelier: true }, {});
  assert.equal(normalizedCost.costumerie, false);
  assert.equal(normalizedCost.vestiaire, false);
  assert.equal('monParcoursAtelier' in normalizedCost, false, 'Clé morte monParcoursAtelier nettoyée sans casser le doc');
  assert.equal(isPoleEnabled('costumerie', { enabledModules: normalizedCost }), false);
  assert.equal(isPoleEnabled('vestiaire', { enabledModules: normalizedCost }), false);

  // Synchro vitrine (satelliteApps.vitrine <-> enabledModules.vitrine)
  assert.equal(
    isPoleEnabled('vitrine', {
      enabledModules: { vitrine: true },
      associationData: { satelliteApps: { vitrine: false } }
    }),
    false
  );
  const normVitrine = normalizeAssociationEnabledModules({ vitrine: true }, {}, { satelliteApps: { vitrine: false } });
  assert.equal(normVitrine.vitrine, false);

  // Synchro monParcoursGlobal <-> memberTabsVisibility.monParcours
  const normParcours = normalizeAssociationEnabledModules({ monParcoursGlobal: true }, {}, { memberTabsVisibility: { monParcours: false } });
  assert.equal(normParcours.monParcoursGlobal, false);
  const visParcours = normalizeAssociationMemberTabsVisibility({ enabledModules: { monParcoursGlobal: false } }, {});
  assert.equal(visParcours.monParcours, false);
});

await step('3.2 Débridage d\'Afinador & neutralisation du verrou Maracatu dans la nomenclature', () => {
  const satSrc = readSrc('src/components/association-settings/modules/SatelliteAppsCard.jsx');
  const launcherSrc = readSrc('src/components/navigation/EcosystemAppLauncher.jsx');
  assert.ok(!satSrc.includes('comingSoon: true') && satSrc.includes("key: 'afinador'"), 'Afinador doit être débridé dans SatelliteAppsCard');
  assert.ok(!launcherSrc.includes('comingSoon: true') && launcherSrc.includes("key: 'afinador'"), 'Afinador doit être débridé dans EcosystemAppLauncher');

  const percSrc = readSrc('src/components/association-settings/organization/PercussionNomenclatureSection.jsx');
  assert.ok(percSrc.includes('getUniverseNomenclaturePresets') && percSrc.includes('getUniverseRolesList'), 'PercussionNomenclatureSection doit être multi-univers');
  const tamboursSrc = readSrc('src/components/association-settings/modules/TamboursNamingAccordion.jsx');
  assert.ok(tamboursSrc.includes('multiUniverseTitle') && tamboursSrc.includes("onNavigateToView('config-profile')"));
});

// =========================================================================
// 4. Callable RBAC serveur `manageAssociationConfig`, Verrou Anti-Escalade & Storage
// =========================================================================
const seedDb = () => createInMemoryDb({
  associations: {
    asso_a: {
      nom: 'Grupo Sol',
      groupId: 'asso_a',
      currency: 'EUR',
      defaultLanguage: 'fr',
      publicTheme: { primaryColor: '#8B2A1A' },
      tagsDisponibles: [
        { id: 'tag_agenda', nomM: 'Référent Agenda', nomF: 'Référente Agenda' },
        { id: 'tag_comms', nomM: 'Référent Comms', nomF: 'Référente Comms' },
        { id: 'tag_modules', nomM: 'Référent Médias', nomF: 'Référente Médias' },
        { id: 'tag_pres', nomM: 'Président', nomF: 'Présidente' }
      ],
      permissionsMatrice: {
        'config-agenda': ['tag_agenda'],
        'config-comms': ['tag_comms'],
        'config-modules': ['tag_modules']
      }
    },
    asso_b: { nom: 'Autre Groupe', groupId: 'asso_b' }
  },
  users: {
    u_agenda: { groupId: 'asso_a', role: 'membre', statutActuel: 'active', tags: ['tag_agenda'] },
    u_comms: { groupId: 'asso_a', role: 'membre', statutActuel: 'active', tags: ['tag_comms'] },
    u_modules_delegate: { groupId: 'asso_a', role: 'membre', statutActuel: 'active', tags: ['tag_modules'] },
    u_president_badge: { groupId: 'asso_a', role: 'membre', statutActuel: 'active', tags: ['tag_pres'] },
    u_sas_new: { groupId: 'asso_a', role: 'membre', isNew: true, statutActuel: 'pending', tags: ['tag_agenda'] },
    u_other_tenant: { groupId: 'asso_b', role: 'mestre', statutActuel: 'active', tags: [] },
    u_member_a: { groupId: 'asso_a', role: 'membre', statutActuel: 'active', niveau: 'debutant' },
    u_member_b: { groupId: 'asso_b', role: 'membre', statutActuel: 'active', niveau: 'debutant' }
  }
});

await step('4.1 Délégué `config-agenda` sauvegarde sa section sans erreur `private_settings`', async () => {
  const db = seedDb();
  const res = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_agenda' },
      data: {
        action: 'save_config_section',
        groupId: 'asso_a',
        section: 'config-agenda',
        assocPatch: { agendaEnableMaybeStatus: false, lieuxImportants: [{ id: 'l1', nom: 'Salle Nord' }] }
      }
    }
  });
  assert.equal(res.ok, true);
  assert.equal(db._get('associations', 'asso_a').agendaEnableMaybeStatus, false);
  assert.equal(db._get('associations/asso_a/private_settings', 'credentials'), undefined);
});

await step('4.2 Délégué `config-comms` sauvegarde ses paramètres + CRUD complet `automation_rules` (et ne peut pas écrire `helloAssoSignatureKey`)', async () => {
  const db = seedDb();
  const saveRes = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_comms' },
      data: {
        action: 'save_config_section',
        groupId: 'asso_a',
        section: 'config-comms',
        assocPatch: { emailSenderName: 'Grupo Sol' },
        credentialsPatch: { brevoListId: '42' }
      }
    }
  });
  assert.equal(saveRes.ok, true);
  assert.equal(db._get('associations', 'asso_a').emailSenderName, 'Grupo Sol');
  assert.equal(db._get('associations/asso_a/private_settings', 'credentials').brevoListId, '42');

  await assert.rejects(
    () => handleManageAssociationConfig({
      db,
      request: {
        auth: { uid: 'u_comms' },
        data: {
          action: 'save_config_section',
          groupId: 'asso_a',
          section: 'config-comms',
          credentialsPatch: { helloAssoSignatureKey: 'steal_me' }
        }
      }
    }),
    (err) => err.code === 'permission-denied'
  );

  const created = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_comms' },
      data: {
        action: 'create_automation_rule',
        groupId: 'asso_a',
        ruleData: { titre: 'Relance J-2', joursAvant: 2, isActive: true }
      }
    }
  });
  assert.ok(created.ok && created.id);

  const toggled = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_comms' },
      data: { action: 'toggle_automation_rule', groupId: 'asso_a', ruleId: created.id, isActive: false }
    }
  });
  assert.equal(toggled.isActive, false);

  const updated = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_comms' },
      data: {
        action: 'update_automation_rule',
        groupId: 'asso_a',
        ruleId: created.id,
        ruleData: { titre: 'Relance J-3', joursAvant: 3 }
      }
    }
  });
  assert.equal(updated.ok, true);
  assert.equal(db._get('associations/asso_a/automation_rules', created.id).titre, 'Relance J-3');

  const deleted = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_comms' },
      data: { action: 'delete_automation_rule', groupId: 'asso_a', ruleId: created.id }
    }
  });
  assert.equal(deleted.ok, true);
  assert.equal(db._get('associations/asso_a/automation_rules', created.id), undefined);
});

await step('4.3 Verrou Anti-Escalade STRICT : rejet `permission-denied` si un délégué non-exécutif touche `permissionsMatrice`, `enabledModules`, `appAccess` ou `config-security`', async () => {
  const db = seedDb();

  // Délégué config-agenda tente permissionsMatrice
  await assert.rejects(
    () => handleManageAssociationConfig({
      db,
      request: {
        auth: { uid: 'u_agenda' },
        data: {
          action: 'save_config_section',
          groupId: 'asso_a',
          section: 'config-security',
          assocPatch: { permissionsMatrice: { tresorerie: ['tag_agenda'] } }
        }
      }
    }),
    (err) => err.code === 'permission-denied'
  );

  // Délégué config-modules tente enabledModules ou appAccess (escalade bloquée)
  for (const forbiddenPatch of [
    { enabledModules: { tresorerie: false } },
    { appAccess: { vitrine: false } },
    { satelliteApps: { vitrine: false } },
    { permissionsMatrice: { config: ['tag_modules'] } }
  ]) {
    await assert.rejects(
      () => handleManageAssociationConfig({
        db,
        request: {
          auth: { uid: 'u_modules_delegate' },
          data: {
            action: 'save_config_section',
            groupId: 'asso_a',
            section: 'config-modules',
            assocPatch: forbiddenPatch
          }
        }
      }),
      (err) => err.code === 'permission-denied'
    );
  }

  // En revanche, le délégué config-modules peut modifier les champs non-exécutifs (ex. birthdayWidgetPosition)
  const okNonExec = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_modules_delegate' },
      data: {
        action: 'save_config_section',
        groupId: 'asso_a',
        section: 'config-modules',
        assocPatch: { birthdayWidgetPosition: 'top' }
      }
    }
  });
  assert.equal(okNonExec.ok, true);
});

await step('4.4 Rejet `permission-denied` cross-tenant (`groupId` différent) et sas (`isNew: true`) + succès Supervision Exécutive (devise BRL/pt, security, migration catégories cloisonnée)', async () => {
  const db = seedDb();

  // Cross-tenant (Mestre de asso_b sur asso_a)
  await assert.rejects(
    () => handleManageAssociationConfig({
      db,
      request: {
        auth: { uid: 'u_other_tenant' },
        data: { action: 'save_config_section', groupId: 'asso_a', section: 'config-identity', assocPatch: { nom: 'Hack' } }
      }
    }),
    (err) => err.code === 'permission-denied'
  );

  // Sas d'onboarding (`isNew: true`)
  await assert.rejects(
    () => handleManageAssociationConfig({
      db,
      request: {
        auth: { uid: 'u_sas_new' },
        data: { action: 'save_config_section', groupId: 'asso_a', section: 'config-agenda', assocPatch: { agendaRequireInstrument: true } }
      }
    }),
    (err) => err.code === 'permission-denied'
  );

  // Supervision Exécutive (badge officiel Président) sauvegarde devise BRL + langue pt
  const idRes = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_president_badge' },
      data: {
        action: 'save_config_section',
        groupId: 'asso_a',
        section: 'config-identity',
        assocPatch: { currency: 'BRL', defaultLanguage: 'pt' }
      }
    }
  });
  assert.equal(idRes.ok, true);
  assert.equal(db._get('associations', 'asso_a').currency, 'BRL');
  assert.equal(db._get('associations', 'asso_a').publicTheme.currency, 'BRL');
  assert.equal(db._get('associations', 'asso_a').defaultLanguage, 'pt');

  // Supervision Exécutive sauvegarde permissionsMatrice & enabledModules + migration catégories cloisonnée
  const secRes = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_president_badge' },
      data: {
        action: 'save_config_section',
        groupId: 'asso_a',
        section: 'config-security',
        assocPatch: { permissionsMatrice: { 'config-agenda': ['tag_agenda'] } }
      }
    }
  });
  assert.equal(secRes.ok, true);

  const profRes = await handleManageAssociationConfig({
    db,
    request: {
      auth: { uid: 'u_president_badge' },
      data: {
        action: 'save_config_section',
        groupId: 'asso_a',
        section: 'config-profile',
        assocPatch: { customCategories: ['La relève', 'La référence'] },
        migrateCategories: true
      }
    }
  });
  assert.equal(profRes.migratedUsers, 1);
  assert.equal(db._get('users', 'u_member_a').niveau, 'La relève');
  assert.equal(db._get('users', 'u_member_b').niveau, 'debutant', 'Aucun utilisateur d\'un autre groupId ne doit être migré');
});

await step('4.5 Simulateur Mode Démo (`manageAssociationConfig`), garde `private_settings` & chemin Storage `shareUtils.js`', () => {
  const memStorage = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
    setItem: (k, v) => memStorage.set(k, String(v)),
    removeItem: (k) => memStorage.delete(k)
  };
  globalThis.window = { dispatchEvent: () => {}, location: { href: '', pathname: '/demo', search: '' } };
  globalThis.CustomEvent = class CustomEvent {
    constructor(name, init) {
      this.type = name;
      this.detail = init?.detail;
    }
  };
  initDemoSession();
  try {
    const demoUser = getDemoAuthUser();
    const demoProfile = getDemoDoc('users', demoUser.uid);
    const groupId = demoProfile.groupId;

    const demoSave = simulateDemoCallable('manageAssociationConfig', {
      action: 'save_config_section',
      groupId,
      section: 'config-identity',
      assocPatch: { currency: 'BRL', defaultLanguage: 'pt' }
    });
    assert.equal(demoSave.ok, true);
    assert.equal(getDemoDoc('associations', groupId).currency, 'BRL');

    const demoRule = simulateDemoCallable('manageAssociationConfig', {
      action: 'create_automation_rule',
      groupId,
      ruleData: { titre: 'Test Démo' }
    });
    assert.ok(demoRule.ok && demoRule.id);

    // Simuler un délégué non-exécutif en Mode Démo : escalade refusée
    setDemoDoc('users', demoUser.uid, { ...demoProfile, role: 'membre', isSystemAdmin: false, tags: ['tag_agenda'] });
    assert.throws(
      () => simulateDemoCallable('manageAssociationConfig', {
        action: 'save_config_section',
        groupId,
        section: 'config-security',
        assocPatch: { permissionsMatrice: {} }
      }),
      (err) => err.code === 'permission-denied'
    );
  } finally {
    exitDemoMode();
    delete globalThis.window;
    delete globalThis.sessionStorage;
  }

  const settingsHookSrc = readSrc('src/hooks/useAssociationSettings.js');
  assert.ok(settingsHookSrc.includes('if (canManageTreasury)'), 'useAssociationSettings doit garder private_settings par canManageTreasury');
  assert.ok(settingsHookSrc.includes('saveAssociationConfigSection'), 'useAssociationSettings doit passer par manageAssociationConfig');

  const sealPaths = getCombinedSealStoragePaths('grupo_teste');
  assert.equal(sealPaths.anyPrimary, 'associations/grupo_teste/brandings/combined-logo.png');
  assert.equal(sealPaths.maskablePrimary, 'associations/grupo_teste/brandings/combined-logo-maskable.png');
});

// =========================================================================
// 5. Purge RGPD, 16 Gardes `uid || isDemoMode()` & Parité FR/PT-BR
// =========================================================================
await step('5.1 Purge RGPD : 0 occurrence de `julian.bzh` et 0 repli `' + 'Maracatu Na Chuva' + '` / `Roda de Maracatu` dans `src/` hors démo', () => {
  const demoExempt = new Set([
    path.normalize('src/data/demoData.js'),
    path.normalize('src/demo/demoManager.js'),
    path.normalize('src/components/demo/DemoTopBanner.jsx')
  ]);
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'locales', 'dist'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx)$/.test(entry.name)) {
        const rel = path.normalize(path.relative(ROOT, full));
        const txt = fs.readFileSync(full, 'utf8');
        assert.equal(/julian\.bzh/i.test(txt), false, `julian.bzh détecté dans ${rel}`);
        assert.equal(/Roda de Maracatu/i.test(txt), false, `Roda de Maracatu détecté dans ${rel}`);
        if (!demoExempt.has(rel)) {
          assert.equal(/Maracatu Na Chuva/i.test(txt), false, `Repli Maracatu Na Chuva détecté dans ${rel}`);
        }
      }
    }
  };
  walk(path.join(ROOT, 'src'));
});

await step('5.2 16/16 points d\'écoute protégés par `uid` + `isDemoMode()`', () => {
  const guardedFiles = [
    'src/components/Dashboard.jsx',
    'src/components/WidgetAnniversaires.jsx',
    'src/components/WidgetMotMestre.jsx',
    'src/components/WidgetTreasury.jsx',
    'src/components/dashboard/WidgetValidations.jsx',
    'src/components/forum/WidgetZapPanel.jsx',
    'src/hooks/useAnnoncesData.js',
    'src/hooks/useAutomationRules.js',
    'src/hooks/useGameRepertoire.js',
    'src/hooks/useActiveGameRoom.js',
    'src/hooks/useAssociationCloudConfig.js',
    'src/hooks/usePresence.js',
    'src/context/ViewSimulatorContext.jsx',
    'src/components/association-settings/AutomationTargetTagsSelector.jsx',
    'src/components/association-settings/TabCommunication.jsx'
  ];

  for (const rel of guardedFiles) {
    const txt = readSrc(rel);
    assert.ok(txt.includes('isDemoMode()'), `Garde isDemoMode() absente dans ${rel}`);
    assert.ok(txt.includes('auth?.currentUser?.uid'), `Garde auth?.currentUser?.uid absente dans ${rel}`);
  }
  const dashSrc = readSrc('src/components/Dashboard.jsx');
  const dashMatches = dashSrc.match(/if\s*\(!profileData\?\.groupId\s*\|\|\s*!hasAuthSession\)/g) || [];
  assert.equal(dashMatches.length, 3, 'Les 3 useEffect de Dashboard.jsx doivent être gardés par hasAuthSession');
});

await step('5.3 Parité stricte 1:1 des dictionnaires `fr.js` <-> `pt.js` + clés Lot 9.1', () => {
  const collectKeys = (obj, prefix = '', out = new Set()) => {
    for (const [k, v] of Object.entries(obj || {})) {
      const p = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) collectKeys(v, p, out);
      else out.add(p);
    }
    return out;
  };
  const frKeys = collectKeys(fr);
  const ptKeys = collectKeys(pt);
  const onlyFr = [...frKeys].filter((k) => !ptKeys.has(k));
  const onlyPt = [...ptKeys].filter((k) => !frKeys.has(k));
  assert.equal(onlyFr.length, 0, `Clés FR manquantes en PT : ${onlyFr.join(', ')}`);
  assert.equal(onlyPt.length, 0, `Clés PT manquantes en FR : ${onlyPt.join(', ')}`);
  assert.equal(fr.poles.tabConfigBadges, 'Badges');
  assert.equal(pt.poles.tabConfigBadges, 'Insígnias');
  assert.equal(fr.badges.manageOrCreateShortcut, 'Gérer / Créer des badges');
  assert.equal(pt.badges.manageOrCreateShortcut, 'Gerenciar / Criar insígnias');
});

console.log(`\n🎉 CERTIFICATION LOT 9.1 RÉUSSIE : ${passed}/${passed} suites PASS !\n`);
