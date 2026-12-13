/**
 * Suite de validation complète :
 * 1. Complétude & cohérence référentielle du Seed Démo 12 Pôles (`v8_complete_showcase`)
 * 2. Étanchéité, mutations sentinelles, sous-collections sans collision, `orderBy`/`limit`,
 *    Storage `listAll`, Pédagogie `member_save_aisance`/`member_save_parcours` et `switchDemoPersona`
 * 3. Rattrapages UX Varal Culture (« Nations et Mestres ») & Logistique (`Musicien(s) attitré(s)` / `Prêt à domicile`)
 *    + parité stricte 1:1 `FR === PT-BR`.
 */

import assert from 'assert';
import fs from 'fs';
import {
  arrayUnion,
  arrayRemove,
  increment,
  serverTimestamp,
  deleteField
} from '@firebase/firestore';
import {
  DEMO_CURRENT_VERSION,
  DEMO_PERSONAS,
  initDemoSession,
  resetDemoData,
  getDemoState,
  getDemoDoc,
  getDemoCollection,
  setDemoDoc,
  updateDemoDoc,
  switchDemoPersona,
  getDemoAuthUser,
  getDemoProfileData
} from '../src/demo/demoManager.js';
import { applyDemoQueryConstraints } from '../src/demo/demoQueryFilterHelper.js';
import { simulateDemoMestriaPedagogy } from '../src/demo/demoMestriaPedagogySimulator.js';
import { simulateDemoCallable } from '../src/demo/functionsDemoAdapter.js';
import { ref as demoStorageRef, listAll as demoListAll, uploadBytes as demoUploadBytes, getDownloadURL as demoGetDownloadURL } from '../src/demo/storageDemoAdapter.js';
import { INITIAL_DEMO_DATA, DEMO_GROUP_ID } from '../src/data/demoData.js';
import { resolveVaralDocCategoryId, DEFAULT_VARAL_CATEGORIES } from '../src/utils/varalClassificationUtils.js';
import { resolveCultureTheme, filterCultureDocsByTheme } from '../src/utils/varalCultureThemeUtils.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

function flattenKeys(obj, prefix = '', out = new Set()) {
  for (const [k, v] of Object.entries(obj || {})) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flattenKeys(v, p, out);
    else out.add(p);
  }
  return out;
}

// ============================================================================
// 1. COMPLÉTUDE & COHÉRENCE RÉFÉRENTIELLE DU SEED DÉMO (12 PÔLES)
// ============================================================================
console.log('--- 1. Complétude & cohérence référentielle du Seed Démo ---');
assert.strictEqual(DEMO_CURRENT_VERSION, 'v8_complete_showcase', 'Version de session Démo doit être v8_complete_showcase');

const requiredCollections = [
  'associations', 'users', 'events', 'commissions', 'documents',
  'repertoire', 'trainings', 'mestre_signals', 'parcours', 'aisance',
  'inventory', 'instrument_models', 'inventory_parts', 'inventory_projects',
  'inventory_supplies', 'workshop_tools', 'collective_kits', 'campaigns', 'campaignRequests',
  'costumes', 'wardrobeInventory', 'coutureProjects', 'workshops',
  'transactions', 'expense_claims', 'forum_channels', 'forum', 'polls',
  'conversations', 'conversation_messages', 'private_messages',
  'in_app_notifications', 'notifications', 'automation_rules',
  'gigs_pipeline', 'contacts_diffusion'
];

for (const col of requiredCollections) {
  const list = INITIAL_DEMO_DATA[col];
  assert.ok(Array.isArray(list) && list.length > 0, `Collection Démo vide ou absente : ${col}`);
}

const userIds = new Set(INITIAL_DEMO_DATA.users.map((u) => u.id));
assert.ok(userIds.size >= 20, `Effectif attendu >= 20, reçu ${userIds.size}`);

// Vérification des 4 personas obligatoires
const mestre = INITIAL_DEMO_DATA.users.find((u) => u.id === 'demo_mestre_nachuva');
const bureau = INITIAL_DEMO_DATA.users.find((u) => u.id === 'demo_tresoriere_gaelle');
const adherent = INITIAL_DEMO_DATA.users.find((u) => u.id === 'demo_membre_yann');
const nouveau = INITIAL_DEMO_DATA.users.find((u) => u.id === 'demo_new_loic');
assert.ok(mestre && mestre.isMestre === true, 'Persona Mestre introuvable');
assert.ok(bureau && bureau.tags.includes('bureau') && bureau.tags.includes('tresorier'), 'Persona Bureau/Trésorerie invalide');
assert.ok(adherent && adherent.instrumentsJoues.includes('Caixa') && adherent.vehicule === true, 'Persona Adhérent Yann-Bento invalide');
assert.ok(nouveau && nouveau.isNew === true, 'Persona Nouvel inscrit Loïc-Caio invalide');

