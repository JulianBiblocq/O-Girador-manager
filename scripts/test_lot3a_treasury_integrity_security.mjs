/**
 * Suite de tests d'intégrité comptable, sécurité RGPD/HelloAsso, atomicité et RBAC intra-pôle — Lot 3A.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const securityHelper = require(path.join(ROOT, 'functions/helpers/helloAssoSecurityHelper.js'));
const {
  verifyHelloAssoWebhookSignature,
  centsToEuros: backendCentsToEuros,
  resolveHelloAssoAmountEuros: backendResolveAmount,
  buildPendingPaymentDocId,
  findPendingPaymentForUser,
  matchActiveMemberByNameWithoutAmbiguity
} = securityHelper;

const {
  compileTreasuryLedger,
  toCents,
  fromCents,
  toIsoDateString,
  isInvoiceBillable,
  collectEventKilometricDrivers,
  computeEventExpensesCents
} = await import('../src/utils/treasuryLedgerEngine.js');

const {
  resolveBaseAdhesionAmount,
  resolveMemberCotisationStatus,
  buildMemberStatusUpdatePayload
} = await import('../src/utils/memberTreasuryHelper.js');

const {
  resolveAllowedTreasuryTabs,
  resolveEffectiveTreasuryTab,
  resolveTreasuryNavigationTarget
} = await import('../src/utils/treasuryAccessUtils.js');

const { resolveInternalDestination } = await import('../src/utils/megaphoneNavigationUtils.js');
const { centsToEuros: frontCentsToEuros, buildScopedPendingPaymentId, isPendingPaymentGroupCompatible } = await import('../src/utils/helloAssoUtils.js');

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`✅ ${name}`);
  passed++;
}

// ---------------------------------------------------------------------------
// 1. Sécurité Webhook HelloAsso, centimes exacts, scoping pending_payments & RGPD
// ---------------------------------------------------------------------------
await test('1.1 Rejet HTTP 401 si storedKey définie et signature absente, 403 si invalide, 500 si erreur Firestore', async () => {
  const secret = 'cle_secrete_test_lot3a';
  const body = { eventType: 'Order', data: { id: 'ord_1', amount: 1000 } };
  const rawBody = Buffer.from(JSON.stringify(body), 'utf8');
  const validHmac = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  const makeMockDb = (mode) => ({
    collection: () => ({
      doc: () => ({
        collection: () => ({
          doc: () => ({
            get: async () => {
              if (mode === 'error') throw new Error('Firestore unavailable');
              return { exists: true, data: () => ({ helloAssoSignatureKey: secret }) };
            }
          })
        })
      })
    })
  });

  const missingSig = await verifyHelloAssoWebhookSignature({ db: makeMockDb('ok'), groupId: 'asso_a', headers: {}, rawBody, body });
  assert.equal(missingSig.ok, false);
  assert.equal(missingSig.status, 401);

  const wrongSig = await verifyHelloAssoWebhookSignature({ db: makeMockDb('ok'), groupId: 'asso_a', headers: { 'x-ha-signature': 'fausse' }, rawBody, body });
  assert.equal(wrongSig.ok, false);
  assert.equal(wrongSig.status, 403);

  const dbError = await verifyHelloAssoWebhookSignature({ db: makeMockDb('error'), groupId: 'asso_a', headers: { 'x-ha-signature': validHmac }, rawBody, body });
  assert.equal(dbError.ok, false);
  assert.equal(dbError.status, 500);

  const validDirect = await verifyHelloAssoWebhookSignature({ db: makeMockDb('ok'), groupId: 'asso_a', headers: { 'x-helloasso-key': secret }, rawBody, body });
  assert.equal(validDirect.ok, true);

  const validHmacRes = await verifyHelloAssoWebhookSignature({ db: makeMockDb('ok'), groupId: 'asso_a', headers: { 'x-ha-signature': validHmac }, rawBody, body });
  assert.equal(validHmacRes.ok, true);
});

await test('1.2 Conversion exacte centimes HelloAsso (1000 -> 10.00 €, 500 -> 5.00 €) sans heuristique > 1000', async () => {
  assert.equal(backendCentsToEuros(1000), 10);
  assert.equal(backendCentsToEuros(500), 5);
  assert.equal(backendCentsToEuros({ total: 14500 }), 145);
  assert.equal(backendResolveAmount({ amountEur: 10 }), 10);
  assert.equal(backendResolveAmount({ amountCents: 1000 }), 10);
  assert.equal(frontCentsToEuros(1000), 10);
  assert.equal(frontCentsToEuros(500), 5);

  const indexJs = readSrc('functions/index.js');
  const helloService = readSrc('src/services/helloAssoService.js');
  assert.ok(!indexJs.includes('> 1000 ?'), 'functions/index.js ne doit plus contenir heuristique > 1000');
  assert.ok(!helloService.includes('> 1000 ?'), 'helloAssoService.js ne doit plus contenir heuristique > 1000');
});

await test('1.3 Scoping multi-tenant pending_payments (${groupId}__${email}) et garde anti-homonymes', async () => {
  assert.equal(buildPendingPaymentDocId('AssoA', 'Alice@Test.FR'), 'assoa__alice@test.fr');
  assert.equal(buildScopedPendingPaymentId('AssoA', 'Alice@Test.FR'), 'assoa__alice@test.fr');
  assert.equal(isPendingPaymentGroupCompatible({ groupId: 'asso_b' }, 'asso_a'), false);
  assert.equal(isPendingPaymentGroupCompatible({ groupId: 'asso_a' }, 'asso_a'), true);

  const docsStore = new Map([
    ['assoa__alice@test.fr', { groupId: 'assoA', amountEuros: 50 }],
    ['bob@test.fr', { groupId: 'assoB', amountEuros: 80 }]
  ]);
  const mockDb = {
    collection: () => ({
      doc: (id) => ({
        id,
        get: async () => ({ exists: docsStore.has(id), data: () => docsStore.get(id) })
      })
    })
  };

  const matchA = await findPendingPaymentForUser(mockDb, { groupId: 'assoA', email: 'alice@test.fr' });
  assert.ok(matchA && matchA.data.amountEuros === 50);

  // Bob a un doc legacy dans assoB => refusé pour un utilisateur inscrit dans assoA
  const crossTenant = await findPendingPaymentForUser(mockDb, { groupId: 'assoA', email: 'bob@test.fr' });
  assert.equal(crossTenant, null);

  // Garde anti-homonymes Priorité 3
  const homonymDocs = [
    { id: 'u1', data: () => ({ prenom: 'Camille', nom: 'Dupont', statutActuel: 'active' }) },
    { id: 'u2', data: () => ({ prenom: 'Camille', nom: 'Dupont', statutActuel: 'active' }) },
    { id: 'u3', data: () => ({ prenom: 'Camille', nom: 'Dupont', isArchived: true }) }
  ];
  const ambig = matchActiveMemberByNameWithoutAmbiguity(homonymDocs, { payerFirstName: 'Camille', payerLastName: 'Dupont' });
  assert.equal(ambig.matchedDoc, null);
  assert.equal(ambig.ambiguous, true);
  assert.equal(ambig.homonymsCount, 2);

  // Si 1 actif + 1 archivé => unique match actif accepté
  const uniqueRes = matchActiveMemberByNameWithoutAmbiguity([homonymDocs[0], homonymDocs[2]], { payerFirstName: 'Camille', payerLastName: 'Dupont' });
  assert.equal(uniqueRes.ambiguous, false);
  assert.equal(uniqueRes.matchedDoc.id, 'u1');
});

await test('1.4 Purge RGPD : absence totale des 4 noms réels codés en dur dans helloAssoService.js', async () => {
  const helloService = readSrc('src/services/helloAssoService.js');
  for (const forbidden of ['Marie de Fontaine', 'Hélène Chevalier', 'Yann Cauquil', 'Valérie Jéhanno', 'jehanno', 'cauquil', 'Répercussion Auray']) {
    assert.ok(!helloService.toLowerCase().includes(forbidden.toLowerCase()), `Chaîne RGPD interdite trouvée : ${forbidden}`);
  }
  assert.ok(!helloService.includes('uData.instrumentPrincipal'), 'Fallback forcé instrumentPrincipal supprimé');
});

await test('1.5 Filtres Firestore obligatoires : userId (useExpenseClaims) et groupId (4 fichiers)', async () => {
  const useExpense = readSrc('src/hooks/useExpenseClaims.js');
  assert.ok(useExpense.includes("where('userId', '==', userId)"), 'useExpenseClaims doit filtrer par userId en mode membre');
  assert.ok(useExpense.includes("where('groupId', '==', groupId)"), 'useExpenseClaims doit filtrer par groupId');

  const helloService = readSrc('src/services/helloAssoService.js');
  assert.ok(!helloService.includes('getDocs(txRef)'), 'helloAssoService ne doit plus faire getDocs(txRef) sans where groupId');
  assert.ok(helloService.includes("query(txRef, where('groupId', '==', cleanGroupId))"));

  const ordersMgr = readSrc('src/components/OrdersManager.jsx');
  assert.ok(ordersMgr.includes("where('groupId', '==', groupId), where('campaignId', '==', selectedCampaign.id)"));
  assert.ok(ordersMgr.includes('logisticsApi.deleteOrderCampaign({ groupId, campaignId })'), 'OrdersManager doit déléguer deleteOrderCampaign au service sécurisé logisticsApi');
  const ordersServerHelper = readSrc('functions/helpers/ordersActionsHelper.js');
  assert.ok(
    ordersServerHelper.includes('db.collection("campaignRequests").where("groupId", "==", camp.groupId).where("campaignId", "==", camp.id)'),
    'ordersActionsHelper doit isoler strictement campaignRequests par groupId + campaignId lors de delete_campaign'
  );

  // Requête des factures du dossier déplacée en Passe 1 (Palier 4B) vers le hook useGigPayment.
  const gigPayment = readSrc('src/hooks/useGigPayment.js');
  assert.ok(gigPayment.includes("where('groupId', '==', groupId)") && gigPayment.includes("where('gigId', '==', gig.id)"));

  const gigInvoice = readSrc('src/components/diffusion/GigInvoiceGeneratorModal.jsx');
  const billingBridge = readSrc('src/hooks/useBillingModalSignatureBridge.js');
  assert.ok(gigInvoice.includes('fetchLinkedGigEventDescription'));
  assert.ok(billingBridge.includes("where('groupId', '==', effectiveGroupId), where('gigId', '==', gig.id)"));
  assert.ok(billingBridge.includes("where('groupId', '==', effectiveGroupId), where('createdFromGigId', '==', gig.id)"));

  const formulesMgr = readSrc('src/components/association-settings/FormulesManager.jsx');
  assert.ok(!formulesMgr.includes('`formules/'), 'FormulesManager ne doit plus écrire hors préfixe associations/{groupId}/formules/');
  assert.ok(formulesMgr.includes('associations/${cleanGroupId}/formules/'));
});

// ---------------------------------------------------------------------------
// 2. Moteur comptable unifié en centimes entiers, zéro double comptage & atomicité
// ---------------------------------------------------------------------------
await test('2.1 Précision centimes entiers (0.1 + 0.2 === 0.30) & dates sûres Firestore Timestamp', async () => {
  assert.equal(fromCents(toCents(0.1) + toCents(0.2)), 0.3);
  assert.equal(toIsoDateString({ toDate: () => new Date('2026-05-14T12:00:00Z') }), '2026-05-14');
  assert.equal(toIsoDateString({ seconds: 1778760000 }), '2026-05-14');
  assert.equal(toIsoDateString(null), '');
});

await test('2.2 Zéro double comptage HelloAsso, exclusion archivés/exonérés, tarif 0 € préservé et paymentDate prioritaire', async () => {
  const settings = {
    montantAdhesion: 20,
    optionsCotisation: [{ id: 'atelier_a', nom: 'Atelier A', montant: 80 }],
    indemniteKilometrique: 0.25,
    enableCarpoolReimbursement: true,
    reimbursementRule: 'full_cars_only'
  };

  const members = [
    // Payé via HelloAsso ET présent dans /transactions => ne doit compter QU'UNE FOIS dans Cotisations
    { id: 'm_ha', prenom: 'Alice', nom: 'Durand', email: 'alice@test.fr', paymentStatus: 'paid', adhesionBase: true, selectedOptions: ['atelier_a'], paymentDate: '2026-03-01' },
    // Payé manuellement par chèque sans /transactions => compte une fois (20 + 80 = 100 €) ; dateSignatureDroitImage 2024 ignorée !
    { id: 'm_man', prenom: 'Bruno', nom: 'Lemaire', email: 'bruno@test.fr', paymentStatus: 'paid', adhesionBase: true, selectedOptions: ['atelier_a'], dateSignatureDroitImage: '2024-09-01', paymentDate: '2026-04-10' },
    // Exonéré via paymentStatus
    { id: 'm_ex1', prenom: 'Claire', nom: 'Exon', paymentStatus: 'exempted', adhesionBase: true, paymentDate: '2026-04-10' },
    // Exonéré via drapeau isCotisationExoneree (même si paymentStatus='paid')
    { id: 'm_ex2', prenom: 'Denis', nom: 'Exon2', paymentStatus: 'paid', isCotisationExoneree: true, adhesionBase: true, paymentDate: '2026-04-10' },
    // Archivé => strictement exclu
    { id: 'm_arch', prenom: 'Eva', nom: 'Arch', paymentStatus: 'paid', isArchived: true, adhesionBase: true, paymentDate: '2026-04-10' }
  ];

  const transactions = [
    { id: 'ha_pay_999', date: '2026-03-01', type: 'recette', categorie: 'Cotisations', montant: 100, libelle: 'Paiement HelloAsso - Alice DURAND', userId: 'm_ha', source: 'helloasso' },
    { id: 'tx_subv', date: '2026-02-15', type: 'recette', categorie: 'Subvention', montant: 300.1, libelle: 'Subvention' },
    { id: 'tx_achat', date: '2026-02-20', type: 'depense', categorie: 'Matériel', montant: 50.2, libelle: 'Cordes' }
  ];

  const events = [
    {
      id: 'evt_1',
      titre: 'Sortie Printemps',
      date: '2026-05-01',
      type: 'prestation',
      montantDepense: 999, // Doit être remplacé par budgetDepenses = 40 €
      budgetDepenses: [{ description: 'Boissons', montant: 40 }],
      distanceAllerRetourKm: 100,
      covoiturage: {
        voitures: [{ chauffeurId: 'm_man', chauffeurNom: 'Bruno Lemaire', passengerSeats: 2, placesReserveesExternes: 1, passengers: [{ isPassenger: true }] }]
      },
      inscriptions: [{ userId: 'm_man', status: 'present', demandeRemboursementKm: true }]
    }
  ];

  const ledger = compileTreasuryLedger({
    members,
    transactions,
    events,
    associationSettings: settings,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    todayIso: '2026-04-15'
  });

  // Cotisations = 100 (ha_pay_999) + 100 (Bruno manuel) = 200 (0 double comptage, 0 exonéré, 0 archivé)
  assert.equal(ledger.categoriesBreakdown.recette['Cotisations'], 200);
  // Opérations diverses recettes = 300.10 (jamais contaminé par ha_pay_999 !)
  assert.equal(ledger.categoriesBreakdown.recette['Opérations Diverses'], 300.1);
  // Dépenses événements = 40 (budgetDepenses, pas 999)
  assert.equal(ledger.categoriesBreakdown.depense['Événements'], 40);
  // Frais km = 100 km * 0.25 € = 25 € (placesReserveesExternes=1 + 1 passager = 2/2 => complet !)
  assert.equal(ledger.categoriesBreakdown.depense['Frais Kilométriques'], 25);
  assert.equal(ledger.totalRecettes, 500.1);
  assert.equal(ledger.totalDepenses, 115.2);
  assert.equal(ledger.solde, 384.9);
  // Engagements futurs (> 2026-04-15, non settled) = -40 (evt_1) - 25 (km evt_1) = -65
  assert.equal(ledger.engagementsAVenir, -65);

  // Vérification tarif 0 € préservé et synchronisation MemberTreasuryRow
  assert.equal(resolveBaseAdhesionAmount(0), 0);
  assert.equal(resolveBaseAdhesionAmount('0'), 0);
  assert.equal(resolveMemberCotisationStatus({ isCotisationExoneree: true, paymentStatus: 'unpaid' }), 'exempted');
  const syncPayload = buildMemberStatusUpdatePayload({}, 'exempted', '2026-04-15T10:00:00.000Z');
  assert.equal(syncPayload.cotisationAjour, true);
  assert.equal(syncPayload.isCotisationExoneree, true);
  assert.equal(syncPayload.paymentStatus, 'exempted');

  // Exclusion des brouillons de facturation & calcul dépenses événement
  assert.equal(isInvoiceBillable({ statut: 'brouillon', montantTTC: 500 }), false);
  assert.equal(isInvoiceBillable({ statut: 'emise', montantTTC: 500 }), true);
  assert.equal(computeEventExpensesCents(events[0]), 4000);
  assert.equal(collectEventKilometricDrivers(events[0], settings)[0].refundAmount, 25);

  // Absence de campaignRequests en débit dans ReportsExports.jsx
  const reportsSrc = readSrc('src/components/ReportsExports.jsx');
  assert.ok(!reportsSrc.includes('campaignRequests'), 'ReportsExports ne doit plus lire campaignRequests directement');
  assert.ok(!reportsSrc.includes('ARTICLE_PRICES'), 'ReportsExports ne doit plus contenir de grille tarifaire Maracatu en dur');
});

await test('2.3 Idempotence transactionnelle (runTransaction) : notes de frais, km, commandes, factures gigs', async () => {
  const atomicClaimsKm = readSrc('src/utils/treasuryAtomicWrites.js');
  const atomicPay = readSrc('src/utils/treasuryPaymentsAtomic.js');
  const useExp = readSrc('src/hooks/useExpenseClaims.js');
  const kmMgr = readSrc('src/components/KilometricReimbursementManager.jsx');
  const orderCtrl = readSrc('src/components/orders/OrderPaymentControls.jsx');
  // Paiement du dossier extrait en Passe 1 (Palier 4B) vers le hook useGigPayment.
  const gigModal = readSrc('src/hooks/useGigPayment.js');

  assert.ok(atomicClaimsKm.includes('runTransaction(') && atomicClaimsKm.includes('exp_claim_') && atomicClaimsKm.includes('km_refund_'));
  assert.ok(atomicPay.includes('runTransaction(') && atomicPay.includes('order_req_') && atomicPay.includes('gig_pay_'));
  assert.ok(atomicPay.includes('paidTransactionId'), 'paidTransactionId écrit sur commandes, factures et gigs');
  assert.ok(useExp.includes('reimburseExpenseClaimTransaction'), 'useExpenseClaims délègue markAsReimbursed à runTransaction');
  assert.ok(kmMgr.includes('reimburseKilometricTripTransaction') && !kmMgr.includes('validatedTrips'), 'KilometricReimbursementManager persiste dans Firestore sans useState factice');
  const ordersServerHelper = readSrc('functions/helpers/ordersActionsHelper.js');
  assert.ok(orderCtrl.includes('markOrderRequestPaidRemote'), 'OrderPaymentControls délègue mark_order_paid au service sécurisé');
  assert.ok(
    ordersServerHelper.includes('db.runTransaction(') &&
      ordersServerHelper.includes('order_req_') &&
      ordersServerHelper.includes('paidTransactionId'),
    'ordersActionsHelper exécute mark_order_paid dans db.runTransaction idempotente'
  );
  assert.ok(gigModal.includes('markGigInvoicePaidTransaction'), 'useGigPayment (GigDetailsModal) utilise runTransaction idempotent');

  // Vérification anti-doublon du moteur comptable une fois le trajet km remboursé
  const eventPaidKm = {
    id: 'evt_km',
    titre: 'Sortie',
    date: '2026-05-01',
    distanceAllerRetourKm: 100,
    kmReimbursements: { drv_1: { paid: true, transactionId: 'km_refund_evt_km_drv_1' } },
    inscriptions: [{ userId: 'drv_1', userName: 'Luc', status: 'present', transport: 'propre', demandeRemboursementKm: true }]
  };
  const txPaidKm = [
    { id: 'km_refund_evt_km_drv_1', date: '2026-05-02', type: 'depense', categorie: 'Frais Kilométriques', montant: 25, eventId: 'evt_km', driverId: 'drv_1', source: 'kilometric_reimbursement' }
  ];
  const res = compileTreasuryLedger({
    events: [eventPaidKm],
    transactions: txPaidKm,
    associationSettings: { indemniteKilometrique: 0.25, enableCarpoolReimbursement: true },
    startDate: '2026-01-01',
    endDate: '2026-12-31'
  });
  assert.equal(res.categoriesBreakdown.depense['Frais Kilométriques'], 25, 'Trajet km remboursé ne doit être compté qu une seule fois');
});

await test('2.4 Mode Démo : zéro double comptage sur INITIAL_DEMO_DATA et blocage fetch() simulateur HelloAsso', async () => {
  const { INITIAL_DEMO_DATA } = await import('../src/data/demoData.js');
  const demoAssoc = INITIAL_DEMO_DATA.associations[0];
  const demoLedger = compileTreasuryLedger({
    members: INITIAL_DEMO_DATA.users,
    transactions: INITIAL_DEMO_DATA.transactions,
    events: [],
    associationSettings: demoAssoc,
    startDate: '2026-01-01',
    endDate: '2026-12-31'
  });

  // 1140 € cotisations (unique, pas 1140 + 19*60 = 2280 !), 600 € presta + 500 € subvention = 2240 €, dépenses = 1035 €, solde = 1205 €
  assert.equal(demoLedger.categoriesBreakdown.recette['Cotisations'], 1140);
  assert.equal(demoLedger.totalRecettes, 2240);
  assert.equal(demoLedger.totalDepenses, 1035);
  assert.equal(demoLedger.solde, 1205);

  const cotBlockSrc = readSrc('src/components/treasury/CotisationsBlock.jsx');
  assert.ok(cotBlockSrc.includes('if (isDemoMode())'), 'CotisationsBlock bloque le fetch webhook réel en Mode Démo');
  assert.ok(cotBlockSrc.includes('buildHelloAssoWebhookUrl('), 'CotisationsBlock résout la région dynamiquement');
});

// ---------------------------------------------------------------------------
// 3. Cloisonnement RBAC intra-pôle & non-régression ca-finances (readOnly)
// ---------------------------------------------------------------------------
await test('3.1 Cloisonnement RBAC intra-pôle : délégué frais-km seul ou cotisations seul', async () => {
  const onlyFraisCheck = (tabId, poleId) => poleId === 'tresorerie' && tabId === 'frais-km';
  const onlyCotisCheck = (tabId, poleId) => poleId === 'tresorerie' && tabId === 'cotisations';

  const fraisTabs = resolveAllowedTreasuryTabs({ checkTabAccess: onlyFraisCheck });
  assert.deepEqual(fraisTabs, ['frais-km']);
  assert.equal(resolveEffectiveTreasuryTab({ requestedTab: 'dashboard-finance', allowedTabs: fraisTabs }), 'frais-km');
  assert.equal(resolveEffectiveTreasuryTab({ requestedTab: 'operations-diverses', allowedTabs: fraisTabs }), 'frais-km');

  const cotisTabs = resolveAllowedTreasuryTabs({ checkTabAccess: onlyCotisCheck });
  assert.deepEqual(cotisTabs, ['cotisations']);
  assert.equal(resolveEffectiveTreasuryTab({ requestedTab: 'reports-exports', allowedTabs: cotisTabs }), 'cotisations');

  // Deep-link /app/treasury?tab=frais-km autorisé pour délégué frais-km, refusé pour délégué cotisations seul
  const dlFraisOk = resolveInternalDestination('/app/treasury?tab=frais-km', {
    hasAccessTresorerie: true,
    canAccessTreasuryTab: (t) => onlyFraisCheck(t, 'tresorerie')
  });
  assert.equal(dlFraisOk.poleId, 'tresorerie');
  assert.equal(dlFraisOk.tabId, 'frais-km');

  const dlOpsRefused = resolveInternalDestination('/app/treasury?tab=operations-diverses', {
    hasAccessTresorerie: true,
    canAccessTreasuryTab: (t) => onlyFraisCheck(t, 'tresorerie')
  });
  assert.equal(dlOpsRefused.poleId, 'mon-espace');

  const dlFraisRefused = resolveTreasuryNavigationTarget({
    segment: 'treasury',
    tabParam: 'frais-km',
    searchParams: new URLSearchParams('tab=frais-km'),
    canAccessTreasuryTab: (t) => onlyCotisCheck(t, 'tresorerie')
  });
  assert.equal(dlFraisRefused.poleId, 'mon-espace');
  assert.equal(dlFraisRefused.scrollToId, 'member-expense-section');
});

await test('3.2 Non-régression ca-finances (readOnly) et garde Break-Glass dans App.jsx & useTreasury.js', async () => {
  const caTabs = resolveAllowedTreasuryTabs({ readOnly: true, checkTabAccess: () => true });
  assert.deepEqual(caTabs, ['dashboard-finance']);
  assert.equal(resolveEffectiveTreasuryTab({ requestedTab: 'operations-diverses', allowedTabs: caTabs, readOnly: true }), 'dashboard-finance');

  const tmSrc = readSrc('src/components/TreasuryManager.jsx');
  const tdSrc = readSrc('src/components/treasury/TreasuryDashboard.jsx');
  const useTreasSrc = readSrc('src/hooks/useTreasury.js');
  const appSrc = readSrc('src/App.jsx');

  assert.ok(tmSrc.includes('useTreasury(groupId, { readOnly: isReadOnly })'), 'TreasuryManager transmet readOnly à useTreasury');
  assert.ok(tdSrc.includes('!readOnly && canAccessReports && onSelectTab'), 'Raccourci reports-exports gardé par canAccessReports');
  assert.ok(useTreasSrc.includes('if (readOnly)'), 'useTreasury saute users/inventory/credentials en readOnly');
  assert.ok(useTreasSrc.includes('id: docSnap.id'), 'useTreasury hydrate id sur associationSettings');
  assert.ok(appSrc.includes('canAccessTreasuryTabForDeepLink'), 'App.jsx vérifie le deep-link par onglet Trésorerie');
  assert.ok(!appSrc.includes('isSystemOrSuperAdminOrMestre || isMasterKeyActive ||\n    canAccessPole(\'tresorerie\''), 'Break-Glass respecté sur deep-link Trésorerie');
});

console.log(`\n🎉 SUCCÈS TOTAL LOT 3A : ${passed} / ${passed} assertions validées.`);
