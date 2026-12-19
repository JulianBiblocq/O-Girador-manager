/**
 * Suite de tests de validation — Lot 4 / Palier 4A :
 * Sécurité Brevo & sendContractEmail, Pont Vitrine `submitPublicBookingRequest`,
 * Numérotation Séquentielle Légale, Centimes Entiers, Acompte/Solde,
 * Statuts unifiés et Synchronisation Bidirectionnelle `gigs_pipeline` ⇄ `/events`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const emailGuard = require(path.join(ROOT, 'functions/helpers/associationEmailGuardHelper.js'));
const bookingHelper = require(path.join(ROOT, 'functions/helpers/publicBookingHelper.js'));

const {
  formatBillingNumber,
  previewNextBillingNumberLabel,
  computeBillingTotalsCents
} = await import('../src/utils/billingSequenceService.js');

const {
  normalizeGigStatus,
  matchesGigStatus,
  getGigWorkflowStepIndex,
  isGigConfirmedStatus,
  isGigInvoicedOrBeyond,
  isGigPaidStatus
} = await import('../src/utils/diffusionUtils.js');

const {
  stripOptionPrefix,
  formatGigLogisticsHoraires,
  buildLinkedEventSyncPatch
} = await import('../src/services/gigAgendaSyncService.js');

const { INITIAL_DEMO_DATA } = await import('../src/data/demoData.js');

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`✅ ${name}`);
  passed++;
}

// ============================================================================
// 1. Sécurité Brevo, Open Mail Relay, sendContractEmail & Mode Démo
// ============================================================================
await test('1.1 Suppression définitive de exports.sendBrevoEmail et absence de rejectUnauthorized: false', () => {
  const fnIndex = readSrc('functions/index.js');
  assert.ok(!fnIndex.includes('exports.sendBrevoEmail'), 'exports.sendBrevoEmail ne doit plus exister');
  assert.ok(!fnIndex.includes('rejectUnauthorized: false'), 'tls.rejectUnauthorized: false doit être supprimé');
  assert.ok(fnIndex.includes('verifyBearerAuthHeader'), 'sendAssociationEmail doit vérifier le Bearer ID Token');
  assert.ok(fnIndex.includes('authorizeGroupEmailSender'), 'sendAssociationEmail & sendContractEmail doivent contrôler le RBAC');
  assert.ok(fnIndex.includes('validateAttachmentsSize'), 'sendAssociationEmail doit plafonner les pièces jointes');
  assert.ok(fnIndex.includes('exports.submitPublicBookingRequest'), 'submitPublicBookingRequest doit être exportée');
});

await test('1.2 verifyBearerAuthHeader rejette absence ou token invalide (401) et accepte token valide', async () => {
  const mockAuth = {
    verifyIdToken: async (tok) => {
      if (tok === 'valid-tok') return { uid: 'uid_diff_1' };
      throw new Error('invalid token');
    }
  };
  const noHdr = await emailGuard.verifyBearerAuthHeader(mockAuth, { headers: {} });
  assert.equal(noHdr.ok, false);
  assert.equal(noHdr.status, 401);

  const badTok = await emailGuard.verifyBearerAuthHeader(mockAuth, { headers: { authorization: 'Bearer wrong' } });
  assert.equal(badTok.ok, false);
  assert.equal(badTok.status, 401);

  const goodTok = await emailGuard.verifyBearerAuthHeader(mockAuth, { headers: { authorization: 'Bearer valid-tok' } });
  assert.equal(goodTok.ok, true);
  assert.equal(goodTok.uid, 'uid_diff_1');
});

await test('1.3 authorizeGroupEmailSender bloque membre simple, cross-tenant, pending/archivé et autorise Diffusion/inheritsFrom', async () => {
  const users = {
    u_simple: { groupId: 'asso_a', role: 'membre', tags: ['Batuqueiro'] },
    u_cross: { groupId: 'asso_b', role: 'admin', tags: ['Bureau'] },
    u_pending: { groupId: 'asso_a', role: 'diffusion', statutActuel: 'pending', isNew: true },
    u_new_onboarded: { groupId: 'asso_a', role: 'diffusion', isNew: true, onboardingCompleted: true },
    u_pending_flag: { groupId: 'asso_a', role: 'diffusion', pending: true },
    u_archived: { groupId: 'asso_a', role: 'mestre', isArchived: true },
    u_diff: { groupId: 'asso_a', role: 'membre', tags: ['Booking'] },
    u_inherit: { groupId: 'asso_a', role: 'membre', tags: ['Chargé Tournée'] }
  };
  const assocs = {
    asso_a: {
      nom: 'Asso A',
      tagsDisponibles: [
        { id: 'charge_tournee', nomM: 'Chargé Tournée', inheritsFrom: ['Diffusion'] },
        { id: 'diffusion', nomM: 'Diffusion' }
      ],
      permissionsMatrice: { diffusion: ['Diffusion'] }
    }
  };
  const mockDb = {
    collection: (col) => ({
      doc: (id) => ({
        get: async () => {
          const map = col === 'users' ? users : assocs;
          return map[id] ? { exists: true, data: () => map[id] } : { exists: false };
        }
      })
    })
  };

  assert.equal((await emailGuard.authorizeGroupEmailSender({ db: mockDb, uid: 'u_simple', groupId: 'asso_a' })).status, 403);
  assert.equal((await emailGuard.authorizeGroupEmailSender({ db: mockDb, uid: 'u_cross', groupId: 'asso_a' })).status, 403);
  assert.equal((await emailGuard.authorizeGroupEmailSender({ db: mockDb, uid: 'u_pending', groupId: 'asso_a' })).status, 403);
  assert.equal(emailGuard.isActiveMemberRecord(users.u_new_onboarded), false);
  assert.equal(emailGuard.isActiveMemberRecord(users.u_pending_flag), false);
  assert.equal((await emailGuard.authorizeGroupEmailSender({ db: mockDb, uid: 'u_new_onboarded', groupId: 'asso_a' })).status, 403);
  assert.equal((await emailGuard.authorizeGroupEmailSender({ db: mockDb, uid: 'u_pending_flag', groupId: 'asso_a' })).status, 403);
  assert.equal((await emailGuard.authorizeGroupEmailSender({ db: mockDb, uid: 'u_archived', groupId: 'asso_a' })).status, 403);
  assert.equal((await emailGuard.authorizeGroupEmailSender({ db: mockDb, uid: 'u_diff', groupId: 'asso_a' })).ok, true);
  assert.equal((await emailGuard.authorizeGroupEmailSender({ db: mockDb, uid: 'u_inherit', groupId: 'asso_a' })).ok, true);
});

await test('1.4 Échappement HTML et plafond 10 Mo / 14 Mo Base64 sur pièces jointes', () => {
  const escaped = emailGuard.sanitizeTextToHtml('Bonjour <script>alert("x")</script>\nLigne 2');
  assert.equal(escaped, 'Bonjour &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;<br/>Ligne 2');

  const okAtt = emailGuard.validateAttachmentsSize([{ name: 'devis.pdf', content: 'A'.repeat(1024) }]);
  assert.equal(okAtt.ok, true);

  const hugeAtt = emailGuard.validateAttachmentsSize([{ name: 'huge.pdf', content: 'A'.repeat(15 * 1024 * 1024) }]);
  assert.equal(hugeAtt.ok, false);
  assert.equal(hugeAtt.status, 413);
});

await test('1.5 sendContractEmail utilise DEFAULT_SENDER_EMAIL en mode ogirador et emailService.js garde isDemoMode + Bearer', () => {
  const fnIndex = readSrc('functions/index.js');
  assert.ok(fnIndex.includes('const emailSenderAddress = useCustomBrevo ? emailReplyTo : DEFAULT_SENDER_EMAIL;'));
  assert.ok(fnIndex.includes("allowedPoles: ['diffusion', 'agenda']"));

  const emailSvc = readSrc('src/utils/emailService.js');
  assert.ok(emailSvc.includes('if (isDemoMode())'), 'emailService.js doit court-circuiter en Mode Démo');
  assert.ok(emailSvc.includes('Authorization: `Bearer ${idToken}`'), 'emailService.js doit transmettre le Bearer ID Token');
});

// ============================================================================
// 2. Pont Vitrine Publique `submitPublicBookingRequest` & Données Démo
// ============================================================================
await test('2.1 publicBookingHelper crée dans /gigs_pipeline au statut 1_demande, bloque honeypot et applique rate-limit IP', async () => {
  const createdGigs = [];
  const createdNotifs = [];
  const rateStore = new Map();

  const mockDb = {
    collection: (col) => {
      if (col === 'associations') {
        return { doc: (id) => ({ get: async () => ({ exists: id === 'asso_demo', data: () => ({ nom: 'Asso Démo' }) }) }) };
      }
      if (col === '_booking_rate_limits') {
        return { doc: (id) => ({ __bucketId: id }) };
      }
      if (col === 'gigs_pipeline') {
        return { add: async (payload) => { createdGigs.push(payload); return { id: `gig_${createdGigs.length}` }; } };
      }
      if (col === 'users') {
        return {
          where: () => ({
            get: async () => ({
              forEach: (cb) => {
                cb({ id: 'u_mestre', data: () => ({ groupId: 'asso_demo', role: 'mestre', tags: [] }) });
                cb({ id: 'u_eleve', data: () => ({ groupId: 'asso_demo', role: 'eleve', tags: [] }) });
              }
            })
          }),
          doc: (uid) => ({
            collection: () => ({
              add: async (notif) => { createdNotifs.push({ uid, ...notif }); return { id: 'n_1' }; }
            })
          })
        };
      }
      throw new Error(`Unexpected collection ${col}`);
    },
    runTransaction: async (fn) => {
      const tx = {
        get: async (ref) => {
          const val = rateStore.get(ref.__bucketId);
          return val ? { exists: true, data: () => val } : { exists: false };
        },
        set: (ref, data) => { rateStore.set(ref.__bucketId, data); }
      };
      return fn(tx);
    }
  };

  // Honeypot rempli -> rejet silencieux sans écriture
  const botRes = await bookingHelper.handlePublicBookingSubmission({
    db: mockDb,
    request: { data: { groupId: 'asso_demo', website: 'https://spam.example', organizer: 'Bot' } }
  });
  assert.equal(botRes.filtered, true);
  assert.equal(createdGigs.length, 0);

  // Soumission légitime -> création dans /gigs_pipeline (1_demande) + notif responsable
  const basePayload = {
    groupId: 'asso_demo',
    organizer: 'Mairie Test',
    contactEmail: 'prog@mairie.fr',
    date: '2026-09-20',
    location: 'Place Centrale',
    eventName: 'Fête Automne',
    message: 'Demande de devis'
  };
  const okRes = await bookingHelper.handlePublicBookingSubmission({
    db: mockDb,
    request: { data: basePayload, rawRequest: { headers: { 'x-forwarded-for': '203.0.113.10' } } },
    nowMs: 1_700_000_000_000
  });
  assert.equal(okRes.success, true);
  assert.equal(createdGigs.length, 1);
  assert.equal(createdGigs[0].status, '1_demande');
  assert.equal(createdGigs[0].source, 'public_showcase');
  assert.equal(createdGigs[0].groupId, 'asso_demo');
  assert.equal(createdNotifs.length, 1);
  assert.equal(createdNotifs[0].uid, 'u_mestre');
  assert.equal(createdNotifs[0].targetUrl, '/app?pole=diffusion&tab=gigs-pipeline');

  // Rate-limit : 4 requêtes de plus autorisées (total 5), la 6e échoue en resource-exhausted
  for (let i = 0; i < 4; i++) {
    await bookingHelper.handlePublicBookingSubmission({
      db: mockDb,
      request: { data: basePayload, rawRequest: { headers: { 'x-forwarded-for': '203.0.113.10' } } },
      nowMs: 1_700_000_000_000 + (i + 1) * 1000
    });
  }
  await assert.rejects(
    () => bookingHelper.handlePublicBookingSubmission({
      db: mockDb,
      request: { data: basePayload, rawRequest: { headers: { 'x-forwarded-for': '203.0.113.10' } } },
      nowMs: 1_700_000_010_000
    }),
    (err) => err?.code === 'resource-exhausted'
  );
});

await test('2.2 PublicBookingModal utilise submitPublicBookingRequest et INITIAL_DEMO_DATA contient 3 dossiers + 3 contacts CRM', () => {
  const pubModal = readSrc('src/components/public/PublicBookingModal.jsx');
  assert.ok(pubModal.includes("httpsCallable(functions, 'submitPublicBookingRequest')"));
  assert.ok(!pubModal.includes('bookingRequests'));
  assert.ok(!pubModal.includes('notifyMembersByTag'));
  assert.ok(Array.isArray(INITIAL_DEMO_DATA.gigs_pipeline) && INITIAL_DEMO_DATA.gigs_pipeline.length >= 3);
  assert.ok(Array.isArray(INITIAL_DEMO_DATA.contacts_diffusion) && INITIAL_DEMO_DATA.contacts_diffusion.length >= 3);
});

// ============================================================================
// 3. Numérotation Séquentielle, Centimes Entiers, Facture vs Devis & Acompte/Solde
// ============================================================================
await test('3.1 Numérotation séquentielle DEV/FAC/CTR, zéro Math.random() et calculs exacts en centimes (3 * 19.99 === 59.97)', () => {
  assert.equal(formatBillingNumber('devis', 2026, 1), 'DEV-2026-0001');
  assert.equal(formatBillingNumber('facture', 2026, 42), 'FAC-2026-0042');
  assert.equal(formatBillingNumber('contrat', 2026, 7), 'CTR-2026-0007');
  assert.equal(previewNextBillingNumberLabel('facture', 2026), 'FAC-2026-AUTO');

  const totals = computeBillingTotalsCents(
    [{ quantite: 3, prixUnitaire: 19.99 }],
    { acomptePct: 30 }
  );
  assert.equal(totals.totalHT, 59.97);
  assert.equal(totals.totalTTC, 59.97);
  assert.equal(totals.totalTTCCents, 5997);
  assert.equal(totals.acompteMontant, 17.99);
  assert.equal(totals.soldeMontant, 41.98);

  const quoteModal = readSrc('src/components/diffusion/GigQuoteGeneratorModal.jsx');
  const invModal = readSrc('src/components/diffusion/GigInvoiceGeneratorModal.jsx');
  const sigWorkflow = readSrc('src/utils/diffusionSignatureWorkflow.js');
  assert.ok(!quoteModal.includes('Math.random('), 'GigQuoteGeneratorModal ne doit plus utiliser Math.random()');
  assert.ok(!invModal.includes('Math.random('), 'GigInvoiceGeneratorModal ne doit plus utiliser Math.random()');
  assert.ok(quoteModal.includes('useBillingModalSignatureBridge'));
  assert.ok(invModal.includes('useBillingModalSignatureBridge'));
  assert.ok(sigWorkflow.includes('allocateNextBillingNumber'));
  assert.ok(quoteModal.includes('hydratedSessionRef'));
  assert.ok(invModal.includes('hydratedSessionRef'));
});

await test('3.2 GigSendEmailModal distingue Facture vs Devis, affiche statusMessage.text et treasuryPaymentsAtomic lit gig.eventId', () => {
  const sendMail = readSrc('src/components/diffusion/GigSendEmailModal.jsx');
  const banner = readSrc('src/components/diffusion/EmailStatusBanner.jsx');
  const atomic = readSrc('src/utils/treasuryPaymentsAtomic.js');
  const lastDate = readSrc('src/utils/updateContactLastDate.js');

  assert.ok(sendMail.includes("invoicePayload?.type === 'facture'"));
  // Libellé désormais résolu via la clé i18n diffusion.email.invoiceModalTitle (docKey invoice / quote).
  assert.ok(sendMail.includes('diffusion.email.${docKey}ModalTitle') && sendMail.includes("const docKey = isFacture ? 'invoice' : 'quote'"));
  // Bandeau factorisé : message = statusMessage (ou feedback) ; le texte reste lu via 	ext || message.
  assert.ok(banner.includes('message.text || message.message') && banner.includes('statusMessage ||'));
  assert.ok(atomic.includes('gig.eventId || gig.linkedEventId || gigData.eventId || gigData.linkedEventId || null'));
  assert.ok(atomic.includes('inv_acompte_') && atomic.includes('gig_acompte_') && atomic.includes('gig_pay_'));
  assert.ok(!lastDate.includes('forEach(async'), 'updateContactLastDate ne doit plus utiliser forEach(async)');
  assert.ok(lastDate.includes('Promise.all('));
});

// ============================================================================
// 4. Statuts Unifiés & Synchronisation Bidirectionnelle `gigs_pipeline` ⇄ `/events`
// ============================================================================
await test('4.1 Normalisation statuts (4_contrat_envoye, 5_facture_emise) et Stepper / BoardView cohérents', () => {
  assert.equal(normalizeGigStatus('4_contrat_envoye'), '4_contrat');
  assert.equal(normalizeGigStatus('5_facture_emise'), '5_facture');
  assert.equal(normalizeGigStatus('6_valide'), '6_paye');
  assert.equal(normalizeGigStatus('1_demande_recue'), '1_demande');
  assert.equal(matchesGigStatus('5_facture_emise', '5_facture'), true);
  assert.equal(getGigWorkflowStepIndex('4_contrat_envoye'), 3);
  assert.equal(getGigWorkflowStepIndex('5_facture_emise'), 4);
  assert.equal(isGigConfirmedStatus('4_contrat_envoye'), true);
  assert.equal(isGigInvoicedOrBeyond('5_facture'), true);
  assert.equal(isGigPaidStatus('6_valide'), true);

  const stepper = readSrc('src/components/diffusion/GigWorkflowStepper.jsx');
  const board = readSrc('src/components/diffusion/GigsPipelineBoardView.jsx');
  const details = readSrc('src/components/diffusion/GigDetailsModal.jsx');
  assert.ok(stepper.includes('getGigWorkflowStepIndex'));
  // Variantes de statut tolérées par la vue Kanban (g/statusObj) comme par la vue tableau (s).
  const table = readSrc('src/components/diffusion/GigsPipelineTableView.jsx');
  assert.ok(board.includes('matchesGigStatus(g.status, statusObj.id)'));
  assert.ok(table.includes('matchesGigStatus(gig.status, s.id)'));
  assert.ok(!details.includes("Fonctionnalité en cours d'intégration"));
});

await test('4.2 Filtre where(groupId) dans GigEventCreateModal & gigAgendaSyncService (levée OPTION, annulation 7_annule, unlink)', () => {
  const evtCreate = readSrc('src/components/diffusion/GigEventCreateModal.jsx');
  const useGigs = readSrc('src/hooks/useGigsPipeline.js');
  const delUtils = readSrc('src/utils/eventDeletionUtils.js');

  assert.ok(evtCreate.includes("where('groupId', '==', effectiveGroupId), where('gigId', '==', gig.id)"));
  assert.ok(evtCreate.includes("where('groupId', '==', effectiveGroupId), where('createdFromGigId', '==', gig.id)"));
  assert.ok(!useGigs.includes('createAgendaOption'), 'Export mort createAgendaOption doit être supprimé');
  assert.ok(useGigs.includes('syncGigToLinkedEvent'));
  assert.ok(useGigs.includes('cleanupLinkedEventOnGigDelete'));
  assert.ok(delUtils.includes('unlinkGigOnAgendaEventDelete'));

  assert.equal(stripOptionPrefix('[OPTION] - Festival Estival'), 'Festival Estival');
  assert.equal(
    formatGigLogisticsHoraires({ heureArrivee: '15:00', heureBalances: '16:00', heurePassage: '18:00' }),
    'Arrivée: 15:00 | Balances: 16:00 | Passage: 18:00'
  );

  const confirmPatch = buildLinkedEventSyncPatch(
    { status: '4_contrat_envoye', eventName: 'Festival Estival', date: '2026-08-12', location: 'Quai', amount: 1200 },
    { titre: '[OPTION] - Festival Estival', isOption: true }
  );
  assert.equal(confirmPatch.isOption, false);
  assert.equal(confirmPatch.status, 'confirme');
  assert.equal(confirmPatch.titre, 'Festival Estival');

  const cancelPatch = buildLinkedEventSyncPatch(
    { status: '7_annule', eventName: 'Festival Estival' },
    { titre: '[OPTION] - Festival Estival', isOption: true }
  );
  assert.equal(cancelPatch.status, 'annule');
  assert.equal(cancelPatch.isOption, false);
});

console.log(`\n🎉 Lot 4A — ${passed}/${passed} tests réussis (100 % PASS) !`);