// Au moins 2 profils isNew:true et 2 anniversaires dans le mois courant
const pendingUsers = INITIAL_DEMO_DATA.users.filter((u) => u.isNew === true);
assert.ok(pendingUsers.length >= 2, 'Au moins 2 profils isNew: true requis');
const currentMonth = new Date().getMonth() + 1;
const birthdaysThisMonth = INITIAL_DEMO_DATA.users.filter(
  (u) => u.afficherDateNaissance === true && Number((u.dateNaissance || '').split('-')[1]) === currentMonth
);
assert.ok(birthdaysThisMonth.length >= 2, 'Au moins 2 anniversaires dans le mois courant requis');

// Cohérence référentielle users <-> inventory <-> wardrobe <-> events <-> repertoire <-> conversations
for (const inst of INITIAL_DEMO_DATA.inventory) {
  if (inst.borrowedBy) assert.ok(userIds.has(inst.borrowedBy), `Emprunteur inconnu : ${inst.borrowedBy}`);
  for (const uid of (inst.assignations || [])) {
    assert.ok(userIds.has(uid), `Assignation inconnue : ${uid}`);
  }
}
for (const wp of INITIAL_DEMO_DATA.wardrobeInventory) {
  if (wp.emprunteurId) assert.ok(userIds.has(wp.emprunteurId), `Emprunteur costume inconnu : ${wp.emprunteurId}`);
}
const repIds = new Set(INITIAL_DEMO_DATA.repertoire.map((r) => r.id));
const repeEvent = INITIAL_DEMO_DATA.events.find((e) => e.id === 'demo_event_repe_01');
assert.ok(repeEvent && repeEvent.setlist.every((s) => repIds.has(s.pieceId)), 'Setlist répétition incohérente avec repertoire');
const feteEvent = INITIAL_DEMO_DATA.events.find((e) => e.id === 'demo_event_fete_maritime');
assert.ok(feteEvent?.isStageLayoutPublished && feteEvent?.stageLayout?.nodes?.length >= 4, 'Plan de scène publié manquant');
assert.ok(feteEvent.stageLayout.nodes.every((n) => userIds.has(n.userId)), 'Node stageLayout référence un userId inconnu');
for (const conv of INITIAL_DEMO_DATA.conversations) {
  for (const pid of (conv.participantIds || [])) {
    assert.ok(userIds.has(pid), `Participant conversation inconnu : ${pid}`);
  }
}
console.log(`✅ 1/3 Seed Démo complet (${requiredCollections.length} collections peuplées, ${userIds.size} membres, 0 lien cassé)`);

// ============================================================================
// 2. ÉTANCHÉITÉ, SENTINELLES, SOUS-COLLECTIONS, ORDERBY/LIMIT & PERSONAS
// ============================================================================
console.log('--- 2. Moteur Bac à Sable, Sentinelles, Storage & Personas ---');
initDemoSession();
resetDemoData();

// Test sentinelles Firestore (arrayUnion, arrayRemove, increment, serverTimestamp, deleteField)
setDemoDoc('sandbox_test', 'doc_1', { tags: ['a'], count: 2, tempField: 'to_remove' });
updateDemoDoc('sandbox_test', 'doc_1', {
  tags: arrayUnion('b', 'a', 'c'),
  count: increment(5),
  updatedAt: serverTimestamp(),
  tempField: deleteField()
});
let doc1 = getDemoDoc('sandbox_test', 'doc_1');
assert.deepStrictEqual(doc1.tags, ['a', 'b', 'c'], 'arrayUnion doit dédoublonner');
assert.strictEqual(doc1.count, 7, 'increment(5) attendu = 7');
assert.ok(typeof doc1.updatedAt?.seconds === 'number', 'serverTimestamp doit produire un Timestamp simulé');
assert.strictEqual('tempField' in doc1, false, 'deleteField doit supprimer la clé');

updateDemoDoc('sandbox_test', 'doc_1', { tags: arrayRemove('b') });
doc1 = getDemoDoc('sandbox_test', 'doc_1');
assert.deepStrictEqual(doc1.tags, ['a', 'c'], 'arrayRemove doit retirer b');

