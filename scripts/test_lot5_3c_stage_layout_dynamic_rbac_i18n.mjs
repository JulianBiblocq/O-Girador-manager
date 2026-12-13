/**
 * Suite de tests de validation — Lot 5.3-C :
 * 1. RBAC Piste A (`saveEventStageLayout`, `canCallerManageStageLayout` & `evaluateCanManageStageLayout`) :
 *    - autorise `mestre`, badge personnalisé (direct ou hérité `inheritsFrom`) dans `permissionsMatrice['mestre-stage-layout']`,
 *      et `prof-danse` hors matrice restreinte ;
 *    - rejette (`permission-denied` / `false`) membre standard, `isNew: true`, profil CA pur,
 *      profil Secrétariat / `studio-events` pur sans droit Mestria, et appelant d'un autre `groupId` ;
 *    - validation stricte du payload et exécution sans réseau via `functionsDemoAdapter` en Mode Démo.
 * 2. Verrouillage des sous-rôles & Invités (`resolveStageVoicePolicy`, `resolveStageTileRoleLabel`, `resolveExactRole`) :
 *    - adhérent Alfaia validé `['marcante']` : seul `'marcante'` actif (`'meião'` et `'repique'` verrouillés) ;
 *    - adhérent Caixas neutre `[]` : état neutre `Caixas` (`voice: null`) conservé sans jamais forcer `'Caixa'`,
 *      `'caixa'` et `'tarol'` verrouillés ; avec `['tarol']` : neutre + `'tarol'` actifs, `'caixa'` verrouillé ;
 *    - invité `[Invité]` sur Alfaia ou Caixas : 100 % des sous-rôles déverrouillés.
 * 3. Compteurs dynamiques Multi-Univers (`computeDynamicStagePupitreStats`) :
 *    - Maracatu (`Alfaias`, `Caixas` neutres + Tarol, `Gonguê`, `Sementes`, `Danse`) ;
 *    - Batucada (`Surdos` 1ª / 2ª / 3ª, `Tamborins`).
 * 4. Hygiène : 0 `alert(` dans `EventStageLayoutSection.jsx` et ses sous-composants,
 *    absence de `DEFAULT_PUPITRES` Maracatu en dur dans `EventRoadbookContactsFields.jsx`,
 *    et parité stricte 1:1 `fr.js` <-> `pt.js`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const {
  canCallerManageStageLayout,
  validateStageLayoutPayload,
  handleSaveEventStageLayout
} = require(path.join(ROOT, 'functions/helpers/eventStageLayoutActionHelper.js'));

const { evaluateCanManageStageLayout } = await import('../src/hooks/useEventAccessFlags.js');
const { resolvePupitreSpecialtiesMap } = await import('../src/utils/pupitreSpecialtiesUtils.js');
const {
  resolveStageVoicePolicy,
  resolveStageTileRoleLabel,
  computeDynamicStagePupitreStats
} = await import('../src/components/event-details/stage-layout/stageSpecialtyStatsUtils.js');
const { resolveExactRole } = await import('../src/components/event-details/stage-layout/stageLayoutUtils.js');
const { simulateDemoCallable } = await import('../src/demo/functionsDemoAdapter.js');
const { INITIAL_DEMO_DATA } = await import('../src/data/demoData.js');
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');

let passed = 0;
async function check(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log('🧪 Lot 5.3-C — Plan de scène dynamique, RBAC Piste A, Compteurs Multi-Univers & i18n\n');

// ---------------------------------------------------------------------------
// 1. RBAC Piste A (Serveur & Client + Mode Démo)
// ---------------------------------------------------------------------------
const tagsDisponibles = [
  { id: 'regie-scene', nomM: 'Régie Scène', nomF: 'Régie Scène' },
  { id: 'adjoint-plateau', nomM: 'Adjoint Plateau', nomF: 'Adjointe Plateau', inheritsFrom: ['regie-scene'] },
  { id: 'agenda-manager', nomM: 'Agenda', nomF: 'Agenda' },
  { id: 'secretariat', nomM: 'Secrétariat', nomF: 'Secrétariat' },
  { id: 'ca', nomM: 'CA', nomF: 'CA' }
];

const assocWithStageDelegate = {
  tagsDisponibles,
  permissionsMatrice: {
    'mestre-stage-layout': ['regie-scene'],
    'studio-events': ['agenda-manager'],
    secretariat: ['secretariat']
  }
};

const assocOpenMatrix = {
  tagsDisponibles,
  permissionsMatrice: {
    'studio-events': ['agenda-manager'],
    secretariat: ['secretariat']
  }
};

const validStageLayoutPayload = {
  rows: 5,
  cols: 5,
  danceRows: 1,
  danceCols: 5,
  staggeredRows: [2],
  placements: {
    u1: { row: 1, col: 2, voice: 'marcante' },
    u2: { row: 2, col: 3, voice: null },
    u3: { row: 0, col: 0 }
  }
};

function createMockDb({ users = {}, events = {}, associations = {} }) {
  const updates = [];
  const db = {
    collection: (col) => ({
      doc: (id) => ({
        id,
        get: async () => {
          const map = col === 'users' ? users : col === 'events' ? events : associations;
          const data = map[id];
          return data ? { exists: true, data: () => data } : { exists: false };
        },
        update: async (patch) => {
          updates.push({ col, id, patch });
        }
      })
    })
  };
  return { db, updates };
}

await check('1.1 RBAC Piste A autorise mestre, badge direct/hérité mestre-stage-layout et prof-danse hors matrice restreinte', async () => {
  const mestreUser = { groupId: 'grp_a', role: 'mestre', tags: [] };
  const directBadgeUser = { groupId: 'grp_a', role: 'membre', tags: ['regie-scene'] };
  const inheritedBadgeUser = { groupId: 'grp_a', role: 'membre', tags: ['adjoint-plateau'] };
  const profDanseUser = { groupId: 'grp_a', role: 'prof-danse', tags: [] };

  // Serveur
  assert.equal(canCallerManageStageLayout({ callerData: mestreUser, assocData: assocWithStageDelegate }), true);
  assert.equal(canCallerManageStageLayout({ callerData: directBadgeUser, assocData: assocWithStageDelegate }), true);
  assert.equal(canCallerManageStageLayout({ callerData: inheritedBadgeUser, assocData: assocWithStageDelegate }), true);
  assert.equal(canCallerManageStageLayout({ callerData: profDanseUser, assocData: assocOpenMatrix }), true);
  // Matrice restreinte : prof-danse sans le badge délégué est refusé
  assert.equal(canCallerManageStageLayout({ callerData: profDanseUser, assocData: assocWithStageDelegate }), false);

  // Client (parité exacte)
  assert.equal(evaluateCanManageStageLayout({ profileData: mestreUser, permissionsMatrice: assocWithStageDelegate.permissionsMatrice, tagsDisponibles, eventGroupId: 'grp_a' }), true);
  assert.equal(evaluateCanManageStageLayout({ profileData: directBadgeUser, permissionsMatrice: assocWithStageDelegate.permissionsMatrice, tagsDisponibles, eventGroupId: 'grp_a' }), true);
  assert.equal(evaluateCanManageStageLayout({ profileData: inheritedBadgeUser, permissionsMatrice: assocWithStageDelegate.permissionsMatrice, tagsDisponibles, eventGroupId: 'grp_a' }), true);
  assert.equal(evaluateCanManageStageLayout({ profileData: profDanseUser, permissionsMatrice: assocOpenMatrix.permissionsMatrice, tagsDisponibles, eventGroupId: 'grp_a' }), true);
  assert.equal(evaluateCanManageStageLayout({ profileData: profDanseUser, permissionsMatrice: assocWithStageDelegate.permissionsMatrice, tagsDisponibles, eventGroupId: 'grp_a' }), false);

  // Appel complet handleSaveEventStageLayout avec badge hérité
  const { db, updates } = createMockDb({
    users: { u_adj: inheritedBadgeUser },
    events: { evt_1: { groupId: 'grp_a', isStageLayoutPublished: false } },
    associations: { grp_a: assocWithStageDelegate }
  });
  const res = await handleSaveEventStageLayout({
    db,
    request: {
      auth: { uid: 'u_adj' },
      data: {
        eventId: 'evt_1',
        groupId: 'GRP_A',
        stageLayout: validStageLayoutPayload,
        isStageLayoutPublished: true
      }
    }
  });
  assert.equal(res.ok, true);
  assert.equal(res.isStageLayoutPublished, true);
  assert.equal(updates.length, 1);
  assert.deepEqual(Object.keys(updates[0].patch).sort(), ['isStageLayoutPublished', 'stageLayout', 'updatedAt']);
});

await check('1.2 RBAC Piste A rejette membre standard, isNew, CA pur, Secrétariat/studio-events pur et autre groupId', async () => {
  const deniedProfiles = [
    ['u_member', { groupId: 'grp_a', role: 'membre', tags: ['alfaias'] }],
    ['u_new_mestre', { groupId: 'grp_a', role: 'mestre', isNew: true, tags: [] }],
    ['u_ca', { groupId: 'grp_a', role: 'ca', tags: ['ca'] }],
    ['u_secretariat', { groupId: 'grp_a', role: 'membre', tags: ['secretariat', 'agenda-manager'] }],
    ['u_other_group', { groupId: 'grp_b', role: 'mestre', tags: [] }]
  ];

  const usersMap = Object.fromEntries(deniedProfiles);
  const { db, updates } = createMockDb({
    users: usersMap,
    events: { evt_1: { groupId: 'grp_a', isStageLayoutPublished: false } },
    associations: { grp_a: assocOpenMatrix }
  });

  for (const [uid, profile] of deniedProfiles) {
    assert.equal(
      evaluateCanManageStageLayout({
        profileData: profile,
        permissionsMatrice: assocOpenMatrix.permissionsMatrice,
        tagsDisponibles,
        eventGroupId: 'grp_a'
      }),
      false,
      `Client devrait refuser ${uid}`
    );

    await assert.rejects(
      handleSaveEventStageLayout({
        db,
        request: {
          auth: { uid },
          data: {
            eventId: 'evt_1',
            stageLayout: validStageLayoutPayload,
            isStageLayoutPublished: true
          }
        }
      }),
      (err) => err?.code === 'permission-denied',
      `Serveur devrait rejeter ${uid} avec permission-denied`
    );
  }
  assert.equal(updates.length, 0);

  // Payload invalide rejeté avec invalid-argument
  assert.throws(
    () => validateStageLayoutPayload({ eventId: 'evt_1', stageLayout: { rows: 99, cols: 5, placements: {} } }),
    (err) => err?.code === 'invalid-argument'
  );
  assert.throws(
    () => validateStageLayoutPayload({ eventId: 'evt_1', stageLayout: { rows: 5, cols: 5, staggeredRows: true, placements: { u1: { row: 1, col: 1, voice: 42 } } } }),
    (err) => err?.code === 'invalid-argument'
  );
  // staggeredRows booléen accepté
  const boolStagger = validateStageLayoutPayload({
    eventId: 'evt_1',
    stageLayout: { rows: 5, cols: 5, danceRows: 1, danceCols: 5, staggeredRows: true, placements: { u1: { row: 1, col: 1 } } }
  });
  assert.equal(boolStagger.stageLayout.staggeredRows, true);
});

await check('1.3 Mode Démo : saveEventStageLayout simulé localement sans appel réseau', () => {
  const firstDemoEvent = INITIAL_DEMO_DATA.events[0];
  assert.ok(firstDemoEvent?.id, 'Un événement démo doit exister');
  const demoResult = simulateDemoCallable('saveEventStageLayout', {
    eventId: firstDemoEvent.id,
    stageLayout: validStageLayoutPayload,
    isStageLayoutPublished: true
  });
  assert.equal(demoResult.ok, true);
  assert.equal(demoResult.demo, true);
  assert.equal(demoResult.eventId, firstDemoEvent.id);
  assert.equal(demoResult.isStageLayoutPublished, true);
});

// ---------------------------------------------------------------------------
// 2. Verrouillage des sous-rôles & Invités
// ---------------------------------------------------------------------------
const maracatuAssoc = {
  universeId: 'maracatu',
  instrumentsDisponibles: ['Alfaia', 'Caixa', 'Tarol', 'Gonguê', 'Agbê', 'Mineiro', 'Timbal', 'Danse'],
  linkedInstruments: [{ name: 'Sementes', instruments: ['Agbê', 'Mineiro'] }]
};
const maracatuSpecialties = resolvePupitreSpecialtiesMap(maracatuAssoc);

await check('2.1 Adhérent Alfaia validé uniquement marcante : meião et repique verrouillés', () => {
  const participant = { id: 'u-alf', name: 'Lucas', instrument: 'Alfaias', isGuest: false };
  const memberDoc = { id: 'u-alf', specialitesPupitres: { alfaias: ['marcante'] } };
  const policy = resolveStageVoicePolicy({ participant, memberDoc, specialtiesMap: maracatuSpecialties });

  assert.equal(policy.enabled, true);
  assert.equal(policy.allowNeutral, false);
  assert.equal(policy.defaultVoice, 'marcante');
  const byId = Object.fromEntries(policy.options.map((o) => [o.id, o]));
  assert.equal(byId.marcante.disabled, false);
  assert.equal(byId['meião'].disabled, true);
  assert.equal(byId.repique.disabled, true);
});

await check('2.2 Adhérent Caixas neutre [] et adhérent Caixas [tarol] : état neutre respecté sans forcer Caixa', () => {
  const neutralParticipant = { id: 'u-cx-neutral', name: 'Clara', instrument: 'Caixas', isGuest: false };
  const neutralDoc = { id: 'u-cx-neutral', specialitesPupitres: { caixas: [] } };
  const neutralPolicy = resolveStageVoicePolicy({ participant: neutralParticipant, memberDoc: neutralDoc, specialtiesMap: maracatuSpecialties });

  assert.equal(neutralPolicy.enabled, true);
  assert.equal(neutralPolicy.allowNeutral, true);
  assert.equal(neutralPolicy.defaultVoice, null);
  assert.equal(neutralPolicy.options[0].isNeutral, true);
  assert.equal(neutralPolicy.options[0].disabled, false);
  assert.equal(neutralPolicy.options.find((o) => o.id === 'caixa').disabled, true);
  assert.equal(neutralPolicy.options.find((o) => o.id === 'tarol').disabled, true);

  // Rendu grille et bannière sur placement neutre (voice: null ou omis) : jamais 'Caixa'
  assert.equal(resolveStageTileRoleLabel({ member: neutralParticipant, placement: { row: 1, col: 1, voice: null }, specialtiesMap: maracatuSpecialties }), 'Caixas');
  assert.equal(resolveStageTileRoleLabel({ member: neutralParticipant, placement: { row: 1, col: 1 }, specialtiesMap: maracatuSpecialties }), 'Caixas');
  assert.equal(resolveExactRole({ member: neutralParticipant, placement: { row: 1, col: 1, voice: null }, specialtiesMap: maracatuSpecialties }), 'Caixas');

  // Adhérent Caixas avec ['tarol'] validé : neutre + tarol actifs, caixa verrouillé
  const tarolDoc = { id: 'u-cx-tarol', specialitesPupitres: { caixas: ['tarol'] } };
  const tarolPolicy = resolveStageVoicePolicy({ participant: neutralParticipant, memberDoc: tarolDoc, specialtiesMap: maracatuSpecialties });
  assert.equal(tarolPolicy.options[0].disabled, false);
  assert.equal(tarolPolicy.options.find((o) => o.id === 'tarol').disabled, false);
  assert.equal(tarolPolicy.options.find((o) => o.id === 'caixa').disabled, true);

  // Rendu tuile (abréviation Tar.) et bannière (libellé complet Caixas — Tarol)
  assert.equal(resolveStageTileRoleLabel({ member: neutralParticipant, placement: { row: 1, col: 2, voice: 'tarol' }, specialtiesMap: maracatuSpecialties }), 'Caixas (Tar.)');
  assert.equal(resolveExactRole({ member: neutralParticipant, placement: { row: 1, col: 2, voice: 'tarol' }, specialtiesMap: maracatuSpecialties }), 'Caixas — Tarol');
});

await check('2.3 Invité [Invité] sur Alfaia ou Caixas : 100 % des sous-rôles déverrouillés', () => {
  const guestAlfaia = { id: 'g-1', name: 'João [Invité]', instrument: 'Alfaias', isGuest: true };
  const guestCaixas = { id: 'g-2', name: 'Ana [Invité]', instrument: 'Caixas', isGuest: true };

  const policyAlf = resolveStageVoicePolicy({ participant: guestAlfaia, memberDoc: null, specialtiesMap: maracatuSpecialties });
  assert.equal(policyAlf.enabled, true);
  assert.equal(policyAlf.options.every((o) => o.disabled === false), true);
  assert.equal(policyAlf.defaultVoice, 'marcante');

  const policyCx = resolveStageVoicePolicy({ participant: guestCaixas, memberDoc: null, specialtiesMap: maracatuSpecialties });
  assert.equal(policyCx.enabled, true);
  assert.equal(policyCx.options.every((o) => o.disabled === false), true);
  assert.equal(policyCx.options[0].isNeutral, true);
  assert.equal(policyCx.defaultVoice, null);

  // Pupitre sans spécialités (Gonguê) : sélecteur désactivé
  const gonguePolicy = resolveStageVoicePolicy({
    participant: { id: 'u-gon', name: 'Marc', instrument: 'Gonguê', isGuest: false },
    memberDoc: null,
    specialtiesMap: maracatuSpecialties
  });
  assert.equal(gonguePolicy.enabled, false);
});

// ---------------------------------------------------------------------------
// 3. Compteurs dynamiques Multi-Univers
// ---------------------------------------------------------------------------
await check('3.1 Compteurs Maracatu : Alfaias, Caixas (neutres + Tarol), Gonguê, Sementes et Danse', () => {
  const members = [
    { id: 'a1', instrument: 'Alfaias' },
    { id: 'a2', instrument: 'Alfaias' },
    { id: 'a3', instrument: 'Alfaias' },
    { id: 'c1', instrument: 'Caixas' },
    { id: 'c2', instrument: 'Caixas' },
    { id: 'c3', instrument: 'Caixas' },
    { id: 'c4', instrument: 'Caixas' },
    { id: 'g1', instrument: 'Gonguê' },
    { id: 's1', instrument: 'Sementes' },
    { id: 's2', instrument: 'Sementes' },
    { id: 'd1', instrument: 'Danse' }
  ];
  const placements = {
    a1: { row: 1, col: 1, voice: 'marcante' },
    a2: { row: 1, col: 2, voice: 'meião' },
    a3: { row: 1, col: 3, voice: 'repique' },
    c1: { row: 2, col: 1, voice: 'tarol' },
    c2: { row: 2, col: 2, voice: null },
    c3: { row: 2, col: 3 },
    c4: { row: 2, col: 4, voice: null },
    g1: { row: 3, col: 1 },
    s1: { row: 3, col: 2 },
    s2: { row: 3, col: 3 },
    d1: { row: -1, col: 1 }
  };

  const stats = computeDynamicStagePupitreStats({
    activePlacements: placements,
    presentMembers: members,
    specialtiesMap: maracatuSpecialties,
    associationPupitres: ['Alfaias', 'Caixas', 'Gonguê', 'Sementes']
  });

  assert.deepEqual(stats.pupitres.map((p) => p.pupitreName), ['Alfaias', 'Caixas', 'Gonguê', 'Sementes']);
  assert.equal(stats.pupitres[0].compactLabel, 'Alfaias : 3 (1 Marc. · 1 Meio. · 1 Rep.)');
  assert.equal(stats.pupitres[1].compactLabel, 'Caixas : 4 (1 Tar. · 3 Caixas)');
  assert.equal(stats.pupitres[2].compactLabel, 'Gonguê : 1');
  assert.equal(stats.pupitres[3].compactLabel, 'Sementes : 2');
  assert.equal(stats.danceCount, 1);

  // Cas 4 Caixas 100 % neutres -> "Caixas : 4"
  const neutralOnlyStats = computeDynamicStagePupitreStats({
    activePlacements: { c1: { row: 2, col: 1, voice: null }, c2: { row: 2, col: 2 } },
    presentMembers: members,
    specialtiesMap: maracatuSpecialties,
    associationPupitres: ['Caixas']
  });
  assert.equal(neutralOnlyStats.pupitres[0].compactLabel, 'Caixas : 2');
});

await check('3.2 Compteurs Batucada : Surdos (S1 / S2 / S3) et Tamborins sans ignorer aucun pupitre', () => {
  const batucadaSpecialties = resolvePupitreSpecialtiesMap({
    universeId: 'batucada',
    instrumentsDisponibles: ['Surdos', 'Tamborins', 'Repiniques']
  });
  const members = [
    { id: 's1', instrument: 'Surdos' },
    { id: 's2', instrument: 'Surdos' },
    { id: 's3', instrument: 'Surdos' },
    { id: 's4', instrument: 'Surdos' },
    { id: 't1', instrument: 'Tamborins' },
    { id: 't2', instrument: 'Tamborins' }
  ];
  const placements = {
    s1: { row: 1, col: 1, voice: 'surdo_1' },
    s2: { row: 1, col: 2, voice: 'surdo_1' },
    s3: { row: 1, col: 3, voice: 'surdo_2' },
    s4: { row: 1, col: 4, voice: 'surdo_3' },
    t1: { row: 2, col: 1 },
    t2: { row: 2, col: 2 }
  };

  const stats = computeDynamicStagePupitreStats({
    activePlacements: placements,
    presentMembers: members,
    specialtiesMap: batucadaSpecialties,
    associationPupitres: ['Surdos', 'Tamborins']
  });

  assert.deepEqual(stats.pupitres.map((p) => p.pupitreName), ['Surdos', 'Tamborins']);
  assert.equal(stats.pupitres[0].compactLabel, 'Surdos : 4 (2 S1 · 1 S2 · 1 S3)');
  assert.equal(stats.pupitres[1].compactLabel, 'Tamborins : 2');
});

// ---------------------------------------------------------------------------
// 4. Hygiène, zéro alert(), zéro DEFAULT_PUPITRES & parité 1:1 FR <-> PT-BR
// ---------------------------------------------------------------------------
await check('4.1 Hygiène : 0 alert() dans EventStageLayoutSection et sous-composants, 0 DEFAULT_PUPITRES Maracatu', () => {
  const stageFiles = [
    'src/components/event-details/EventStageLayoutSection.jsx',
    'src/components/event-details/stage-layout/StageVisualGrid.jsx',
    'src/components/event-details/stage-layout/StageVoiceSelectorPanel.jsx',
    'src/components/event-details/stage-layout/StageInstrumentBadges.jsx',
    'src/components/event-details/stage-layout/UserStagePositionBanner.jsx',
    'src/components/event-details/stage-layout/StageLayoutFullscreenModal.jsx'
  ];
  for (const rel of stageFiles) {
    const src = readSrc(rel);
    assert.equal(/\balert\s*\(/.test(src), false, `Appel alert() interdit détecté dans ${rel}`);
  }

  const roadbookSrc = readSrc('src/components/event-details/EventRoadbookContactsFields.jsx');
  assert.equal(roadbookSrc.includes('DEFAULT_PUPITRES'), false, 'DEFAULT_PUPITRES doit être supprimé');
  assert.equal(/'Alfaias'|'Sementes'|'Gonguê'/.test(roadbookSrc), false, 'Pupitres Maracatu en dur détectés dans EventRoadbookContactsFields.jsx');
});

await check('4.2 Parité stricte 1:1 entre src/locales/fr.js et src/locales/pt.js', () => {
  const collectLeafKeys = (obj, prefix = '') => {
    const out = [];
    for (const [k, v] of Object.entries(obj || {})) {
      const fullKey = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...collectLeafKeys(v, fullKey));
      else out.push(fullKey);
    }
    return out;
  };
  const frSet = new Set(collectLeafKeys(fr));
  const ptSet = new Set(collectLeafKeys(pt));
  assert.deepEqual([...frSet].filter((k) => !ptSet.has(k)), []);
  assert.deepEqual([...ptSet].filter((k) => !frSet.has(k)), []);
  assert.ok(fr.mestre?.stageLayout?.roleLockedHint && pt.mestre?.stageLayout?.roleLockedHint);
  assert.ok(fr.agenda?.roadbookContacts?.sectionLeadersLabel && pt.agenda?.roadbookContacts?.sectionLeadersLabel);
});

console.log(`\n🎉 Lot 5.3-C — ${passed}/${passed} vérifications réussies.`);
