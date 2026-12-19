/**
 * Tests unitaires — Pôle Diffusion CRM `v1.8.9` :
 * 1. Symétrie exacte Front ESM (`src/utils/diffusionFollowUpUtils.js`) / Back CJS (`functions/diffusion/diffusionFollowUpCalc.js`) ;
 * 2. `getFollowUpDueContacts` (exclusions strictes) ;
 * 3. Idempotence `sent` (zéro double avancement `contact_1 -> relance_2` ; fin de cycle `relance_2` vide `date_prochaine_relance`) ;
 * 4. Campagne Brevo HTTP `404` -> réinitialisation propre `'none'` sans crash ;
 * 5. Matching e-mail insensible à la casse (`Festivalbeltan@Gmail.com` vs `festivalbeltan@gmail.com`), préservation `'manual'` ;
 * 6. Découpage `WriteBatch` <= 400 + alerte de cumul quotidien `> diffusionDailyQuotaWarnThreshold` ;
 * 7. RBAC `save_automation_settings` (pôle Diffusion sans clé Brevo), Cron isolé, Frontière `functions/` sans `../src/`, Démo, FR/PT 1:1 & plafonds Anti-Monolithe.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  addDelayToDate as addDelayFront,
  getFollowUpDueContacts,
  computeDailyQuotaWarnings,
  normalizeDiffusionAutomationSettings
} from '../src/utils/diffusionFollowUpUtils.js';
import {
  resolveContactPromotionOnSent as resolvePromoFront,
  resolveContactResetOnCampaign404 as resolveReset404Front
} from '../src/utils/diffusionSentPromotionUtils.js';
import { buildDemoDiffusionData, DEMO_DIFFUSION_BREVO_SUMMARY } from '../src/data/demoDiffusionData.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';

const require = createRequire(import.meta.url);
const { addDelayToDate: addDelayBack } = require('../functions/diffusion/diffusionFollowUpCalc.js');
const {
  resolveContactPromotionOnSent: resolvePromoBack,
  resolveContactResetOnCampaign404: resolveReset404Back
} = require('../functions/diffusion/diffusionSentPromotionHelper.js');
const {
  commitFirestoreUpdatesInChunks,
  syncAssociationDiffusionBrevo
} = require('../functions/diffusion/diffusionBrevoReportSync.js');
const { runDailyDiffusionBrevoCron } = require('../functions/diffusion/diffusionBrevoCronHelper.js');
const { executeDiffusionBrevoCampaignAction } = require('../functions/helpers/diffusionBrevoCampaignHelper.js');

// ============================================================================
// 1. Symétrie exacte ESM / CJS (`addDelayToDate` sur 7, 14, 20, 45 jours)
// ============================================================================
for (const delay of [7, 14, 20, 45]) {
  for (const mode of ['business', 'calendar']) {
    for (const base of ['2026-12-18', '2027-01-04', '2027-02-26', '2027-05-01T09:30:00Z']) {
      const f = addDelayFront(base, delay, mode);
      const b = addDelayBack(base, delay, mode);
      assert.equal(f, b, `Symétrie addDelayToDate(${base}, ${delay}, ${mode}) : ${f} !== ${b}`);
      assert.match(f, /^\d{4}-\d{2}-\d{2}$/);
    }
  }
}
// Vérifications calendaires exactes (2027-01-04 est lundi)
assert.equal(addDelayFront('2027-01-04', 7, 'calendar'), '2027-01-11');
assert.equal(addDelayFront('2027-01-04', 7, 'business'), '2027-01-13'); // +5j=Lun11, +6j=Mar12, +7j=Mer13
assert.equal(addDelayFront('2027-01-04', 20, 'business'), '2027-02-01');

// Bornage des réglages
const normSettings = normalizeDiffusionAutomationSettings({
  diffusionFollowUpDelayDays: 999,
  diffusionFollowUpDayMode: 'invalid',
  diffusionDailyQuotaWarnThreshold: 5
});
assert.equal(normSettings.diffusionFollowUpDelayDays, 180);
assert.equal(normSettings.diffusionFollowUpDayMode, 'business');
assert.equal(normSettings.diffusionDailyQuotaWarnThreshold, 10);

// ============================================================================
// 2. `getFollowUpDueContacts` — exclusions strictes
// ============================================================================
const refToday = '2026-12-19';
const dueInputContacts = [
  { id: 'ok_1', email: 'ok1@test.fr', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-10', ne_pas_relancer: false, envoi_programme_statut: 'envoye' },
  { id: 'ok_2', email: 'ok2@test.fr', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-19', ne_pas_relancer: false, envoi_programme_statut: 'none' },
  { id: 'ex_future', email: 'fut@test.fr', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-20', ne_pas_relancer: false },
  { id: 'ex_blocked', email: 'blk@test.fr', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-01', ne_pas_relancer: true },
  { id: 'ex_n1', email: 'n1@test.fr', statut_prospection: 'interesse_n1', date_prochaine_relance: '2026-12-01', ne_pas_relancer: false },
  { id: 'ex_r2', email: 'r2@test.fr', statut_prospection: 'relance_2', date_prochaine_relance: '2026-12-01', ne_pas_relancer: false },
  { id: 'ex_booked', email: 'book@test.fr', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-01', ne_pas_relancer: false },
  { id: 'ex_inprog', email: 'wip@test.fr', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-01', ne_pas_relancer: false },
  { id: 'ex_sched', email: 'sch@test.fr', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-01', ne_pas_relancer: false, envoi_programme_statut: 'programme_brevo' },
  { id: 'ex_draft', email: 'drf@test.fr', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-01', ne_pas_relancer: false, envoi_programme_statut: 'brouillon_brevo' },
  { id: 'ex_nomail', email: '', statut_prospection: 'contact_1', date_prochaine_relance: '2026-12-01', ne_pas_relancer: false }
];
const dueGigs = [
  { id: 'g_booked', contactId: 'ex_booked', status: '4_contrat_envoye' },
  { id: 'g_inprog', contactId: 'ex_inprog', status: '2_option' }
];
const dueResult = getFollowUpDueContacts(dueInputContacts, dueGigs, refToday);
assert.deepEqual(dueResult.map((c) => c.id), ['ok_1', 'ok_2']);

// ============================================================================
// 3. Idempotence `sent` & fin de cycle `relance_2` (Front + Back identiques)
// ============================================================================
const contactFirst = {
  id: 'c1',
  statut_prospection: 'non_contacte',
  envoi_programme_statut: 'programme_brevo',
  envoi_programme_campagne_id: '701',
  envoi_programme_modele: 'contact_1',
  relance_delai_jours: 14,
  relance_mode_jours: 'business'
};
const promo1Front = resolvePromoFront(contactFirst, { campaignId: '701', sentDateIso: '2027-01-04T09:30:00Z' });
const promo1Back = resolvePromoBack(contactFirst, { campaignId: '701', sentDateIso: '2027-01-04T09:30:00Z' });
assert.deepEqual(promo1Front, promo1Back);
assert.equal(promo1Front.alreadyPromoted, false);
assert.equal(promo1Front.patch.statut_prospection, 'contact_1');
assert.equal(promo1Front.patch.envoi_programme_promu_id, '701');
assert.equal(promo1Front.patch.date_dernier_contact, '2027-01-04');
assert.equal(promo1Front.patch.date_prochaine_relance, addDelayFront('2027-01-04', 14, 'business'));

// 2e appel sur le MÊME campaignId '701' -> STRICTEMENT idempotent (n'avance jamais vers relance_2)
const afterPromo1 = { ...contactFirst, ...promo1Front.patch };
const promo2Front = resolvePromoFront(afterPromo1, { campaignId: '701', sentDateIso: '2027-01-04T09:30:00Z' });
const promo2Back = resolvePromoBack(afterPromo1, { campaignId: '701', sentDateIso: '2027-01-04T09:30:00Z' });
assert.equal(promo2Front.alreadyPromoted, true);
assert.equal(promo2Front.patch, null);
assert.equal(promo2Back.alreadyPromoted, true);
assert.equal(promo2Back.patch, null);

// Relance 2 confirmée -> passe à relance_2 ET vide date_prochaine_relance: ''
const contactRelance2 = {
  id: 'c2',
  statut_prospection: 'contact_1',
  date_prochaine_relance: '2027-01-20',
  envoi_programme_statut: 'programme_brevo',
  envoi_programme_campagne_id: '702',
  envoi_programme_modele: 'relance_2'
};
const promoR2 = resolvePromoBack(contactRelance2, { campaignId: '702', sentDateIso: '2027-01-22T10:00:00Z' });
assert.equal(promoR2.patch.statut_prospection, 'relance_2');
assert.equal(promoR2.patch.date_prochaine_relance, '');
assert.equal(promoR2.patch.envoi_programme_promu_id, '702');
assert.deepEqual(resolveReset404Front(), resolveReset404Back());

// ============================================================================
// 4 & 5. Sync serveur : HTTP 404, matching insensible à la casse, préservation `'manual'`
// ============================================================================
function createStatefulMockDb({ users = {}, associations = {}, credentials = {}, contactsByGroup = {} } = {}) {
  const batchSizes = [];
  const assocStore = structuredClone(associations);
  const contactStore = structuredClone(contactsByGroup);

  const makeContactRef = (groupId, id) => ({
    __type: 'contact',
    groupId,
    id
  });

  const makeAssocRef = (groupId) => ({
    id: groupId,
    async get() {
      const val = assocStore[groupId];
      return { exists: val !== undefined, id: groupId, data: () => val };
    },
    async set(patch, opts = {}) {
      assocStore[groupId] = opts.merge ? { ...(assocStore[groupId] || {}), ...patch } : { ...patch };
    },
    collection(subName) {
      if (subName === 'private_settings') {
        return {
          doc: () => ({
            async get() {
              const val = credentials[groupId];
              return { exists: val !== undefined, data: () => val };
            }
          })
        };
      }
      if (subName === 'contacts_diffusion') {
        return {
          async get() {
            const list = contactStore[groupId] || [];
            return {
              docs: list.map((c) => ({
                id: c.id,
                ref: makeContactRef(groupId, c.id),
                data: () => c
              }))
            };
          }
        };
      }
      throw new Error(`Subcollection mock non gérée : ${subName}`);
    }
  });

  return {
    batchSizes,
    assocStore,
    contactStore,
    batch() {
      const ops = [];
      return {
        update(ref, patch) { ops.push({ ref, patch }); },
        async commit() {
          batchSizes.push(ops.length);
          for (const { ref, patch } of ops) {
            const list = contactStore[ref.groupId] || [];
            const idx = list.findIndex((item) => item.id === ref.id);
            if (idx >= 0) list[idx] = { ...list[idx], ...patch };
          }
        }
      };
    },
    collection(name) {
      if (name === 'users') {
        return {
          doc: (uid) => ({
            async get() {
              const val = users[uid];
              return { exists: val !== undefined, id: uid, data: () => val };
            }
          })
        };
      }
      if (name === 'associations') {
        return {
          doc: (groupId) => makeAssocRef(groupId),
          async get() {
            return {
              docs: Object.keys(assocStore).map((gid) => ({
                id: gid,
                ref: makeAssocRef(gid),
                data: () => assocStore[gid]
              }))
            };
          }
        };
      }
      throw new Error(`Collection mock non gérée : ${name}`);
    }
  };
}

const syncDb = createStatefulMockDb({
  users: { uid_diff: { groupId: 'groupe_alpha', role: 'member', tags: ['Diffusion'], statutActuel: 'active' } },
  associations: {
    groupe_alpha: { nom: 'Collectif Alpha', diffusionFollowUpEnabled: true, diffusionFollowUpDelayDays: 20, diffusionFollowUpDayMode: 'business' }
  },
  credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-alpha-real' } },
  contactsByGroup: {
    groupe_alpha: [
      {
        id: 'c_404',
        email: 'deletedcamp@test.fr',
        statut_prospection: 'non_contacte',
        envoi_programme_statut: 'programme_brevo',
        envoi_programme_date: '2027-01-10T09:30',
        envoi_programme_campagne_id: '4040',
        envoi_programme_modele: 'contact_1'
      },
      {
        id: 'c_sent',
        email: 'sentok@test.fr',
        statut_prospection: 'non_contacte',
        envoi_programme_statut: 'programme_brevo',
        envoi_programme_date: '2027-01-05T09:30',
        envoi_programme_campagne_id: '8801',
        envoi_programme_modele: 'contact_1'
      },
      {
        id: 'c_case_unsub',
        email: 'Festivalbeltan@Gmail.com',
        statut_prospection: 'contact_1',
        ne_pas_relancer: false,
        envoi_programme_statut: 'programme_brevo',
        envoi_programme_campagne_id: '8802'
      },
      {
        id: 'c_manual_keep',
        email: 'ManualKeep@Test.Org',
        statut_prospection: 'contact_1',
        ne_pas_relancer: true,
        brevo_raison_blocage: 'manual'
      },
      {
        id: 'c_smtp_bounce',
        email: 'HardBounce@Ville.Fr',
        statut_prospection: 'contact_1',
        ne_pas_relancer: false
      }
    ]
  }
});

const mockSyncFetch = async (url) => {
  if (url.includes('/emailCampaigns/4040')) return { ok: false, status: 404, async json() { return { message: 'Not found' }; } };
  if (url.includes('/emailCampaigns/8801')) {
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          status: 'sent',
          sentDate: '2027-01-05T09:32:00Z',
          statistics: { globalStats: { sent: 20, delivered: 19, uniqueViews: 10, uniqueClicks: 4, hardBounces: 1, softBounces: 0, unsubscriptions: 1, complaints: 0 } }
        };
      }
    };
  }
  if (url.includes('/emailCampaigns/8802')) return { ok: true, status: 200, async json() { return { status: 'queued' }; } };
  if (url.includes('/v3/contacts?')) {
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          contacts: [
            { email: 'festivalbeltan@gmail.com', emailBlacklisted: true },
            { email: 'manualkeep@test.org', emailBlacklisted: true }
          ]
        };
      }
    };
  }
  if (url.includes('/v3/smtp/blockedContacts')) {
    return {
      ok: true,
      status: 200,
      async json() {
        return { contacts: [{ email: 'hardbounce@ville.fr', reason: { code: 'hardBounce', message: 'Invalid domain' } }] };
      }
    };
  }
  return { ok: false, status: 404, async json() { return {}; } };
};

const syncRes = await syncAssociationDiffusionBrevo({
  db: syncDb,
  groupId: 'groupe_alpha',
  apiKey: 'xkeysib-alpha-real',
  fetchFn: mockSyncFetch,
  nowIso: '2027-01-06T07:30:00.000Z'
});
assert.equal(syncRes.ok, true);
assert.equal(syncRes.promotedCount, 1);
assert.equal(syncRes.reset404Count, 1);
assert.equal(syncRes.autoBlockedNewly, 2);

const byId = Object.fromEntries(syncDb.contactStore.groupe_alpha.map((c) => [c.id, c]));
assert.equal(byId.c_404.envoi_programme_statut, 'none', 'Campagne 404 doit réinitialiser envoi_programme_statut à none');
assert.equal(byId.c_404.envoi_programme_campagne_id, '');
assert.equal(byId.c_404.statut_prospection, 'non_contacte', 'Campagne 404 ne doit jamais avancer le voyant');
assert.equal(byId.c_sent.statut_prospection, 'contact_1');
assert.equal(byId.c_sent.date_prochaine_relance, addDelayBack('2027-01-05', 20, 'business'));
assert.equal(byId.c_case_unsub.ne_pas_relancer, true, 'Matching insensible à la casse requis');
assert.equal(byId.c_case_unsub.brevo_raison_blocage, 'unsubscribed');
assert.equal(byId.c_case_unsub.envoi_programme_statut, 'none', 'Nettoyage programmation en attente sur fiche bloquée');
assert.equal(byId.c_manual_keep.brevo_raison_blocage, 'manual', 'Ne jamais écraser brevo_raison_blocage manual');
assert.equal(byId.c_smtp_bounce.ne_pas_relancer, true);
assert.equal(byId.c_smtp_bounce.brevo_raison_blocage, 'hard_bounce');
assert.equal(syncDb.assocStore.groupe_alpha.diffusionBrevoSummary.totalSent, 20);
assert.equal(syncDb.assocStore.groupe_alpha.diffusionBrevoSummary.totalAutoBlocked, 2);

// ============================================================================
// 6. Découpage WriteBatch <= 400 & alerte cumul quotidien
// ============================================================================
const bulkDb = createStatefulMockDb({ associations: { g1: {} }, contactsByGroup: { g1: [] } });
const bigUpdates = Array.from({ length: 850 }, (_, idx) => ({
  ref: { __type: 'contact', groupId: 'g1', id: `c_${idx}` },
  patch: { ne_pas_relancer: true }
}));
const committedBatches = await commitFirestoreUpdatesInChunks(bulkDb, bigUpdates, 400);
assert.equal(committedBatches, 3);
assert.deepEqual(bulkDb.batchSizes, [400, 400, 50]);

const existingScheduled = Array.from({ length: 185 }, (_, i) => ({
  id: `ex_${i}`,
  envoi_programme_statut: 'programme_brevo',
  envoi_programme_date: '2027-01-12T09:30'
}));
const plannedLots = [
  { scheduledDateIso: '2027-01-12T09:30', contacts: Array.from({ length: 20 }, (_, i) => ({ id: `new_${i}` })) },
  { scheduledDateIso: '2027-01-13T09:30', contacts: Array.from({ length: 20 }, (_, i) => ({ id: `ok_${i}` })) }
];
const quotaWarnings = computeDailyQuotaWarnings(plannedLots, existingScheduled, 200);
assert.equal(quotaWarnings.length, 1);
assert.equal(quotaWarnings[0].dateIso, '2027-01-12');
assert.equal(quotaWarnings[0].existingCount, 185);
assert.equal(quotaWarnings[0].plannedCount, 20);
assert.equal(quotaWarnings[0].totalCount, 205);

// ============================================================================
// 7. RBAC `save_automation_settings`, Cron isolé, Frontière `functions/`, Démo & Gouvernance
// ============================================================================
const noKeyDb = createStatefulMockDb({
  users: { uid_diff: { groupId: 'groupe_sans_cle', role: 'member', tags: ['Diffusion'], statutActuel: 'active' } },
  associations: { groupe_sans_cle: { nom: 'Groupe Sans Clé' } },
  credentials: {}
});
const saveSettingsRes = await executeDiffusionBrevoCampaignAction({
  db: noKeyDb,
  uid: 'uid_diff',
  data: {
    groupId: 'groupe_sans_cle',
    action: 'save_automation_settings',
    settings: {
      diffusionFollowUpEnabled: true,
      diffusionFollowUpDelayDays: 30,
      diffusionFollowUpDayMode: 'calendar',
      diffusionFollowUpTemplateId: '102',
      diffusionAutoSyncBrevoEnabled: true,
      diffusionDailyQuotaWarnThreshold: 150
    }
  }
});
assert.equal(saveSettingsRes.ok, true);
assert.equal(noKeyDb.assocStore.groupe_sans_cle.diffusionFollowUpDelayDays, 30);
assert.equal(noKeyDb.assocStore.groupe_sans_cle.diffusionDailyQuotaWarnThreshold, 150);

// Cron quotidien : traite groupe_alpha actif et saute groupe_sans_cle
const cronSummary = await runDailyDiffusionBrevoCron({
  db: syncDb,
  fetchFn: mockSyncFetch,
  nowMs: Date.parse('2027-01-07T06:30:00Z')
});
assert.equal(cronSummary.processed, 1);
assert.equal(cronSummary.errors, 0);

// Vérification stricte : AUCUN fichier sous `functions/` ne doit importer `../src/`
function walkJsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJsFiles(full));
    else if (/\.(c|m)?js$/.test(entry.name)) out.push(full);
  }
  return out;
}
for (const fnFile of walkJsFiles('functions')) {
  const txt = fs.readFileSync(fnFile, 'utf8');
  assert.equal(/(?:require\s*\(\s*['"]|from\s*['"])[^'"]*\.\.\/src\//.test(txt), false, `Interdit : ${fnFile} importe depuis ../src/`);
}

// Démo `v1.8.9`
const demo = buildDemoDiffusionData('demo_group');
assert.ok(demo.contactsDiffusion.some((c) => c.brevo_raison_blocage === 'unsubscribed'));
assert.ok(demo.contactsDiffusion.some((c) => c.brevo_raison_blocage === 'hard_bounce'));
assert.ok(getFollowUpDueContacts(demo.contactsDiffusion, demo.gigsPipeline, '2026-12-19').length >= 2);
assert.ok(DEMO_DIFFUSION_BREVO_SUMMARY.totalSent > 0);

// Parité FR/PT 1:1
function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) keys.push(...flattenKeys(v, full));
    else keys.push(full);
  }
  return keys.sort();
}
assert.deepEqual(flattenKeys(fr.diffusion.crm), flattenKeys(pt.diffusion.crm));

// Plafonds Anti-Monolithe des nouveaux fichiers v1.8.9
const ceilings = [
  ['src/utils/diffusionFollowUpUtils.js', 115],
  ['src/utils/diffusionSentPromotionUtils.js', 155],
  ['src/utils/diffusionBrevoNormalizers.js', 155],
  ['src/hooks/useDiffusionContactsOrchestrator.js', 155],
  ['functions/diffusion/diffusionFollowUpCalc.js', 90],
  ['functions/diffusion/diffusionSentPromotionHelper.js', 155],
  ['functions/diffusion/diffusionBrevoBlacklistHelper.js', 150],
  ['functions/diffusion/diffusionBrevoAnalyticsHelper.js', 150],
  ['functions/diffusion/diffusionBrevoReportSync.js', 155],
  ['functions/diffusion/diffusionBrevoCronHelper.js', 155],
  ['src/components/diffusion/DiffusionAutomationSettingsModal.jsx', 140],
  ['src/components/diffusion/DiffusionAutomationSettingsFields.jsx', 155],
  ['src/components/diffusion/DiffusionAnalyticsStrip.jsx', 115],
  ['src/components/diffusion/DiffusionWaveFollowUpSection.jsx', 155],
  ['src/data/demoDiffusionContactsExtra.js', 155]
];
for (const [file, maxLines] of ceilings) {
  const txt = fs.readFileSync(file, 'utf8');
  const lines = countUsefulLines(txt);
  assert.ok(lines <= maxLines, `${file} dépasse son plafond (${lines} > ${maxLines} L utiles)`);
  assert.equal(/samambaia/i.test(txt), false, `Zéro référence samambaia dans ${file}`);
}

console.log('✅ Tous les tests Diffusion CRM v1.8.9 (relances configurables, synchro Brevo, idempotence & garde-fous) sont PASS.');
