/**
 * Tests unitaires — Pôle Diffusion CRM :
 * 1. `computeBusinessDaySlots` (`tue_thu` & `mon_fri`, saut week-ends, garde +30 min aujourd'hui) ;
 * 2. `resolveNextOccurrenceOfMonth` (cible `'05'` en déc. 2026 -> mai 2027 ; cible `'02'` en juin 2027 -> fév. 2028) ;
 * 3. `partitionContactsByTargetMonth` & les 3 modes `mismatchPolicy` (`defer_to_target_month`, `exclude`, `force_now`) ;
 * 4. Non-passage à `contact_1` lors de la programmation, puis promotion vers `contact_1` / `relance_2` uniquement sur `status === 'sent'` (sans rétrograder `interesse_n1`) ;
 * 5. Garde `create_scheduled` (refus sans `confirmSchedule: true` ou date passée / < 15 min), `get_campaign_statuses` et `create_draft` toujours sans `scheduledAt`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {
  DEFAULT_BATCH_SIZE,
  computeBusinessDaySlots,
  resolveNextOccurrenceOfMonth,
  partitionContactsByTargetMonth,
  buildWavePlan,
  resolveContactUpdateOnCampaignSent
} from '../src/utils/diffusionWaveScheduleUtils.js';
import {
  normalizeScheduledSendStatus,
  normalizeScheduledSendModel,
  isContactScheduled,
  matchesQuickProspectFilter
} from '../src/utils/diffusionProspectUtils.js';
import { buildDemoDiffusionData } from '../src/data/demoDiffusionData.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';

const require = createRequire(import.meta.url);
const { executeDiffusionBrevoCampaignAction } = require('../functions/helpers/diffusionBrevoCampaignHelper.js');

function createMockDb({ users = {}, associations = {}, credentials = {} } = {}) {
  const docWrap = (path, getObj) => ({
    path,
    async get() {
      const val = getObj();
      return { exists: val !== undefined, id: path.split('/').pop(), data: () => val };
    }
  });
  return {
    collection(name) {
      if (name === 'users') return { doc: (uid) => docWrap(`users/${uid}`, () => users[uid]) };
      if (name === 'associations') {
        return {
          doc: (groupId) => ({
            ...docWrap(`associations/${groupId}`, () => associations[groupId]),
            collection(subName) {
              if (subName === 'private_settings') {
                return { doc: (docId) => docWrap(`associations/${groupId}/private_settings/${docId}`, () => credentials[groupId]) };
              }
              throw new Error(`Sous-collection mock non gérée : ${subName}`);
            }
          })
        };
      }
      throw new Error(`Collection mock non gérée : ${name}`);
    }
  };
}

// ============================================================================
// 1. `computeBusinessDaySlots` (`tue_thu`, `mon_fri`, week-ends, garde +30 min)
// ============================================================================
assert.equal(DEFAULT_BATCH_SIZE, 20);

// 2027-01-04 est un lundi -> en `tue_thu`, 4 lots = Mar 05, Mer 06, Jeu 07, Mar 12
const tueThuSlots = computeBusinessDaySlots('2027-01-04', '09:30', 4, 'tue_thu', new Date(2026, 11, 19, 8, 0));
assert.deepEqual(
  tueThuSlots.map((s) => s.scheduledDateIso),
  ['2027-01-05T09:30', '2027-01-06T09:30', '2027-01-07T09:30', '2027-01-12T09:30']
);
assert.equal(tueThuSlots[0].label, 'Mar 05/01 à 09:30');
assert.match(tueThuSlots[0].scheduledAtIso, /^2027-01-05T09:30:00(?:Z|[+-]\d{2}:\d{2})$/);

// 2027-01-08 est un vendredi -> en `mon_fri`, 3 lots = Ven 08, Lun 11 (saut Sam 09 & Dim 10), Mar 12
const monFriSlots = computeBusinessDaySlots('2027-01-08', '10:00', 3, 'mon_fri', new Date(2026, 11, 19, 8, 0));
assert.deepEqual(
  monFriSlots.map((s) => s.scheduledDateIso),
  ['2027-01-08T10:00', '2027-01-11T10:00', '2027-01-12T10:00']
);

// Garde +30 min quand la date choisie est aujourd'hui (Mardi 05/01/2027 à 09:20 -> 09:30 décalé à 09:50)
const todayRef = new Date(2027, 0, 5, 9, 20, 0, 0);
const bumpedSlots = computeBusinessDaySlots('2027-01-05', '09:30', 1, 'tue_thu', todayRef);
assert.equal(bumpedSlots[0].scheduledDateIso, '2027-01-05T09:50');

// ============================================================================
// 2. `resolveNextOccurrenceOfMonth`
// ============================================================================
// Décembre 2026 -> cible '05' => Mai 2027 (1er mai 2027 est samedi -> lundi 03/05/2027)
assert.equal(resolveNextOccurrenceOfMonth('05', new Date(2026, 11, 19)), '2027-05-03');
// Juin 2027 -> cible '02' => Février 2028 (1er fév 2028 est mardi -> 2028-02-01)
assert.equal(resolveNextOccurrenceOfMonth('02', new Date(2027, 5, 15)), '2028-02-01');
// Mois courant entamé un samedi (19/12/2026) -> prochain jour ouvrable du mois courant (lundi 21/12/2026)
assert.equal(resolveNextOccurrenceOfMonth('12', new Date(2026, 11, 19)), '2026-12-21');
// Mois cible invalide
assert.equal(resolveNextOccurrenceOfMonth(''), '');

// ============================================================================
// 3. `partitionContactsByTargetMonth` & les 3 modes `mismatchPolicy`
// ============================================================================
const refDec2026 = new Date(2026, 11, 19, 8, 0);
const sampleContacts = [
  { id: 'c1', nom_structure: 'Mairie Jan', email: 'c1@test.fr', mois_cible: '01' },
  { id: 'c2', nom_structure: 'Salle Libre', email: 'c2@test.fr', mois_cible: '' },
  { id: 'c3', nom_structure: 'Festival Juin', email: 'c3@test.fr', mois_cible: '06' },
  { id: 'c4', nom_structure: 'Mairie Mai A', email: 'c4@test.fr', mois_cible: '05' },
  { id: 'c5', nom_structure: 'Mairie Mai B', email: 'c5@test.fr', mois_cible: '05' },
  { id: 'c_no_mail', nom_structure: 'Sans Mail', email: '', mois_cible: '05' },
  { id: 'c_blocked', nom_structure: 'Bloqué', email: 'stop@test.fr', mois_cible: '01', ne_pas_relancer: true },
  { id: 'c_booked', nom_structure: 'Booké', email: 'booked@test.fr', mois_cible: '01' }
];
const gigs = [{ id: 'g1', contactId: 'c_booked', status: '4_contrat_envoye' }];

const partitioned = partitionContactsByTargetMonth(sampleContacts, '01', refDec2026);
assert.equal(partitioned.readyNow.length, 4);
assert.equal(partitioned.mismatchedCount, 4);
assert.deepEqual(partitioned.mismatchedByMonth.map((g) => g.month), ['05', '06'], 'Tri chronologique attendu (Mai avant Juin)');

// 3a. `defer_to_target_month` (défaut recommandé)
const planDefer = buildWavePlan({
  readyNow: partitioned.readyNow,
  mismatchedByMonth: partitioned.mismatchedByMonth,
  mismatchPolicy: 'defer_to_target_month',
  batchSize: 20,
  startDate: '2027-01-05',
  sendTime: '09:30',
  cadenceMode: 'tue_thu',
  gigs,
  referenceNow: refDec2026
});
assert.equal(planDefer.lots.length, 3);
assert.equal(planDefer.immediateCount, 2);
assert.equal(planDefer.deferredCount, 3);
assert.equal(planDefer.excludedNoEmail, 1);
assert.equal(planDefer.excludedBlocked, 1);
assert.equal(planDefer.excludedBooked, 1);
assert.equal(planDefer.lots[0].isDeferred, false);
assert.equal(planDefer.lots[1].isDeferred, true);
assert.equal(planDefer.lots[1].targetMonth, '05');
assert.ok(planDefer.lots[1].scheduledDateIso.startsWith('2027-05-'), 'Lot Mai différé en mai 2027');
assert.equal(planDefer.lots[2].targetMonth, '06');
assert.ok(planDefer.lots[2].scheduledDateIso.startsWith('2027-06-'), 'Lot Juin différé en juin 2027');

// 3b. `exclude`
const planExclude = buildWavePlan({
  readyNow: partitioned.readyNow,
  mismatchedByMonth: partitioned.mismatchedByMonth,
  mismatchPolicy: 'exclude',
  batchSize: 20,
  startDate: '2027-01-05',
  gigs,
  referenceNow: refDec2026
});
assert.equal(planExclude.lots.length, 1);
assert.equal(planExclude.totalContacts, 2);
assert.equal(planExclude.deferredCount, 0);
assert.equal(planExclude.excludedMismatched, 4);

// 3c. `force_now` avec tranches de 2 contacts
const planForce = buildWavePlan({
  readyNow: partitioned.readyNow,
  mismatchedByMonth: partitioned.mismatchedByMonth,
  mismatchPolicy: 'force_now',
  batchSize: 2,
  startDate: '2027-01-05',
  sendTime: '09:30',
  cadenceMode: 'tue_thu',
  gigs,
  referenceNow: refDec2026
});
assert.equal(planForce.totalContacts, 5);
assert.equal(planForce.lots.length, 3, '5 contacts par tranches de 2 => 3 lots');
assert.ok(planForce.lots.every((l) => l.isDeferred === false));

// ============================================================================
// 4. Règle métier : Programmé != Envoyé, filtre `scheduled`, promotion `sent`
// ============================================================================
assert.equal(normalizeScheduledSendStatus('programme_brevo'), 'programme_brevo');
assert.equal(normalizeScheduledSendStatus('invalid'), 'none');
assert.equal(normalizeScheduledSendModel('relance_2'), 'relance_2');
assert.equal(normalizeScheduledSendModel('invalide'), '');

const scheduledContact = {
  id: 's1',
  statut_prospection: 'non_contacte',
  date_dernier_contact: '',
  envoi_programme_statut: 'programme_brevo',
  envoi_programme_date: '2027-01-05T09:30',
  envoi_programme_campagne_id: '551',
  envoi_programme_modele: 'contact_1',
  envoi_programme_lot: '2027-01-lot-1'
};
// Tant que non envoyé : le voyant reste `non_contacte` et la fiche matche le filtre `scheduled`
assert.equal(scheduledContact.statut_prospection, 'non_contacte');
assert.equal(isContactScheduled(scheduledContact), true);
assert.equal(matchesQuickProspectFilter(scheduledContact, 'scheduled'), true);

// À la confirmation `status === 'sent'` : passage `envoye` + `contact_1` + `date_dernier_contact`
const patchFirst = resolveContactUpdateOnCampaignSent(scheduledContact, '2027-01-05T09:31:00Z');
assert.deepEqual(patchFirst, {
  envoi_programme_statut: 'envoye',
  statut_prospection: 'contact_1',
  date_dernier_contact: '2027-01-05'
});
assert.equal(isContactScheduled({ ...scheduledContact, ...patchFirst }), false);

// Relance 2 sur une fiche déjà en `contact_1` -> avance vers `relance_2`
const patchRelance = resolveContactUpdateOnCampaignSent(
  { statut_prospection: 'contact_1', envoi_programme_modele: 'relance_2' },
  '2027-01-12T09:30:00Z'
);
assert.equal(patchRelance.statut_prospection, 'relance_2');
assert.equal(patchRelance.envoi_programme_statut, 'envoye');

// Ne jamais rétrograder une fiche déjà en `interesse_n1`
const patchN1 = resolveContactUpdateOnCampaignSent(
  { statut_prospection: 'interesse_n1', envoi_programme_modele: 'contact_1' },
  '2027-01-12T09:30:00Z'
);
assert.equal(patchN1.statut_prospection, 'interesse_n1');

// ============================================================================
// 5. Backend Brevo : `create_scheduled`, `get_campaign_statuses` & `create_draft`
// ============================================================================
const mockUsers = { uid_diff: { groupId: 'groupe_alpha', role: 'member', tags: ['Diffusion'], statutActuel: 'active' } };
const mockDb = createMockDb({
  users: mockUsers,
  associations: { groupe_alpha: { nom: 'Collectif Alpha', emailDeliveryMode: 'ogirador', emailReplyTo: 'booking@alpha.org', brevoDiffusionListId: '12' } },
  credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-alpha-key', brevoListId: '2' } }
});
const fixedNowMs = Date.parse('2027-01-05T09:00:00+01:00');

// 5a. Refus `create_scheduled` sans `confirmSchedule: true`
await assert.rejects(
  () => executeDiffusionBrevoCampaignAction({
    db: mockDb,
    uid: 'uid_diff',
    nowMs: fixedNowMs,
    data: {
      groupId: 'groupe_alpha',
      action: 'create_scheduled',
      name: 'Lot 1',
      subject: 'Objet',
      scheduledAt: '2027-01-05T10:00:00+01:00'
    }
  }),
  /confirmSchedule/i
);

// 5b. Refus `create_scheduled` avec date passée ou < +15 min
await assert.rejects(
  () => executeDiffusionBrevoCampaignAction({
    db: mockDb,
    uid: 'uid_diff',
    nowMs: fixedNowMs,
    data: {
      groupId: 'groupe_alpha',
      action: 'create_scheduled',
      confirmSchedule: true,
      name: 'Lot 1',
      subject: 'Objet',
      scheduledAt: '2027-01-05T09:10:00+01:00'
    }
  }),
  /15 minutes/i
);

// 5c. Succès `create_scheduled` avec `scheduledAt` futur et `confirmSchedule: true`
let capturedSchedBody = null;
const schedRes = await executeDiffusionBrevoCampaignAction({
  db: mockDb,
  uid: 'uid_diff',
  nowMs: fixedNowMs,
  data: {
    groupId: 'groupe_alpha',
    action: 'create_scheduled',
    confirmSchedule: true,
    listId: '99',
    name: 'Lot 1',
    subject: 'Proposition culturelle',
    bodyText: 'Bonjour',
    scheduledAt: '2027-01-05T09:30:00+01:00'
  },
  fetchFn: async (_url, opts) => {
    capturedSchedBody = JSON.parse(opts.body);
    return { ok: true, status: 201, async json() { return { id: 912 }; } };
  }
});
assert.equal(schedRes.ok, true);
assert.equal(schedRes.status, 'scheduled');
assert.equal(schedRes.campaignId, 912);
assert.equal(capturedSchedBody.scheduledAt, '2027-01-05T09:30:00+01:00');
assert.deepEqual(capturedSchedBody.recipients.listIds, [99]);

// 5d. `create_draft` ignore toujours `scheduledAt` même si transmis dans `data`
let capturedDraftBody = null;
const draftRes = await executeDiffusionBrevoCampaignAction({
  db: mockDb,
  uid: 'uid_diff',
  nowMs: fixedNowMs,
  data: {
    groupId: 'groupe_alpha',
    action: 'create_draft',
    listId: '99',
    name: 'Brouillon daté',
    subject: 'Objet',
    bodyText: 'Bonjour',
    scheduledAt: '2027-01-05T09:30:00+01:00'
  },
  fetchFn: async (_url, opts) => {
    capturedDraftBody = JSON.parse(opts.body);
    return { ok: true, status: 201, async json() { return { id: 913 }; } };
  }
});
assert.equal(draftRes.status, 'draft');
assert.equal('scheduledAt' in capturedDraftBody, false, 'create_draft ne doit jamais transmettre scheduledAt à Brevo');

// 5e. Remontée d'erreur Brevo explicite si Brevo rejette la date
await assert.rejects(
  () => executeDiffusionBrevoCampaignAction({
    db: mockDb,
    uid: 'uid_diff',
    nowMs: fixedNowMs,
    data: {
      groupId: 'groupe_alpha',
      action: 'create_scheduled',
      confirmSchedule: true,
      listId: '99',
      name: 'Lot lointain',
      subject: 'Objet',
      bodyText: 'Bonjour',
      scheduledAt: '2028-05-03T09:30:00+02:00'
    },
    fetchFn: async () => ({ ok: false, status: 400, async json() { return { message: 'scheduledAt cannot exceed allowed horizon' }; } })
  }),
  /scheduledAt cannot exceed allowed horizon/i
);

// 5f. `get_campaign_statuses` : concurrence bornée + rejet > 30 IDs
const statusRes = await executeDiffusionBrevoCampaignAction({
  db: mockDb,
  uid: 'uid_diff',
  data: { groupId: 'groupe_alpha', action: 'get_campaign_statuses', campaignIds: ['912', '913'] },
  fetchFn: async (url) => {
    if (url.endsWith('/912')) return { ok: true, status: 200, async json() { return { status: 'sent', scheduledAt: '2027-01-05T09:30:00Z', sentDate: '2027-01-05T09:31:00Z' }; } };
    return { ok: true, status: 200, async json() { return { status: 'queued', scheduledAt: '2027-01-12T09:30:00Z', sentDate: '' }; } };
  }
});
assert.equal(statusRes.ok, true);
assert.equal(statusRes.statuses['912'].status, 'sent');
assert.equal(statusRes.statuses['913'].status, 'queued');

await assert.rejects(
  () => executeDiffusionBrevoCampaignAction({
    db: mockDb,
    uid: 'uid_diff',
    data: { groupId: 'groupe_alpha', action: 'get_campaign_statuses', campaignIds: Array.from({ length: 31 }, (_, i) => String(i + 1)) }
  }),
  /Maximum 30/i
);

// ============================================================================
// 6. Données Démo, Parité FR/PT 1:1 & Plafonds Anti-Monolithe
// ============================================================================
const demo = buildDemoDiffusionData('demo_group');
assert.ok(demo.contactsDiffusion.filter((c) => c.mois_cible === '05').length >= 2, 'Au moins 2 fiches démo avec mois_cible 05');
assert.ok(demo.contactsDiffusion.some((c) => c.envoi_programme_statut === 'programme_brevo'), 'Au moins 1 fiche démo en programme_brevo');

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) keys.push(...flattenKeys(v, full));
    else keys.push(full);
  }
  return keys.sort();
}
assert.deepEqual(flattenKeys(fr.diffusion.crm), flattenKeys(pt.diffusion.crm), 'Parité 1:1 stricte FR/PT requise sur diffusion.crm');

const newFileCeilings = [
  ['src/utils/diffusionScheduleDateUtils.js', 155],
  ['src/utils/diffusionWaveScheduleUtils.js', 145],
  ['src/hooks/useDiffusionSelection.js', 65],
  ['src/hooks/useDiffusionScheduleActions.js', 155],
  ['src/hooks/useDiffusionWavePlanState.js', 155],
  ['src/hooks/useDiffusionFilteredContacts.js', 155],
  ['src/services/diffusionWaveExecutionService.js', 155],
  ['src/components/diffusion/DiffusionContactStatusCell.jsx', 155],
  ['src/components/diffusion/DiffusionContactRow.jsx', 155],
  ['src/components/diffusion/DiffusionSelectionActionBar.jsx', 155],
  ['src/components/diffusion/DiffusionMonthMismatchBanner.jsx', 95],
  ['src/components/diffusion/DiffusionWaveScopePanel.jsx', 155],
  ['src/components/diffusion/DiffusionWavePlanControls.jsx', 155],
  ['src/components/diffusion/DiffusionWavePlanPreview.jsx', 155],
  ['functions/helpers/diffusionBrevoScheduleHelper.js', 155]
];
for (const [file, maxLines] of newFileCeilings) {
  const txt = fs.readFileSync(file, 'utf8');
  const count = countUsefulLines(txt);
  assert.ok(count <= maxLines, `${file} dépasse son plafond (${count} > ${maxLines} L utiles)`);
  assert.equal(/samambaia/i.test(txt), false, `Zéro référence codée en dur au groupe pilote dans ${file}`);
}

console.log('✅ Tous les tests Diffusion Sélection, Tranches, Garde mois_cible & Programmation Brevo sont PASS.');