// Test sous-collections users/{uid}/aisance sans collision entre 2 UIDs
setDemoDoc('users/uid_alpha/aisance', 'tr_shared', { stagesCompleted: [0, 1] }, { merge: true });
setDemoDoc('users/uid_beta/aisance', 'tr_shared', { stagesCompleted: [0, 1, 2, 3] }, { merge: true });
const alphaDoc = getDemoDoc('users/uid_alpha/aisance', 'tr_shared');
const betaDoc = getDemoDoc('users/uid_beta/aisance', 'tr_shared');
assert.deepStrictEqual(alphaDoc.stagesCompleted, [0, 1], 'Collision aisance uid_alpha');
assert.deepStrictEqual(betaDoc.stagesCompleted, [0, 1, 2, 3], 'Collision aisance uid_beta');
assert.strictEqual(getDemoCollection('users/uid_alpha/aisance').length, 1, 'Scope collection uid_alpha isolé');

// Test résolution transparente associations/{groupId}/repertoire & trainings
assert.ok(getDemoCollection(`associations/${DEMO_GROUP_ID}/repertoire`).length >= 4, 'repertoire subcollection');
assert.ok(getDemoCollection(`associations/${DEMO_GROUP_ID}/trainings`).length >= 4, 'trainings subcollection');
assert.ok(getDemoCollection('events/demo_event_fete_maritime/commissions').length >= 2, 'commissions subcollection');

// Test orderBy + limit
const sortedLimited = applyDemoQueryConstraints(
  [{ id: '1', ts: 10 }, { id: '2', ts: 30 }, { id: '3', ts: 20 }],
  { __demoConstraints: [{ type: 'orderBy', fieldPath: 'ts', direction: 'desc' }, { type: 'limit', count: 2 }] }
);
assert.deepStrictEqual(sortedLimited.map((x) => x.id), ['2', '3'], 'orderBy desc + limit 2');

// Test switchDemoPersona + member_save_aisance & member_save_parcours persistés
assert.strictEqual(DEMO_PERSONAS.length, 4, '4 personas attendus');
const switchedYann = switchDemoPersona('adherent');
assert.strictEqual(switchedYann.authUser.uid, 'demo_membre_yann');
assert.strictEqual(getDemoProfileData().prenom, 'Yann-Bento');

const saveAisanceRes = simulateDemoMestriaPedagogy({
  action: 'member_save_aisance',
  groupId: DEMO_GROUP_ID,
  aisanceDocId: 'demo_tr_arrasto',
  dataPatch: { stagesCompleted: [0, 1, 2] }
});
assert.strictEqual(saveAisanceRes.saved, true);
assert.deepStrictEqual(getDemoDoc('users/demo_membre_yann/aisance', 'demo_tr_arrasto').stagesCompleted, [0, 1, 2]);

const saveParcoursRes = simulateDemoMestriaPedagogy({
  action: 'member_save_parcours',
  groupId: DEMO_GROUP_ID,
  evaluations: { demo_rep_arrasto: 'pratique' }
});
assert.strictEqual(saveParcoursRes.saved, true);
assert.strictEqual(getDemoDoc('users/demo_membre_yann/parcours', DEMO_GROUP_ID).evaluations.demo_rep_arrasto, 'pratique');

// Vérifier switchDemoPersona vers bureau & nouveau puis retour mestre
assert.strictEqual(switchDemoPersona('bureau').authUser.uid, 'demo_tresoriere_gaelle');
assert.strictEqual(switchDemoPersona('nouveau').profile.isNew, true);
assert.strictEqual(switchDemoPersona('mestre').authUser.uid, 'demo_mestre_nachuva');
assert.strictEqual(getDemoAuthUser().uid, 'demo_mestre_nachuva');

// Test Storage demo adapter (avec simulation d'URL /demo)
globalThis.window = {
  location: { pathname: '/demo', search: '' },
  dispatchEvent: () => {}
};
const storeMap = new Map();
globalThis.sessionStorage = {
  getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
  setItem: (k, v) => storeMap.set(k, String(v)),
  removeItem: (k) => storeMap.delete(k)
};
const mockRef = demoStorageRef(null, 'documents/maracatu-na-chuva/sequencer');
const listRes = await demoListAll(mockRef);
assert.deepStrictEqual(listRes, { items: [], prefixes: [] }, 'storageDemoAdapter.listAll doit retourner vide sans erreur');
await demoUploadBytes(demoStorageRef(null, 'demo/test.png'), { name: 'test.png' });
const dlUrl = await demoGetDownloadURL(demoStorageRef(null, 'demo/test.png'));
assert.ok(typeof dlUrl === 'string' && dlUrl.length > 0, 'getDownloadURL doit retourner une URL locale');

