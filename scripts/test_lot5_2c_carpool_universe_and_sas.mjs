/**
 * Suite de tests de validation — Lot 5.2c :
 * 1. Verrouillage strict du sas `isNew` / `pending` côté serveur (`isActiveMemberRecord`, `authorizeEventLogistics`).
 * 2. Alignement UI / Serveur de `canManageEventCarpool` pour `'Covoiturage'` / `'Convoi'` sous moindre privilège
 *    (sans ouvrir `canAccessPole('logistique', ...)` et en respectant les restrictions `permissionsMatrice`).
 * 3. Terminologie multi-univers bilingue `getCarpoolBulkyTerminology` (FR | PT-BR).
 * 4. Rétrocompatibilité des champs coffre/fûts (`trunkBulkyCapacity ?? trunkAlfayaCapacity`, `bulkyCount ?? alfayasCount`)
 *    et absence de chaîne `"Alfaia"` codée en dur dans les 6 écrans ciblés.
 * 5. Parité stricte 1:1 entre `src/locales/fr.js` et `src/locales/pt.js`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const { isActiveMemberRecord, authorizeGroupEmailSender } = require(
  path.join(ROOT, 'functions/helpers/associationEmailGuardHelper.js')
);
const { canCallerManageEventLogistics, authorizeEventLogistics } = require(
  path.join(ROOT, 'functions/helpers/eventLogisticsAccessHelper.js')
);

const { evaluateCanManageEventCarpool } = await import('../src/hooks/useEventAccessFlags.js');
const { canAccessPole, POLE_ALLOWED_KEYWORDS } = await import('../src/utils/permissionUtils.js');
const { getCarpoolBulkyTerminology } = await import('../src/utils/carpoolCascadeUtils.js');
const {
  getCarpoolBulkyTerminology: getCarpoolBulkyTerminologyDirect,
  readCarTrunkBulkyCapacity,
  readPassengerBulkyCount,
  readProfileTrunkBulkyCapacity,
  buildCarTrunkCapacityFields,
  buildPassengerBulkyCountFields,
  buildProfileTrunkCapacityFields
} = await import('../src/utils/carpoolBulkyUtils.js');
const { calculateCarStatusUnified } = await import('../src/utils/treasuryCarpoolUtils.js');
const { computeEventArchiveCleanupPayload } = await import('../src/services/memberArchiveCascadeHelper.js');
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');

let passed = 0;
async function check(label, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${label}`);
}

console.log('Lot 5.2c — Sas isNew, Covoiturage moindre privilège & Terminologie Multi-Univers');

// ---------------------------------------------------------------------------
// 1. Verrouillage strict du sas isNew / pending côté serveur
// ---------------------------------------------------------------------------
await check('1.1 isActiveMemberRecord rejette { isNew: true, onboardingCompleted: true } et { pending: true }', async () => {
  assert.equal(isActiveMemberRecord({ isNew: true, onboardingCompleted: true }), false);
  assert.equal(isActiveMemberRecord({ isNew: true, onboardingCompleted: false }), false);
  assert.equal(isActiveMemberRecord({ pending: true, onboardingCompleted: true }), false);
  assert.equal(isActiveMemberRecord({ isNew: false, pending: false, statutActuel: 'active' }), true);

  const mockDb = {
    collection: (col) => ({
      doc: (id) => ({
        get: async () => {
          if (col === 'users' && id === 'u_sas') {
            return {
              exists: true,
              data: () => ({
                groupId: 'samba_a',
                role: 'mestre',
                isNew: true,
                onboardingCompleted: true
              })
            };
          }
          if (col === 'events' && id === 'evt1') {
            return { exists: true, data: () => ({ groupId: 'samba_a' }) };
          }
          if (col === 'associations' && id === 'samba_a') {
            return { exists: true, data: () => ({}) };
          }
          return { exists: false };
        }
      })
    })
  };

  const emailRes = await authorizeGroupEmailSender({ db: mockDb, uid: 'u_sas', groupId: 'samba_a' });
  assert.equal(emailRes.ok, false);
  assert.equal(emailRes.status, 403);

  await assert.rejects(
    authorizeEventLogistics({
      db: mockDb,
      request: { auth: { uid: 'u_sas' }, data: { eventId: 'evt1', groupId: 'samba_a' } },
      eventId: 'evt1',
      kind: 'carpool'
    }),
    (err) => err?.code === 'permission-denied'
  );
});

// ---------------------------------------------------------------------------
// 2. Alignement UI / Serveur de canManageEventCarpool (moindre privilège)
// ---------------------------------------------------------------------------
await check('2.1 Badge Covoiturage / Convoi (direct & inheritsFrom) active canManageEventCarpool sans ouvrir Logistique', () => {
  assert.equal(POLE_ALLOWED_KEYWORDS.logistique.includes('covoiturage'), false);
  assert.equal(POLE_ALLOWED_KEYWORDS.logistique.includes('convoi'), false);

  const tagsDisponibles = [
    { id: 'covoiturage', nomM: 'Covoiturage', nomF: 'Covoiturage' },
    { id: 'referent-convoi', nomM: 'Référent Convoi', nomF: 'Référente Convoi', inheritsFrom: ['covoiturage'] },
    { id: 'regie-logistique', nomM: 'Régie Logistique', nomF: 'Régie Logistique' }
  ];

  const carpoolMember = { role: 'membre', tags: ['covoiturage'] };
  const inheritedConvoiMember = { role: 'membre', tags: ['referent-convoi'] };
  const plainMember = { role: 'membre', tags: ['alfaia'] };

  // Hors matrice restreinte : autorisé pour covoiturage/convoi, mais canAccessPole('logistique') reste false
  assert.equal(canAccessPole('logistique', carpoolMember, null, ['covoiturage'], false, tagsDisponibles), false);
  assert.equal(canAccessPole('logistique', inheritedConvoiMember, null, ['referent-convoi', 'covoiturage'], false, tagsDisponibles), false);
  assert.equal(
    evaluateCanManageEventCarpool({
      isAuthorized: false,
      profileData: carpoolMember,
      permissionsMatrice: null,
      effectiveUserTags: ['covoiturage'],
      tagsDisponibles
    }),
    true
  );
  assert.equal(
    evaluateCanManageEventCarpool({
      isAuthorized: false,
      profileData: inheritedConvoiMember,
      permissionsMatrice: {},
      effectiveUserTags: ['referent-convoi'],
      tagsDisponibles
    }),
    true
  );
  assert.equal(
    evaluateCanManageEventCarpool({
      isAuthorized: false,
      profileData: plainMember,
      permissionsMatrice: null,
      effectiveUserTags: ['alfaia'],
      tagsDisponibles
    }),
    false
  );

  // Parité stricte avec le serveur (sans ouvrir wardrobe à 'Convoi')
  const assocOpen = { tagsDisponibles, permissionsMatrice: {} };
  assert.equal(
    canCallerManageEventLogistics({ callerData: carpoolMember, assocData: assocOpen, kind: 'carpool' }),
    true
  );
  assert.equal(
    canCallerManageEventLogistics({ callerData: inheritedConvoiMember, assocData: assocOpen, kind: 'carpool' }),
    true
  );
  assert.equal(
    canCallerManageEventLogistics({ callerData: { role: 'membre', tags: ['convoi'] }, assocData: assocOpen, kind: 'wardrobe' }),
    false
  );

  // Matrice restreinte sur logistique ou logistics-carpool : seule la matrice fait foi
  const restrictedMatrice = { logistique: ['regie-logistique'] };
  assert.equal(
    evaluateCanManageEventCarpool({
      isAuthorized: false,
      profileData: carpoolMember,
      permissionsMatrice: restrictedMatrice,
      effectiveUserTags: ['covoiturage'],
      tagsDisponibles
    }),
    false
  );
  assert.equal(
    canCallerManageEventLogistics({
      callerData: carpoolMember,
      assocData: { tagsDisponibles, permissionsMatrice: restrictedMatrice },
      kind: 'carpool'
    }),
    false
  );
});

// ---------------------------------------------------------------------------
// 3. Terminologie Multi-Univers bilingue FR / PT-BR
// ---------------------------------------------------------------------------
await check('3.1 getCarpoolBulkyTerminology unifié (FR & PT-BR) pour tous les univers', () => {
  assert.equal(getCarpoolBulkyTerminology, getCarpoolBulkyTerminologyDirect);

  assert.equal(getCarpoolBulkyTerminology('maracatu', 'fr').instrumentSingular, 'Alfaia');
  assert.equal(getCarpoolBulkyTerminology('maracatu', 'pt').instrumentName, 'Alfaias');

  for (const univ of ['batucada', 'samba', 'sambareggae', 'samba-reggae']) {
    assert.equal(getCarpoolBulkyTerminology(univ, 'fr').instrumentSingular, 'Surdo');
    assert.equal(getCarpoolBulkyTerminology(univ, 'pt').instrumentName, 'Surdos');
  }

  assert.equal(getCarpoolBulkyTerminology('capoeira', 'fr').instrumentSingular, 'Atabaque');
  assert.equal(getCarpoolBulkyTerminology('capoeira', 'pt').instrumentName, 'Atabaques');

  const genFr = getCarpoolBulkyTerminology('generic', 'fr');
  const genPt = getCarpoolBulkyTerminology('autre', 'pt');
  assert.equal(genFr.instrumentSingular, 'Gros fût');
  assert.equal(genFr.instrumentName, 'Gros fûts');
  assert.equal(genPt.instrumentSingular, 'Tambor grande');
  assert.equal(genPt.instrumentName, 'Tambores grandes');
  assert.ok(genPt.trunkLabel.includes('Porta-malas (Tambores grandes)'));
});

// ---------------------------------------------------------------------------
// 4. Rétrocompatibilité Firestore & Zéro "Alfaia" figée sur les 6 écrans
// ---------------------------------------------------------------------------
await check('4.1 Rétrocompatibilité trunkBulkyCapacity ?? trunkAlfayaCapacity et bulkyCount ?? alfayasCount', () => {
  assert.equal(readCarTrunkBulkyCapacity({ trunkAlfayaCapacity: 3 }), 3);
  assert.equal(readCarTrunkBulkyCapacity({ trunkBulkyCapacity: 4, trunkAlfayaCapacity: 2 }), 4);
  assert.equal(readPassengerBulkyCount({ alfayasCount: 2 }), 2);
  assert.equal(readPassengerBulkyCount({ bulkyCount: 3, alfayasCount: 1 }), 3);
  assert.equal(readProfileTrunkBulkyCapacity({ defaultTrunkCapacity: 2 }), 2);
  assert.equal(readProfileTrunkBulkyCapacity({ defaultTrunkBulkyCapacity: 5, defaultTrunkCapacity: 2 }), 5);

  assert.deepEqual(buildCarTrunkCapacityFields(3), { trunkBulkyCapacity: 3, trunkAlfayaCapacity: 3 });
  assert.deepEqual(buildPassengerBulkyCountFields(2), { bulkyCount: 2, alfayasCount: 2 });
  assert.deepEqual(buildProfileTrunkCapacityFields(4), { defaultTrunkBulkyCapacity: 4, defaultTrunkCapacity: 4 });

  // Calculs trésorerie & cascade archivage sur legacy + nouveau format
  const statusLegacy = calculateCarStatusUnified({
    passengerSeats: 3,
    trunkAlfayaCapacity: 1,
    passengers: [
      { uid: 'u1', isPassenger: true, alfayasCount: 2 },
      { uid: 'u2', isPassenger: true, alfayasCount: 0 }
    ]
  });
  assert.equal(statusLegacy.isFull, true);

  const archivePatch = computeEventArchiveCleanupPayload(
    {
      inscriptions: [{ userId: 'u2', status: 'present', transport: 'covoit' }],
      covoiturage: {
        voitures: [{ chauffeurId: 'u1', passengers: [{ uid: 'u2', isPassenger: false, alfayasCount: 1 }] }],
        recherchePlace: []
      }
    },
    ['u1']
  );
  assert.equal(archivePatch.covoiturage.recherchePlace[0].chercheInstrument, true);
});

await check('4.2 Absence de chaîne "Alfaia" figée dans les 6 écrans covoiturage / véhicules / modale', () => {
  const strictNoAlfaiaFiles = [
    'src/components/event-details/EventRSVPSection.jsx',
    'src/components/event-details/EventRsvpTransportBlock.jsx',
    'src/components/profile/ProfileVehicleSection.jsx',
    'src/components/profile/ProfileDietAndVehicleAccordions.jsx',
    'src/components/association-settings/blocks/VehicleFleetSection.jsx',
    'src/components/association-settings/blocks/CarpoolBlock.jsx'
  ];
  for (const rel of strictNoAlfaiaFiles) {
    const content = readSrc(rel);
    assert.equal(/alfaia/i.test(content), false, `Mention "Alfaia" figée détectée dans ${rel}`);
  }

  // Sur la modale profil admin, seule la clé Firestore historique `competencesAlfaia` est conservée
  for (const rel of [
    'src/components/admin/MemberProfileEditModal.jsx',
    'src/components/admin/MemberInstrumentSpecialtiesBlock.jsx'
  ]) {
    const stripped = readSrc(rel).replace(/competencesAlfaia/g, '');
    assert.equal(/alfaia/i.test(stripped), false, `Libellé ou défaut "Alfaia" figé détecté dans ${rel}`);
  }
});

// ---------------------------------------------------------------------------
// 5. Parité stricte 1:1 entre fr.js et pt.js
// ---------------------------------------------------------------------------
await check('5.1 Parité stricte 1:1 entre src/locales/fr.js et src/locales/pt.js', () => {
  const flatten = (obj, prefix = '') => {
    const out = {};
    for (const [k, v] of Object.entries(obj || {})) {
      const fullKey = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flatten(v, fullKey));
      else out[fullKey] = v;
    }
    return out;
  };
  const frFlat = flatten(fr);
  const ptFlat = flatten(pt);
  const frKeys = Object.keys(frFlat);
  const ptKeys = Object.keys(ptFlat);
  assert.deepEqual(frKeys.filter((k) => !(k in ptFlat)), []);
  assert.deepEqual(ptKeys.filter((k) => !(k in frFlat)), []);
  assert.equal(frKeys.length, ptKeys.length);
  assert.ok(fr.userProfile.drumVoicesLabel && pt.userProfile.drumVoicesLabel);
  assert.ok(!String(pt.userProfile.barrelsCount).toLowerCase().includes('alfaia'));
  assert.ok(!String(pt.agenda.bulkyInstrumentNotice).toLowerCase().includes('alfaia'));
});

console.log(`\n🎉 Lot 5.2c — ${passed}/${passed} vérifications réussies.`);
