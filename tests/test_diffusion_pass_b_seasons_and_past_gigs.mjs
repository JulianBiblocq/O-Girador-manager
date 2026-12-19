/**
 * Suite de tests unitaires — Pôle Diffusion Passe B pré-v1.9.0 :
 * 1) Filtrage temporel par saison (`gigSeasonFilterUtils`) + bascule auto après sauvegarde
 * 2) Pré-remplissage Agenda silencieux sur dates passées / confirmées et non-rétrogradation
 * 3) Encaissement à date réelle vs archive `external_historical` (zéro écriture `/transactions`)
 * 4) Silence des notifications internes sur saisie rétroactive (`shouldNotifyOnGigCreate`)
 * 5) Parité stricte 1:1 FR/PT, guides bilingues et conformité Règle 0.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const {
  buildGigSeasonFilterOptions,
  matchesGigSeasonFilter,
  filterGigsBySeason,
  resolveSeasonFilterAfterSave,
  resolveAssociationSeasonStartMonth
} = await import('../src/utils/gigSeasonFilterUtils.js');

const {
  isPastIsoDate,
  resolveDefaultPaymentDate,
  parsePaymentDateToLocalNoon,
  shouldNotifyOnGigCreate,
  buildNewGigDocument,
  buildGigUpdatePlan,
  buildGigSettlementPatches
} = await import('../src/utils/gigPaymentDateUtils.js');

const {
  buildAgendaPrefillFromGig,
  resolveGigStatusAfterAgendaLink
} = await import('../src/utils/gigEventPrefillUtils.js');

const { buildContactEnrichmentPatchFromGig } = await import('../src/services/gigContactHistorySyncService.js');
const { diffusionGuides } = await import('../src/config/pole-guides/diffusionGuides.js');
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`✅ ${name}`);
  passed++;
}

// ---------------------------------------------------------------------------
// 1. Filtrage par saison (saison début septembre et année civile)
// ---------------------------------------------------------------------------
await test('1.1 gigSeasonFilterUtils filtre correctement active_and_upcoming, current_only, season: et all', () => {
  const refDate = new Date(2026, 11, 19); // 19 décembre 2026 => saison 2026-2027 (début sept.)
  const gigs = [
    { id: 'prev', date: '2026-06-10' },   // 2025-2026
    { id: 'curPast', date: '2026-10-05' }, // 2026-2027 (passée mais saison courante)
    { id: 'curFut', date: '2027-04-20' },  // 2026-2027 (à venir)
    { id: 'next', date: '2027-11-12' },    // 2027-2028 (N+1)
    { id: 'noDate', date: '' }             // sans date
  ];

  assert.equal(resolveAssociationSeasonStartMonth({ saisonDebutMois: 1 }), 1);
  assert.equal(resolveAssociationSeasonStartMonth({}), 9);

  const activeIds = filterGigsBySeason(gigs, 'active_and_upcoming', 9, refDate).map((g) => g.id);
  assert.deepEqual(activeIds, ['curPast', 'curFut', 'next', 'noDate']);

  const currentIds = filterGigsBySeason(gigs, 'current_only', 9, refDate).map((g) => g.id);
  assert.deepEqual(currentIds, ['curPast', 'curFut', 'noDate']);

  const prevIds = filterGigsBySeason(gigs, 'season:2025-2026', 9, refDate).map((g) => g.id);
  assert.deepEqual(prevIds, ['prev']);

  const allIds = filterGigsBySeason(gigs, 'all', 9, refDate).map((g) => g.id);
  assert.deepEqual(allIds, ['prev', 'curPast', 'curFut', 'next', 'noDate']);

  // Année civile (saisonDebutMois = 1)
  assert.equal(matchesGigSeasonFilter({ date: '2025-12-31' }, 'active_and_upcoming', 1, refDate), false);
  assert.equal(matchesGigSeasonFilter({ date: '2026-01-02' }, 'current_only', 1, refDate), true);

  const opts = buildGigSeasonFilterOptions(gigs, 9, refDate);
  assert.equal(opts.currentSeason, '2026-2027');
  assert.ok(opts.specificSeasons.includes('2025-2026'));
  assert.ok(opts.specificSeasons.includes('2027-2028'));
  assert.equal(opts.specificSeasons.includes('2026-2027'), false);

  // Bascule automatique du filtre si sauvegarde dans une saison masquée
  assert.equal(resolveSeasonFilterAfterSave('2026-05-15', 'active_and_upcoming', 9, refDate), 'season:2025-2026');
  assert.equal(resolveSeasonFilterAfterSave('2027-11-12', 'active_and_upcoming', 9, refDate), 'active_and_upcoming');
  assert.equal(resolveSeasonFilterAfterSave('2026-10-05', 'season:2025-2026', 9, refDate), 'current_only');
});

// ---------------------------------------------------------------------------
// 2. Pré-remplissage Agenda silencieux & non-rétrogradation
// ---------------------------------------------------------------------------
await test('2.1 buildAgendaPrefillFromGig désactive [OPTION], Push et Cloud sur date passée et préserve les statuts avancés', () => {
  const todayIso = '2026-12-19';

  const pastPrefill = buildAgendaPrefillFromGig(
    { eventName: '[OPTION] - Festival 2025', date: '2025-07-14', location: 'Quimper', amount: 1200, status: '6_paye' },
    todayIso,
    'Cachet'
  );
  assert.equal(pastPrefill.isPast, true);
  assert.equal(pastPrefill.formData.titre, 'Festival 2025');
  assert.equal(pastPrefill.formData.isOption, false);
  assert.equal(pastPrefill.formData.status, 'confirme');
  assert.equal(pastPrefill.formData.sendPushNotification, false);
  assert.equal(pastPrefill.formData.activerRecolteMedias, false);
  assert.equal(pastPrefill.formData.isPublic, false);

  const confirmedFuture = buildAgendaPrefillFromGig(
    { eventName: 'Parade Printemps', date: '2027-04-05', status: '4_contrat', amount: 900 },
    todayIso,
    'Cachet'
  );
  assert.equal(confirmedFuture.isPast, false);
  assert.equal(confirmedFuture.formData.titre, 'Parade Printemps');
  assert.equal(confirmedFuture.formData.isOption, false);
  assert.equal(confirmedFuture.formData.status, 'confirme');
  assert.equal(confirmedFuture.formData.sendPushNotification, true);

  const demandFuture = buildAgendaPrefillFromGig(
    { eventName: 'Fête été', date: '2027-06-21', status: '1_demande', amount: 700 },
    todayIso,
    'Cachet'
  );
  assert.equal(demandFuture.formData.titre, '[OPTION] - Fête été');
  assert.equal(demandFuture.formData.isOption, true);
  assert.equal(demandFuture.formData.status, 'a_confirmer');

  assert.equal(resolveGigStatusAfterAgendaLink('1_demande'), '2_option');
  assert.equal(resolveGigStatusAfterAgendaLink('1_prospect'), '2_option');
  assert.equal(resolveGigStatusAfterAgendaLink('3_devis'), '3_devis');
  assert.equal(resolveGigStatusAfterAgendaLink('4_contrat'), '4_contrat');
  assert.equal(resolveGigStatusAfterAgendaLink('5_facture'), '5_facture');
  assert.equal(resolveGigStatusAfterAgendaLink('6_paye'), '6_paye');
  assert.equal(resolveGigStatusAfterAgendaLink('7_annule'), '7_annule');

  // Vérification des drapeaux réels lus par les triggers serveur
  const fnIndex = readSrc('functions/index.js');
  assert.ok(fnIndex.includes('data.sendPushNotification === false'));
  assert.ok(fnIndex.includes('eventData.activerRecolteMedias !== false'));
});

// ---------------------------------------------------------------------------
// 3. Encaissement à date choisie & mode archive hors Trésorerie
// ---------------------------------------------------------------------------
await test('3.1 Dates de règlement, external_historical sans écriture /transactions et mémoire tarifaire contact', () => {
  const todayIso = '2026-12-19';
  assert.equal(isPastIsoDate('2025-11-18', todayIso), true);
  assert.equal(isPastIsoDate('2027-01-05', todayIso), false);
  assert.equal(resolveDefaultPaymentDate('2025-11-18', todayIso), '2025-11-18');
  assert.equal(resolveDefaultPaymentDate('2027-02-01', todayIso), todayIso);

  const localNoon = parsePaymentDateToLocalNoon('2025-11-18');
  assert.equal(localNoon.dateIso, '2025-11-18');
  assert.equal(localNoon.dateObj.getFullYear(), 2025);
  assert.equal(localNoon.dateObj.getMonth(), 10);
  assert.equal(localNoon.dateObj.getDate(), 18);
  assert.equal(localNoon.dateObj.getHours(), 12);

  // Archive externe (aucune transaction)
  const extPatches = buildGigSettlementPatches({
    isAcompte: false,
    isExternalHistorical: true,
    cleanAmount: 1400,
    paidDateValue: '2025-11-18',
    txId: 'gig_pay_g1'
  });
  assert.equal(extPatches.gigPatch.status, '6_paye');
  assert.equal(extPatches.gigPatch.accountingMode, 'external_historical');
  assert.equal(extPatches.gigPatch.paidAt, '2025-11-18');
  assert.equal('paidTransactionId' in extPatches.gigPatch, false);

  // Mode Trésorerie normal
  const trPatches = buildGigSettlementPatches({
    isAcompte: false,
    isExternalHistorical: false,
    cleanAmount: 1400,
    paidDateValue: '2025-11-18',
    txId: 'gig_pay_g1'
  });
  assert.equal(trPatches.gigPatch.paidTransactionId, 'gig_pay_g1');
  assert.equal(trPatches.gigPatch.paidAt, '2025-11-18');
  assert.equal(trPatches.gigPatch.accountingMode, 'treasury');

  // Création directe en archive 6_paye hors Trésorerie
  const archiveDoc = buildNewGigDocument({
    eventName: 'Carnaval 2025',
    date: '2025-03-08',
    amount: '1500',
    status: '6_paye',
    contractNumber: 'CTR-2025-04',
    invoiceNumber: 'FAC-2025-09',
    paidAt: '2025-03-20',
    skipTreasuryTransaction: true
  }, 'asso_1', todayIso);
  assert.equal(archiveDoc.newDoc.status, '6_paye');
  assert.equal(archiveDoc.newDoc.accountingMode, 'external_historical');
  assert.equal(archiveDoc.newDoc.paidAt, '2025-03-20');
  assert.equal(archiveDoc.newDoc.contractNumber, 'CTR-2025-04');
  assert.equal(archiveDoc.newDoc.invoiceNumber, 'FAC-2025-09');
  assert.equal(archiveDoc.shouldSettleAfterCreate, false);

  // Création directe en 6_paye avec écriture Trésorerie demandée => pré-état atomique
  const settledDoc = buildNewGigDocument({
    eventName: 'Fête Automne',
    date: '2026-10-12',
    amount: '800',
    status: '6_paye',
    paidAt: '2026-10-15',
    skipTreasuryTransaction: false
  }, 'asso_1', todayIso);
  assert.equal(settledDoc.newDoc.status, '5_facture_emise');
  assert.equal(settledDoc.shouldSettleAfterCreate, true);
  assert.equal(settledDoc.paymentDate, '2026-10-15');

  // Plan de mise à jour nettoie les drapeaux transitoires
  const plan = buildGigUpdatePlan(
    { id: 'g1', status: '5_facture', amount: 1200, date: '2026-10-12' },
    { status: '6_paye', amount: '1200', paidAt: '2026-10-20', skipTreasuryTransaction: false, autoPromoteContact: true },
    todayIso
  );
  assert.equal('skipTreasuryTransaction' in plan.sanitized, false);
  assert.equal('autoPromoteContact' in plan.sanitized, false);
  assert.equal(plan.shouldSettleNow, true);
  assert.equal(plan.sanitized.status, '5_facture');

  // Mémoire tarifaire contact alimentée pour un dossier historique 6_paye
  const contactPatch = buildContactEnrichmentPatchFromGig(
    { id: 'c1', annees_historique: '2024', prestations_historiques: [] },
    { id: 'g_hist', status: '6_paye', date: '2025-03-08', eventName: 'Carnaval 2025', amount: 1500 },
    'EUR'
  );
  assert.equal(contactPatch.historique_relation, 'deja_joue');
  assert.equal(contactPatch.annees_historique, '2024, 2025');
  assert.equal(contactPatch.dernier_tarif_pratique, 1500);

  // Vérification source atomique : aucune écriture tx en mode external_historical
  const atomicSrc = readSrc('src/utils/treasuryPaymentsAtomic.js');
  assert.ok(atomicSrc.includes('if (!isExternalHistorical) {'));
  assert.ok(atomicSrc.includes('Timestamp.fromDate(resolvedDate.dateObj)'));
  assert.ok(atomicSrc.includes('syncGigToLinkedEvent'));
  assert.ok(atomicSrc.includes('syncConfirmedGigToContactHistory'));
});

// ---------------------------------------------------------------------------
// 4. Silence des notifications internes sur saisie d'archive
// ---------------------------------------------------------------------------
await test('4.1 shouldNotifyOnGigCreate reste silencieux sur dates passées, 6_paye et 7_annule', () => {
  const todayIso = '2026-12-19';
  assert.equal(shouldNotifyOnGigCreate({ date: '2025-06-01', status: '1_demande' }, todayIso), false);
  assert.equal(shouldNotifyOnGigCreate({ date: '2026-12-18', status: '4_contrat' }, todayIso), false);
  assert.equal(shouldNotifyOnGigCreate({ date: '2027-05-01', status: '6_paye' }, todayIso), false);
  assert.equal(shouldNotifyOnGigCreate({ date: '2027-05-01', status: '7_annule' }, todayIso), false);
  assert.equal(shouldNotifyOnGigCreate({ date: '2027-05-01', status: '1_demande' }, todayIso), true);
  assert.equal(shouldNotifyOnGigCreate({ date: '', status: '1_demande' }, todayIso), true);
});

// ---------------------------------------------------------------------------
// 5. Guides bilingues, parité 1:1 FR/PT et Règle 0
// ---------------------------------------------------------------------------
await test('5.1 Parité 1:1 FR/PT, cibles data-tour intactes et 0 terme interdit', () => {
  assert.deepEqual(diffusionGuides['gigs-pipeline'].targets, ['gigs-crm-tabs', 'gigs-season-filter', 'gigs-add-button', 'gigs-kanban-board']);
  assert.equal(diffusionGuides['gigs-pipeline'].steps.fr.length, 4);
  assert.equal(diffusionGuides['gigs-pipeline'].steps.pt.length, 4);

  const collectKeys = (obj, prefix = '') => {
    const out = [];
    for (const [k, v] of Object.entries(obj || {})) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...collectKeys(v, full));
      else out.push(full);
    }
    return out;
  };
  const frKeys = new Set(collectKeys(fr));
  const ptKeys = new Set(collectKeys(pt));
  assert.deepEqual([...frKeys].filter((k) => !ptKeys.has(k)), []);
  assert.deepEqual([...ptKeys].filter((k) => !frKeys.has(k)), []);

  const forbiddenAppApos = /(?:d'|l'|qu'|j')[’']?(?:Orquestrador|Organizador|Sequenciador|Cantador|Dançador|Mostrador|Afinador)/i;
  const passBFiles = [
    'src/utils/gigSeasonFilterUtils.js',
    'src/utils/gigPaymentDateUtils.js',
    'src/utils/gigEventPrefillUtils.js',
    'src/components/diffusion/GigPaymentConfirmModal.jsx',
    'src/components/diffusion/GigHistoricalFieldsSection.jsx',
    'src/components/diffusion/GigOrganizerAutocompleteField.jsx',
    'src/components/diffusion/GigEventCreateShield.jsx',
    'src/config/pole-guides/diffusionGuides.js'
  ];
  for (const rel of passBFiles) {
    const txt = readSrc(rel);
    assert.equal(forbiddenAppApos.test(txt), false, `Apostrophe interdite devant nom d'app dans ${rel}`);
    assert.equal(/\b(samambaia|Bateria|SaaS|RBAC|widget|payload)\b/i.test(txt), false, `Terme interdit dans ${rel}`);
    assert.equal(/\bIA\b/.test(txt), false, `Acronyme IA interdit dans ${rel}`);
  }
});

console.log(`\n🎉 Diffusion Passe B — ${passed}/${passed} tests réussis (100 % PASS) !`);