// Test callables simulés dans functionsDemoAdapter
assert.strictEqual(simulateDemoCallable('createStripePortalSession').demo, true);
assert.strictEqual(simulateDemoCallable('provisionFramaspaceEventFolders', { eventId: 'e1' }).success, true);
assert.ok(Array.isArray(simulateDemoCallable('getFramaspaceAlbumMedia').items));
assert.strictEqual(simulateDemoCallable('processAndPublishPupitreVideo').success, true);

// Vérification des gardes isDemoMode() dans les 5 fichiers réseau externes
for (const filePath of [
  'src/components/ErrorBoundary.jsx',
  'src/components/FeedbackModal.jsx',
  'src/utils/O-Girador-Tracker.js',
  'src/utils/toadaManuscriptScannerService.js',
  'src/utils/vocalPaperToOrganizadorConverter.js'
]) {
  const src = fs.readFileSync(filePath, 'utf8');
  assert.ok(src.includes('isDemoMode()'), `Garde isDemoMode() manquante dans ${filePath}`);
}
delete globalThis.window;
delete globalThis.sessionStorage;
console.log('✅ 2/3 Moteur Bac à Sable, Sentinelles, Sous-collections, Storage, Callables & Personas OK');

// ============================================================================
// 3. RATTRAPAGES UX VARAL CULTURE & LOGISTIQUE + PARITÉ I18N 1:1
// ============================================================================
console.log('--- 3. Rattrapages UX Varal Culture, Logistique & Parité i18n ---');
const sampleNationDoc = { id: 'doc_nm', categorie: 'Culture', categorieFiche: 'Nations & Mestres', titre: 'Nação Leão Coroado' };
assert.strictEqual(resolveVaralDocCategoryId(sampleNationDoc, DEFAULT_VARAL_CATEGORIES), 'Culture', 'Rattachement corde Culture sans categoryId');
assert.strictEqual(resolveCultureTheme(sampleNationDoc), 'nations_mestres', 'Thème Nations & Mestres attendu');
assert.strictEqual(filterCultureDocsByTheme([sampleNationDoc], 'nations_mestres').length, 1, 'Doit remonter sous nations_mestres');
assert.strictEqual(filterCultureDocsByTheme([sampleNationDoc], 'musique').length, 0, 'Ne doit PAS remonter sous musique');

// Vérification des libellés Culture & Logistique FR et PT-BR
assert.strictEqual(fr.documents.tableBCultureSubtitle, 'Histoire, traditions, nations et figures');
assert.strictEqual(pt.documents.tableBCultureSubtitle, 'História, tradições, nações e figuras');
assert.strictEqual(fr.documents.catMusiqueNacoes, 'Musique & Styles');
assert.strictEqual(pt.documents.catMusiqueNacoes, 'Música e Estilos');
assert.strictEqual(fr.logistics.thAssignations, 'Musicien(s) attitré(s)');
assert.strictEqual(pt.logistics.thAssignations, 'Músico(s) titular(es)');
assert.strictEqual(fr.logistics.thStatutPret, 'Prêt à domicile');
assert.strictEqual(pt.logistics.thStatutPret, 'Empréstimo domiciliar');

// Parité stricte 1:1 FR === PT-BR
const frKeys = flattenKeys(fr);
const ptKeys = flattenKeys(pt);
const missingInPt = [...frKeys].filter((k) => !ptKeys.has(k));
const missingInFr = [...ptKeys].filter((k) => !frKeys.has(k));
assert.strictEqual(missingInPt.length, 0, `Clés manquantes dans pt.js : ${missingInPt.join(', ')}`);
assert.strictEqual(missingInFr.length, 0, `Clés manquantes dans fr.js : ${missingInFr.join(', ')}`);
assert.strictEqual(frKeys.size, ptKeys.size, 'Parité stricte FR === PT-BR requise');

console.log(`✅ 3/3 Rattrapages UX & Parité stricte FR === PT-BR validés (${frKeys.size} clés)`);
console.log('🎉 TOUS LES TESTS DE LA MISSION DÉMO VITRINE & RATTRAPAGES UX SONT AU VERT !');
