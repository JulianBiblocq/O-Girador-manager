/**
 * Suite de tests unitaires — Coche `✓` prestations confirmées,
 * levier « Prévenir la troupe » (ciblage complet par disciplines + anti-doublon)
 * et papier peint Cordel strictement isolé d'Organizador (hors Mostrador).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const {
  stripPrestationOptionPrefix,
  isConfirmedPrestationEvent,
  buildConfirmedEventStatusPatch
} = await import('../src/utils/agendaPrestationConfirmUtils.js');

const {
  filterMembersForPrestationDisciplines,
  buildPrestationConfirmedNotificationContent,
  notifyTroupePrestationConfirmed
} = await import('../src/utils/prestationConfirmNotifyService.js');

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`✅ ${name}`);
  passed++;
}

await test('1. isConfirmedPrestationEvent cible exclusivement les prestations confirmées hors option', () => {
  assert.equal(isConfirmedPrestationEvent({ type: 'prestation', status: 'confirme' }), true);
  assert.equal(isConfirmedPrestationEvent({ type: 'prestation', status: 'confirme', isOption: false, wasConfirmedLater: true }), true);
  assert.equal(isConfirmedPrestationEvent({ type: 'prestation', status: 'confirme', isOption: true }), false);
  assert.equal(isConfirmedPrestationEvent({ type: 'prestation', status: 'a_confirmer' }), false);
  assert.equal(isConfirmedPrestationEvent({ type: 'prestation', status: 'annule' }), false);
  assert.equal(isConfirmedPrestationEvent({ type: 'prestation', status: 'sondage' }), false);
  assert.equal(isConfirmedPrestationEvent({ type: 'repetition', status: 'confirme' }), false);
  assert.equal(isConfirmedPrestationEvent({ type: 'atelier', status: 'confirme' }), false);
  assert.equal(isConfirmedPrestationEvent({ type: 'stage', status: 'confirme' }), false);
  assert.equal(isConfirmedPrestationEvent({ type: 'reunion', status: 'confirme' }), false);
  assert.equal(isConfirmedPrestationEvent(null), false);
});

await test('2. buildConfirmedEventStatusPatch nettoie [OPTION] - , désactive isOption et trace wasConfirmedLater', () => {
  assert.equal(stripPrestationOptionPrefix('[OPTION] - Festival d’été'), 'Festival d’été');
  const patch = buildConfirmedEventStatusPatch({
    type: 'prestation',
    status: 'a_confirmer',
    isOption: true,
    titre: '[OPTION] - Festival d’été'
  });
  assert.deepEqual(patch, {
    status: 'confirme',
    isOption: false,
    wasConfirmedLater: true,
    titre: 'Festival d’été'
  });
  const alreadyClean = buildConfirmedEventStatusPatch({ type: 'prestation', status: 'confirme', titre: 'Concert' });
  assert.deepEqual(alreadyClean, { status: 'confirme', isOption: false });
});

await test('3. Ciblage par disciplines inclut les membres ayant répondu absent et exclut les archivés', () => {
  const members = [
    { id: 'u_perc', instrumentPrincipal: 'Alfaia', niveauDanse: 'aucun' },
    { id: 'u_dance', pratiqueDanse: true, niveauDanse: 'intermediaire', pratiquePercussion: false },
    { id: 'u_singer', pratiqueChant: true, niveauDanse: 'aucun' },
    { id: 'u_arch', instrumentPrincipal: 'Caixa', isArchived: true }
  ];
  const absentIns = [{ userId: 'u_perc', status: 'absent' }];

  const both = filterMembersForPrestationDisciplines(members, {
    includesPercussion: true, includesDance: true, inscriptions: absentIns
  }).map((m) => m.id);
  assert.deepEqual(both, ['u_perc', 'u_dance', 'u_singer']);

  const percOnly = filterMembersForPrestationDisciplines(members, {
    includesPercussion: true, includesDance: false, inscriptions: absentIns
  }).map((m) => m.id);
  assert.deepEqual(percOnly, ['u_perc', 'u_singer']);

  const danceOnly = filterMembersForPrestationDisciplines(members, {
    includesPercussion: false, includesDance: true, inscriptions: absentIns
  }).map((m) => m.id);
  assert.deepEqual(danceOnly, ['u_dance']);
});

await test('4. notifyTroupePrestationConfirmed envoie avant de marquer troupeConfirmNotified, protège contre les coupures réseau et bloque les doublons', async () => {
  const calls = { dispatch: [], update: [], order: [] };
  const deps = {
    getMembers: async () => [
      { id: 'u_perc', instrumentPrincipal: 'Alfaia', niveauDanse: 'aucun' },
      { id: 'u_dance', pratiqueDanse: true, niveauDanse: 'debutant', pratiquePercussion: false }
    ],
    dispatchBulk: async (payload) => {
      calls.order.push('dispatch');
      calls.dispatch.push(payload);
    },
    updateEvent: async (payload) => {
      calls.order.push('update');
      calls.update.push(payload);
    }
  };

  const frMsg = buildPrestationConfirmedNotificationContent({ titre: '[OPTION] - Parade', date: '2026-06-21' }, 'fr');
  assert.ok(frMsg.titre.includes('Parade') && frMsg.message.includes('officiellement confirmée'));
  const ptMsg = buildPrestationConfirmedNotificationContent({ titre: 'Parade', date: '2026-06-21' }, 'pt');
  assert.ok(ptMsg.titre.includes('Apresentação confirmada'));

  const res = await notifyTroupePrestationConfirmed({
    groupId: 'asso_test',
    eventId: 'evt_42',
    event: {
      titre: '[OPTION] - Parade',
      date: '2026-06-21',
      includesPercussion: true,
      includesDance: true,
      inscriptions: [{ userId: 'u_perc', status: 'absent' }]
    },
    actorUid: 'u_admin',
    locale: 'fr',
    deps
  });
  assert.equal(res.notified, true);
  assert.equal(res.count, 2);
  assert.deepEqual(calls.order, ['dispatch', 'update']);
  assert.deepEqual(calls.dispatch[0].recipientIds, ['u_perc', 'u_dance']);
  assert.equal(calls.dispatch[0].targetUrl, '/app/agenda?eventId=evt_42');
  assert.deepEqual(calls.update[0], { eventId: 'evt_42', groupId: 'asso_test', updates: { troupeConfirmNotified: true } });

  const failingUpdates = [];
  await assert.rejects(
    () => notifyTroupePrestationConfirmed({
      groupId: 'asso_test',
      eventId: 'evt_43',
      event: { titre: 'Parade Réseau', date: '2026-06-22', includesPercussion: true, includesDance: true },
      actorUid: 'u_admin',
      locale: 'fr',
      deps: {
        getMembers: deps.getMembers,
        dispatchBulk: async () => { throw new Error('NETWORK_DROP'); },
        updateEvent: async (payload) => { failingUpdates.push(payload); }
      }
    }),
    /NETWORK_DROP/
  );
  assert.equal(failingUpdates.length, 0, 'troupeConfirmNotified ne doit pas être posé si dispatchBulk échoue');

  const dup = await notifyTroupePrestationConfirmed({
    groupId: 'asso_test',
    eventId: 'evt_42',
    event: { titre: 'Parade', troupeConfirmNotified: true },
    deps
  });
  assert.equal(dup.notified, false);
  assert.equal(dup.skippedReason, 'already_notified');
  assert.equal(calls.dispatch.length, 1);
  assert.equal(calls.update.length, 1);
});

await test('4b. Création directe confirmée : aucun troupeConfirmNotified optimiste avant envoi, marquage délégué à notifyTroupePrestationConfirmed', () => {
  const eventCreationSrc = readSrc('src/utils/eventCreationUtils.js');
  const agendaDispatchSrc = readSrc('src/utils/agendaCreationDispatchUtils.js');
  const gigSubmitSrc = readSrc('src/utils/gigEventSubmitUtils.js');

  assert.equal(
    eventCreationSrc.includes('troupeConfirmNotified'),
    false,
    'eventCreationUtils ne doit plus pré-écrire troupeConfirmNotified avant l envoi'
  );
  assert.equal(
    gigSubmitSrc.includes('troupeConfirmNotified'),
    false,
    'gigEventSubmitUtils ne doit plus pré-écrire troupeConfirmNotified avant l envoi'
  );
  assert.equal(
    agendaDispatchSrc.includes('markNotified: false'),
    false,
    'agendaCreationDispatchUtils ne doit pas désactiver markNotified'
  );
  assert.ok(
    agendaDispatchSrc.includes('markNotified: true'),
    'agendaCreationDispatchUtils doit déléguer le marquage post-envoi à notifyTroupePrestationConfirmed'
  );
  assert.equal(
    gigSubmitSrc.includes('markNotified: false'),
    false,
    'gigEventSubmitUtils ne doit pas désactiver markNotified'
  );
  assert.ok(
    gigSubmitSrc.includes('markNotified: true'),
    'gigEventSubmitUtils doit déléguer le marquage post-envoi à notifyTroupePrestationConfirmed'
  );
});

await test('5. Textures SVG présentes et étanchéité stricte du papier peint hors Mostrador', () => {
  for (const name of ['pattern-maracatu-damas.svg', 'pattern-maracatu-gravure.svg', 'pattern-maracatu-rosace.svg']) {
    assert.ok(fs.existsSync(path.join(ROOT, 'public/textures', name)), `Texture manquante : ${name}`);
  }
  assert.ok(readSrc('src/styles/organizador-wallpaper.css').includes('.organizador-wallpaper-layer'));
  assert.ok(readSrc('src/components/LayoutShell.jsx').includes('organizador-wallpaper-layer'));
  assert.ok(readSrc('src/components/navigation/GuestLayoutShell.jsx').includes('organizador-wallpaper-layer'));

  for (const rel of [
    'src/components/public/VitrineRouteShell.jsx',
    'src/components/PublicHome.jsx',
    'src/components/public/volunteers/PublicVolunteerCallPage.jsx',
    'src/components/public/PublicMaintenancePage.jsx',
    'src/index.css'
  ]) {
    assert.equal(readSrc(rel).includes('organizador-wallpaper-layer'), false, `Fuite papier peint dans ${rel}`);
  }

  const gigModal = readSrc('src/components/diffusion/GigEventCreateModal.jsx');
  assert.equal(/\baddDoc\b/.test(gigModal), false, 'GigEventCreateModal ne doit plus utiliser addDoc');
  assert.ok(gigModal.includes('submitGigAgendaEvent'));
  assert.ok(readSrc('src/utils/gigEventSubmitUtils.js').includes('createAgendaEvent'));
  assert.ok(readSrc('src/components/agenda/AgendaEventTicketCard.jsx').includes("event.type !== 'prestation'"));
  assert.ok(readSrc('src/components/EventDetails.jsx').includes("event.type !== 'prestation'"));
});

console.log(`\n🎉 Prestation confirm / notify / wallpaper — ${passed}/${passed} tests réussis (100 % PASS) !`);
