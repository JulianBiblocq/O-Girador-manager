/**
 * Suite de tests unitaires — Pôle Diffusion Passe A pré-v1.9.0 :
 * 1) Vérité financière AG & Trésorerie (zéro double comptage, exclusion annulé/option, dédoublonnage inter-saisons)
 * 2) Reconnaissance `public_showcase` + `vitrine_publique` dans les statistiques Vitrine d'AG
 * 3) Isolation stricte des signatures Devis / Contrat / Facture + conformité `isSignatureTrackingOnlyUpdate()`
 * 4) Protection non régressive du statut CRM en relance & liaison/création anti-doublon vers le Carnet
 * 5) Parité stricte 1:1 FR/PT et retrait du doublon legacy `SendContractModal.jsx`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const { compileTreasuryLedger } = await import('../src/utils/treasuryLedgerEngine.js');
const { computeAgReportIndicators } = await import('../src/utils/agReportsExportUtils.js');
const { computeAudienceAndDiffusion } = await import('../src/utils/secretariatMetrics.js');
const { buildLinkedEventSyncPatch } = await import('../src/services/gigAgendaSyncService.js');
const { resolveGigDocumentsSignatures } = await import('../src/utils/gigDocumentsSignatureUtils.js');
const {
  buildGigBillingSyncPatch,
  buildNonRegressiveContactPatch,
  resolveRelanceContactGuard,
  findExistingContactForGigPromotion,
  buildContactDraftFromGig
} = await import('../src/utils/gigPipelinePassAUtils.js');
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`✅ ${name}`);
  passed++;
}

// ---------------------------------------------------------------------------
// 1. Vérité financière AG & Trésorerie (anti-double comptage, exclusion & inter-saisons)
// ---------------------------------------------------------------------------
await test('1.1 computeAgReportIndicators ne double pas une prestation payée liée à un événement et exclut annulés/options', () => {
  const events = [
    { id: 'evt_paid', titre: 'Carnaval', type: 'prestation', date: '2026-06-15', status: 'confirme', gigId: 'gig_1', montantRecette: 1200, budgetRecettes: [{ libelle: 'Prestation', montant: 1200 }], montantDepense: 100 },
    { id: 'evt_unpaid', titre: 'Fête été', type: 'prestation', date: '2026-07-10', status: 'confirme', montantRecette: 500, montantDepense: 50 },
    { id: 'evt_cancel', titre: 'Annulé', type: 'prestation', date: '2026-07-12', status: 'annule', montantRecette: 900, montantDepense: 200 },
    { id: 'evt_opt', titre: '[OPTION] - Essai', type: 'prestation', date: '2026-07-20', isOption: true, status: 'a_confirmer', montantRecette: 800, montantDepense: 150 }
  ];
  const transactions = [
    { id: 'gig_pay_gig_1', type: 'recette', date: '2026-06-20', montant: 1200, gigId: 'gig_1', eventId: 'evt_paid', source: 'facturation_gig' }
  ];
  const isWithinRange = (d) => String(d || '').slice(0, 10) >= '2026-01-01' && String(d || '').slice(0, 10) <= '2026-12-31';

  const res = computeAgReportIndicators({
    rawEvents: events,
    rawTransactions: transactions,
    isWithinRange
  });

  // 1200 (tx gig_1, non doublé par evt_paid) + 500 (evt_unpaid) = 1700 ; annulé (900) et option (800) exclus
  assert.equal(res.recettesGlobales, 1700);
  // 100 (evt_paid) + 50 (evt_unpaid) = 150 ; annulé (200) et option (150) exclus
  assert.equal(res.depensesGlobales, 150);
  assert.equal(res.soldeNet, 1550);
});

await test('1.2 Dédoublonnage inter-saisons N-1 / N en Trésorerie et AG + remise à zéro budgetRecettes sur 7_annule', () => {
  const events = [
    { id: 'evt_n1', titre: 'Concert Décembre N-1', type: 'prestation', date: '2025-12-20', status: 'confirme', gigId: 'gig_n1', montantRecette: 1000, budgetRecettes: [{ libelle: 'Cachet', montant: 1000 }] },
    { id: 'evt_opt_n1', titre: '[OPTION] - Option', type: 'prestation', date: '2025-12-22', isOption: true, status: 'a_confirmer', montantRecette: 600 },
    { id: 'evt_ann_n1', titre: 'Annulé N-1', type: 'prestation', date: '2025-12-23', status: 'annule', montantRecette: 700 }
  ];
  const transactions = [
    { id: 'gig_pay_gig_n1', type: 'recette', date: '2026-01-12', montant: 1000, gigId: 'gig_n1', eventId: 'evt_n1', source: 'facturation_gig' }
  ];

  // Exercice N-1 (2025) : la prestation déjà réglée en 2026 ne doit pas compter en 2025
  const ledgerN1 = compileTreasuryLedger({ events, transactions, startDate: '2025-01-01', endDate: '2025-12-31' });
  assert.equal(ledgerN1.totalRecettes, 0);

  // Exercice N (2026) : la recette encaissée en janvier 2026 compte exactement 1 fois
  const ledgerN = compileTreasuryLedger({ events, transactions, startDate: '2026-01-01', endDate: '2026-12-31' });
  assert.equal(ledgerN.totalRecettes, 1000);

  const agN1 = computeAgReportIndicators({
    rawEvents: events,
    rawTransactions: transactions,
    isWithinRange: (d) => String(d || '').slice(0, 10) >= '2025-01-01' && String(d || '').slice(0, 10) <= '2025-12-31'
  });
  assert.equal(agN1.recettesGlobales, 0);

  const syncAmountPatch = buildLinkedEventSyncPatch({ status: '4_contrat', amount: 1450, eventName: 'Parade' }, { budgetRecettes: [{ id: '1', libelle: 'Cachet', montant: 1000 }] });
  assert.equal(syncAmountPatch.montantRecette, 1450);
  assert.deepEqual(syncAmountPatch.budgetRecettes, [{ id: '1', libelle: 'Cachet', montant: 1450 }]);

  const cancelPatch = buildLinkedEventSyncPatch({ status: '7_annule', amount: 1450, eventName: 'Parade' }, { isOption: false });
  assert.equal(cancelPatch.montantRecette, 0);
  assert.deepEqual(cancelPatch.budgetRecettes, []);
});

// ---------------------------------------------------------------------------
// 2. Statistiques Vitrine d'AG (`public_showcase` et `vitrine_publique`)
// ---------------------------------------------------------------------------
await test('2.1 computeAudienceAndDiffusion comptabilise public_showcase et vitrine_publique', () => {
  const gigs = [
    { id: 'g1', source: 'public_showcase', status: '4_contrat', date: '2026-05-01' },
    { id: 'g2', source: 'vitrine_publique', status: '1_demande', date: '2026-05-10' },
    { id: 'g3', source: 'manual', status: '6_paye', date: '2026-05-12' }
  ];
  const stats = computeAudienceAndDiffusion(gigs, 420, () => true);
  assert.equal(stats.vitrineRequestsTotal, 2);
  assert.equal(stats.vitrineRequestsConverted, 1);
  assert.equal(stats.conversionRate, 50);
});

// ---------------------------------------------------------------------------
// 3. Isolation des signatures Devis / Contrat / Facture & conformité firestore.rules
// ---------------------------------------------------------------------------
await test('3.1 Isolation stricte des 3 pièces et conformité liste blanche 8 clés signataire', () => {
  const quotePatch = buildGigBillingSyncPatch({
    docType: 'devis',
    docId: 'inv_q1',
    finalNumero: 'DEV-2026-0001',
    totals: { totalTTC: 900 },
    billingData: {},
    currentStatus: '1_demande'
  });
  assert.equal(quotePatch.quoteId, 'inv_q1');
  assert.equal('signatureStatus' in quotePatch, false);
  assert.equal('signedPdfPath' in quotePatch, false);

  const invoicePatch = buildGigBillingSyncPatch({
    docType: 'facture',
    docId: 'inv_f1',
    finalNumero: 'FAC-2026-0001',
    totals: { totalTTC: 900 },
    billingData: { acomptePct: 30, acompteMontant: 270, soldeMontant: 630 },
    currentStatus: '6_paye'
  });
  assert.equal(invoicePatch.invoiceId, 'inv_f1');
  assert.equal('status' in invoicePatch, false, 'Ne jamais rétrograder un dossier déjà 6_paye');
  assert.equal('signatureStatus' in invoicePatch, false);
  assert.equal('signedPdfPath' in invoicePatch, false);

  // Contrat signé sur `gigs_pipeline`, Devis en attente sur `invoices/{quoteId}`, Facture en correction sur `invoices/{invoiceId}`
  const resolved = resolveGigDocumentsSignatures({
    gig: {
      id: 'gig_42',
      quoteId: 'inv_q1',
      quoteNumber: 'DEV-2026-0001',
      contractNumber: 'CTR-2026-0002',
      invoiceId: 'inv_f1',
      invoiceNumber: 'FAC-2026-0003',
      signatureStatus: 'signed',
      signedPdfPath: 'associations/asso1/signed_documents/req_ctr.pdf',
      signedByName: 'Camille Présidente',
      signatureRequestId: 'req_ctr'
    },
    quoteDoc: {
      id: 'inv_q1',
      numero: 'DEV-2026-0001',
      signatureStatus: 'attente_signature',
      signatureRequestId: 'req_dev'
    },
    invoiceDoc: {
      id: 'inv_f1',
      numero: 'FAC-2026-0003',
      signatureStatus: 'changes_requested',
      signatureComment: 'Corriger le montant de l’acompte',
      signatureRequestId: 'req_fac'
    },
    signatureRequests: [
      { id: 'req_ctr', docType: 'contrat', sourceDocId: 'gig_42', status: 'signed' }
    ]
  });

  assert.equal(resolved.devis.signatureStatus, 'attente_signature');
  assert.equal(resolved.devis.signedPdfPath, '');
  assert.equal(resolved.contrat.signatureStatus, 'signed');
  assert.equal(resolved.contrat.signedPdfPath, 'associations/asso1/signed_documents/req_ctr.pdf');
  assert.equal(resolved.contrat.defaultFilename, 'Contrat_CTR-2026-0002_signe.pdf');
  assert.equal(resolved.facture.signatureStatus, 'changes_requested');
  assert.equal(resolved.facture.signatureComment, 'Corriger le montant de l’acompte');
  assert.equal(resolved.facture.signedPdfPath, '');

  // Protection contre un ancien résidu facture sur les champs plats du dossier
  const legacyRes = resolveGigDocumentsSignatures({
    gig: {
      id: 'gig_old',
      signatureStatus: 'signed',
      signedPdfPath: 'associations/asso1/signed_documents/req_old_fac.pdf',
      signatureRequestId: 'req_old_fac'
    },
    signatureRequests: [
      { id: 'req_old_fac', docType: 'facture', sourceDocId: 'inv_old', status: 'signed', signedPdfPath: 'associations/asso1/signed_documents/req_old_fac.pdf', pdfPayload: { gigId: 'gig_old' } }
    ]
  });
  assert.equal(legacyRes.contrat.signatureStatus, '');
  assert.equal(legacyRes.facture.signatureStatus, 'signed');

  // Vérification stricte de la liste blanche 8 clés écrite par le signataire
  const allowedKeys = new Set([
    'signatureStatus', 'signatureRequestId', 'signatureRole', 'signedPdfPath',
    'signedByName', 'signedAt', 'signatureComment', 'updatedAt'
  ]);
  const actionsSrc = readSrc('src/services/signatureRequestActionsService.js');
  const syncCalls = [...actionsSrc.matchAll(/syncSourceDocumentSignature\([^,]+,\s*[^,]+,\s*\{([\s\S]*?)\}\)/g)];
  assert.ok(syncCalls.length >= 2);
  for (const match of syncCalls) {
    const keys = [...match[1].matchAll(/([a-zA-Z0-9_]+)\s*(?::|,|$)/gm)]
      .map((m) => m[1])
      .filter((k) => !['request', 'id', 'targetRole', 'effectiveName', 'serverTimestamp', 'cleanComment'].includes(k));
    for (const key of keys) {
      assert.ok(allowedKeys.has(key), `Clé non autorisée par isSignatureTrackingOnlyUpdate : ${key}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 4. Ponts CRM : non-rétrogradation en relance & promotion anti-doublon
// ---------------------------------------------------------------------------
await test('4.1 Relance depuis un dossier respecte ne_pas_relancer et ne rétrograde jamais statut_prospection', () => {
  const guardAdvanced = resolveRelanceContactGuard(
    { id: 'gig_1', contactId: 'c1' },
    { id: 'c1', statut_prospection: 'relance_2', ne_pas_relancer: false }
  );
  assert.equal(guardAdvanced.isBlocked, false);
  assert.equal(guardAdvanced.nextAutoStatus, null);

  const guardBlocked = resolveRelanceContactGuard(
    { id: 'gig_1', contactId: 'c2' },
    { id: 'c2', statut_prospection: 'non_contacte', ne_pas_relancer: true }
  );
  assert.equal(guardBlocked.isBlocked, true);

  const guardNoContact = resolveRelanceContactGuard({ id: 'gig_no_crm' }, null);
  assert.equal(guardNoContact.nextAutoStatus, null);

  const nonRegressive = buildNonRegressiveContactPatch(
    { statut_prospection: 'relance_2' },
    { todayStr: '2026-06-01', prospectStatus: 'contact_1' }
  );
  assert.equal('statut_prospection' in nonRegressive, false);

  const advanceFromInit = buildNonRegressiveContactPatch(
    { statut_prospection: 'non_contacte' },
    { todayStr: '2026-06-01', onlyAdvanceFromNonContacted: true }
  );
  assert.equal(advanceFromInit.statut_prospection, 'contact_1');
});

await test('4.2 Promotion organisateur vers Carnet : liaison anti-doublon e-mail / (structure, ville) et création propre', () => {
  const existing = [
    { id: 'c_mail', nom_structure: 'Mairie Nord', email: 'Prog@Mairie.FR', ville: 'Lille' },
    { id: 'c_city', nom_structure: 'Festival du Soleil', email: '', ville: 'Nantes' }
  ];

  const byMail = findExistingContactForGigPromotion({ contactEmail: ' prog@mairie.fr ', organizer: 'Autre' }, existing);
  assert.equal(byMail?.id, 'c_mail');

  const byOrgCity = findExistingContactForGigPromotion({ organizer: 'Festival du Soleil', location: 'nantes' }, existing);
  assert.equal(byOrgCity?.id, 'c_city');

  const draftNew = buildContactDraftFromGig({
    organizer: 'Association Rive Gauche',
    contactEmail: 'booking@rivegauche.fr',
    location: 'Toulouse',
    status: '4_contrat'
  }, 'EUR');
  assert.equal(draftNew.nom_structure, 'Association Rive Gauche');
  assert.equal(draftNew.historique_relation, 'deja_joue');

  const draftProspect = buildContactDraftFromGig({ organizer: 'Comité des Fêtes', status: '1_demande' }, 'EUR');
  assert.equal(draftProspect.historique_relation, 'deja_echange');
});

// ---------------------------------------------------------------------------
// 5. Nettoyage doublon legacy, devise Pipeline & parité 1:1 FR/PT
// ---------------------------------------------------------------------------
await test('5.1 Retrait de SendContractModal.jsx, transmission associationSettings et parité 1:1 FR/PT', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'src/components/studio/SendContractModal.jsx')), false);
  const evtDetails = readSrc('src/components/EventDetails.jsx');
  assert.ok(!evtDetails.includes('SendContractModal'));
  assert.ok(evtDetails.includes("onNavigateToView('gigs-pipeline')"));

  const pipelineMgr = readSrc('src/components/diffusion/GigsPipelineManager.jsx');
  assert.ok(pipelineMgr.includes('<GigsPipelineKpiStrip gigs={seasonFilteredGigs} t={t} associationSettings={associationSettings} />'));
  assert.ok(pipelineMgr.includes('associationSettings={associationSettings}'));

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
  const missingInPt = [...frKeys].filter((k) => !ptKeys.has(k));
  const missingInFr = [...ptKeys].filter((k) => !frKeys.has(k));
  assert.deepEqual(missingInPt, [], `Clés absentes dans pt.js : ${missingInPt.join(', ')}`);
  assert.deepEqual(missingInFr, [], `Clés absentes dans fr.js : ${missingInFr.join(', ')}`);
});

console.log(`\n🎉 Diffusion Passe A — ${passed}/${passed} tests réussis (100 % PASS) !`);
