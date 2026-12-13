/**
 * Test Automatisé : Lot 2 / Palier 2A
 * Valide :
 * 1. Mode readOnly strict des ponts Gouvernance (ca-finances, ca-prestations) pour un CA pur
 *    et maintien de l'écriture pour CA + Trésorier / CA + Diffusion.
 * 2. Non-publication publique des Comptes-Rendus (visibility !== 'public', isPublic === false).
 * 3. Filtrage multi-tenant groupId dans memberArchiveService.js et chemin Storage conforme dans ReunionAgendaManager.jsx.
 * 4. Opt-in RGPD Art. 9 santé & indicateurs administratifs dans adminDirectoryExportUtils.js.
 * 5. Mise en conformité HubSetupWizard / provisionNewMestre, séparation Tableau A/B, résilience & purge des 6 orphelins.
 */

import assert from 'node:assert';
import fs from 'node:fs';
import {
  resolveCaFinancesAccess,
  resolveCaPrestationsAccess
} from '../src/utils/governanceBridgeUtils.js';
import { canAccessPole, canAccessTabPermission } from '../src/utils/permissionUtils.js';
import {
  buildDirectoryColumnsConfig,
  buildDirectoryCsvMatrix
} from '../src/utils/adminDirectoryExportUtils.js';
import { isAdministrativeDoc } from '../src/utils/varalClassificationUtils.js';
import { filterDirectoryMembers } from '../src/utils/adminDirectoryFilterUtils.js';
import { computeRehearsalOccurrences } from '../src/utils/batchRehearsalUtils.js';
import { stripComments } from '../.agents/hooks/pre_write_guard.mjs';

console.log('🧪 Démarrage des tests Lot 2 / Palier 2A (Secrétariat & Gouvernance)...');

// ---------------------------------------------------------------------------
// 1. Ponts Gouvernance readOnly (CA pur vs CA + Trésorier / CA + Diffusion)
// ---------------------------------------------------------------------------
const CA_PUR = { uid: 'u_ca', role: 'membre', isSystemAdmin: false, tags: ['CA'] };
const CA_TRESO = { uid: 'u_ca_treso', role: 'membre', isSystemAdmin: false, tags: ['CA', 'Trésorier'] };
const CA_DIFF = { uid: 'u_ca_diff', role: 'membre', isSystemAdmin: false, tags: ['CA', 'Diffusion'] };

const caPurFin = resolveCaFinancesAccess({
  hasAccessTresorerie: canAccessPole('tresorerie', CA_PUR),
  hasAccessGouvernance: canAccessTabPermission('ca-finances', 'gouvernance', CA_PUR)
});
assert.strictEqual(caPurFin.canMount, true, 'CA pur doit pouvoir ouvrir ca-finances');
assert.strictEqual(caPurFin.readOnly, true, 'CA pur doit avoir readOnly === true sur ca-finances');
assert.strictEqual(caPurFin.hasAccessTresorerie, false, 'CA pur ne doit pas recevoir hasAccessTresorerie === true');

const caPurPrest = resolveCaPrestationsAccess({
  hasAccessDiffusion: canAccessPole('diffusion', CA_PUR),
  hasAccessGouvernance: canAccessTabPermission('ca-prestations', 'gouvernance', CA_PUR)
});
assert.strictEqual(caPurPrest.canMount, true, 'CA pur doit pouvoir ouvrir ca-prestations');
assert.strictEqual(caPurPrest.readOnly, true, 'CA pur doit avoir readOnly === true sur ca-prestations');
assert.strictEqual(caPurPrest.hasAccessDiffusion, false, 'CA pur ne doit pas recevoir hasAccessDiffusion === true');

const caTresoFin = resolveCaFinancesAccess({
  hasAccessTresorerie: canAccessPole('tresorerie', CA_TRESO),
  hasAccessGouvernance: canAccessTabPermission('ca-finances', 'gouvernance', CA_TRESO)
});
assert.strictEqual(caTresoFin.readOnly, false, 'CA + Trésorier doit garder readOnly === false');
assert.strictEqual(caTresoFin.hasAccessTresorerie, true, 'CA + Trésorier doit garder hasAccessTresorerie === true');

const caDiffPrest = resolveCaPrestationsAccess({
  hasAccessDiffusion: canAccessPole('diffusion', CA_DIFF),
  hasAccessGouvernance: canAccessTabPermission('ca-prestations', 'gouvernance', CA_DIFF)
});
assert.strictEqual(caDiffPrest.readOnly, false, 'CA + Diffusion doit garder readOnly === false');
assert.strictEqual(caDiffPrest.hasAccessDiffusion, true, 'CA + Diffusion doit garder hasAccessDiffusion === true');

const appSrc = fs.readFileSync('src/App.jsx', 'utf8');
assert(!appSrc.includes('hasAccessTresorerie={hasAccessTresorerie || hasAccessGouvernance}'), 'App.jsx ne doit plus forcer hasAccessTresorerie pour CA');
assert(!appSrc.includes('hasAccessDiffusion={hasAccessDiffusion || hasAccessGouvernance}'), 'App.jsx ne doit plus forcer hasAccessDiffusion pour CA');
assert(appSrc.includes('readOnly={caFinancesBridge.readOnly}'), 'App.jsx doit transmettre readOnly à TreasuryManager');
assert(appSrc.includes('readOnly={caPrestationsBridge.readOnly}'), 'App.jsx doit transmettre readOnly à GigsPipelineManager');
assert(appSrc.includes('poleId="gouvernance"'), 'App.jsx doit distinguer ca-documents avec poleId="gouvernance"');
assert(appSrc.includes("canWrite={checkTabAccess('secretariat-documents', 'secretariat')}"), 'App.jsx doit transmettre canWrite réel à SecretariatDocuments');

const secDocsSrc = fs.readFileSync('src/components/secretariat/SecretariatDocuments.jsx', 'utf8');
assert(!secDocsSrc.includes('useAssociationSettings(groupId, true,'), 'SecretariatDocuments ne doit plus passer true en dur à useAssociationSettings');
console.log('  ✅ [PASS] Ponts Gouvernance readOnly & SecretariatDocuments vérifiés');

// ---------------------------------------------------------------------------
// 2. Non-publication publique des Comptes-Rendus (RGPD)
// ---------------------------------------------------------------------------
const reportPubSrc = fs.readFileSync('src/utils/reportPublicationUtils.js', 'utf8');
assert(!reportPubSrc.includes("visibility: isReportRestricted ? 'restricted' : 'public'"), 'reportPublicationUtils ne doit plus écrire visibility: public');
assert(reportPubSrc.includes("visibility: isReportRestricted ? 'restricted' : 'members'"), "reportPublicationUtils doit utiliser visibility: 'members' pour les CR non restreints");
assert(reportPubSrc.includes('isPublic: false'), 'reportPublicationUtils doit forcer isPublic: false');
console.log('  ✅ [PASS] Non-publication publique des Comptes-Rendus vérifiée');

// ---------------------------------------------------------------------------
// 3. Multi-tenant memberArchiveService.js & Storage paths conformes
// ---------------------------------------------------------------------------
const archiveSrc = fs.readFileSync('src/services/memberArchiveService.js', 'utf8');
const serverStatusSrc = fs.readFileSync('functions/helpers/memberLifecycleStatusManualHelper.js', 'utf8');
assert(
  archiveSrc.includes('buildScopedDependentsQuery') ||
    (archiveSrc.includes('setMemberStatus') && serverStatusSrc.includes('normalizeGroupId(depDoc.data()?.groupId) === normalizeGroupId(target.groupId)')),
  'memberArchiveService doit scoper les dépendants par groupId (client ou serveur)'
);
assert(!archiveSrc.includes("query(collection(db, 'users'), where('managedBy', '==', targetUserId))"), 'Aucune requête managedBy sans filtre groupId ne doit subsister');

const reunionAgendaSrc = fs.readFileSync('src/components/ReunionAgendaManager.jsx', 'utf8');
assert(!reunionAgendaSrc.includes('`reunions/${event.id}/'), 'ReunionAgendaManager ne doit plus utiliser le chemin illégal reunions/${event.id}/...');
assert(reunionAgendaSrc.includes('`documents/${resolvedGroupId}/reunions/${event.id}/'), 'ReunionAgendaManager doit cibler documents/${resolvedGroupId}/reunions/${event.id}/...');
assert(!/\buser\.uid\b/.test(reunionAgendaSrc), 'ReunionAgendaManager doit utiliser user?.uid partout');

const sealSyncSrc = fs.readFileSync('src/utils/sealStorageSync.js', 'utf8');
assert(!sealSyncSrc.includes('paths.anyPrimary') && !sealSyncSrc.includes('paths.maskablePrimary'), 'sealStorageSync ne doit plus tenter le chemin non déclaré brandings/');
console.log('  ✅ [PASS] Filtrage groupId archivage & chemins Storage conformes vérifiés');

// ---------------------------------------------------------------------------
// 4. RGPD Export CSV (Opt-in Art. 9 Santé + indicateurs administratifs + AdminExport)
// ---------------------------------------------------------------------------
const tMock = (_k, fb) => fb || _k;
const tRoleMock = (r) => r;
const cols = buildDirectoryColumnsConfig(tMock);
const sampleMembers = [
  {
    id: 'm1',
    prenom: 'Léo',
    nom: 'Durand',
    email: 'leo@test.fr',
    role: 'membre',
    droitImage: false,
    aptitudeMedicale: true,
    isDependent: true,
    managedBy: 'parent_1',
    dietaryRestrictions: ['Végétarien'],
    allergies: 'Arachides'
  }
];
const allChecked = {
  nom: true,
  prenom: true,
  droitImage: true,
  aptitudeMedicale: true,
  isDependent: true,
  dietaryRestrictions: true,
  allergies: true
};

// Par défaut (includeHealthData: false), les colonnes santé doivent être exclues même si cochées
const matrixWithoutHealth = buildDirectoryCsvMatrix({
  columnsConfig: cols,
  checkedFields: allChecked,
  filteredMembers: sampleMembers,
  associationSettings: {},
  includeHealthData: false,
  t: tMock,
  tRole: tRoleMock
});
const keysWithoutHealth = matrixWithoutHealth.fieldMapping.map((f) => f.key);
assert(!keysWithoutHealth.includes('allergies') && !keysWithoutHealth.includes('dietaryRestrictions'), 'Sans opt-in RGPD Art. 9, allergies et régimes ne doivent JAMAIS être exportés');
assert(keysWithoutHealth.includes('droitImage') && keysWithoutHealth.includes('aptitudeMedicale') && keysWithoutHealth.includes('isDependent'), 'Les indicateurs droitImage, aptitudeMedicale et isDependent doivent être exportables');
assert.strictEqual(matrixWithoutHealth.rows[0][keysWithoutHealth.indexOf('droitImage')], 'Refusé');
assert.strictEqual(matrixWithoutHealth.rows[0][keysWithoutHealth.indexOf('aptitudeMedicale')], 'Attestée');
assert.strictEqual(matrixWithoutHealth.rows[0][keysWithoutHealth.indexOf('isDependent')], 'Rattaché (mineur/dépendant)');

// Avec opt-in explicite (includeHealthData: true), les colonnes santé sont incluses
const matrixWithHealth = buildDirectoryCsvMatrix({
  columnsConfig: cols,
  checkedFields: allChecked,
  filteredMembers: sampleMembers,
  associationSettings: {},
  includeHealthData: true,
  t: tMock,
  tRole: tRoleMock
});
const keysWithHealth = matrixWithHealth.fieldMapping.map((f) => f.key);
assert(keysWithHealth.includes('allergies') && keysWithHealth.includes('dietaryRestrictions'), 'Avec opt-in explicite RGPD Art. 9, les colonnes santé sont incluses');
assert.strictEqual(matrixWithHealth.rows[0][keysWithHealth.indexOf('allergies')], 'Arachides');

const exportUtilsSrc = fs.readFileSync('src/utils/adminDirectoryExportUtils.js', 'utf8');
assert(exportUtilsSrc.includes('URL.revokeObjectURL'), 'adminDirectoryExportUtils doit révoquer l’URL Blob après téléchargement');

const adminExportSrc = fs.readFileSync('src/components/AdminExport.jsx', 'utf8');
assert(!adminExportSrc.includes('setMembers('), 'AdminExport ne doit plus appeler setMembers non défini');
assert(!adminExportSrc.includes("tagStr.includes('ca')"), 'AdminExport ne doit plus utiliser tagStr.includes("ca")');
assert(!adminExportSrc.includes('getMemberPushDiagnosticBadge'), 'AdminExport ne doit plus avoir d’import mort getMemberPushDiagnosticBadge');

// Vérification du filtre rôle CA exact (ne matche pas Batucada / Vocal)
const filteredCa = filterDirectoryMembers([
  { id: '1', prenom: 'A', nom: 'Batucada', role: 'membre', tags: ['Batucada', 'Vocal'] },
  { id: '2', prenom: 'B', nom: 'Elu', role: 'membre', tags: ['CA'] }
], { statusFilter: 'all', roleFilter: 'ca' });
assert.deepStrictEqual(filteredCa.map((m) => m.id), ['2'], 'Le filtre CA ne doit pas matcher Batucada/Vocal');
console.log('  ✅ [PASS] RGPD Export CSV Art. 9, AdminExport & filtrage CA vérifiés');

// ---------------------------------------------------------------------------
// 5. HubSetupWizard, Tableau A/B, Résilience & Purge des 6 orphelins
// ---------------------------------------------------------------------------
const hubWizardCode = stripComments(fs.readFileSync('src/components/onboarding/HubSetupWizard.jsx', 'utf8'));
const hubServiceCode = stripComments(fs.readFileSync('src/services/hubSetupProvisionService.js', 'utf8'));
assert(!hubWizardCode.includes('super-admin') && !hubServiceCode.includes('super-admin'), 'HubSetupWizard/Service ne doivent jamais écrire role: super-admin');
assert(!hubWizardCode.includes('isSystemAdmin: true') && !hubServiceCode.includes('isSystemAdmin: true'), 'HubSetupWizard/Service ne doivent jamais écrire isSystemAdmin: true');
assert(!hubWizardCode.includes('hub_tokens') && !hubServiceCode.includes('hub_tokens'), 'HubSetupWizard/Service ne doivent plus écrire dans /hub_tokens');
assert(hubServiceCode.includes('provisionNewMestre') && hubServiceCode.includes('ownerUid: user.uid'), 'hubSetupProvisionService doit utiliser provisionNewMestre et poser ownerUid');
assert(hubWizardCode.includes('URL.revokeObjectURL'), 'HubSetupWizard doit révoquer logoPreviewUrl via URL.revokeObjectURL');

assert.strictEqual(isAdministrativeDoc({ titre: 'Plan du bureau de vote festival' }), false, 'Un titre contenant simplement "bureau" ne doit plus être re-routé en statut officiel');
assert.strictEqual(isAdministrativeDoc({ titre: 'Affiche CA va bouger !' }), false, 'Un titre contenant "ca " ne doit plus être re-routé en statut officiel');
assert.strictEqual(isAdministrativeDoc({ titre: 'Statuts de l’association' }), true, 'Les vrais statuts restent détectés');

const agHookSrc = fs.readFileSync('src/hooks/useAgReportsData.js', 'utf8');
assert(agHookSrc.includes("collection(db, 'transactions'), where('groupId', '==', groupId))).catch("), 'useAgReportsData doit tolérer un refus de lecture sur transactions');
assert(agHookSrc.includes('mountedRef'), 'useAgReportsData doit protéger les setState au démontage');

assert(computeRehearsalOccurrences('2026-09-01', '2026-09-30', 4).length >= 4, 'computeRehearsalOccurrences doit calculer les jeudis du mois');

const deletedOrphans = [
  'src/components/studio/ActivityReports.jsx',
  'src/components/secretariat/reports/ReportAudienceCard.jsx',
  'src/components/secretariat/reports/ReportTerritoryCard.jsx',
  'src/components/directory/MemberDirectory.jsx',
  'src/components/event-details/EventQuickActionsBar.jsx',
  'src/components/event-details/EventVolunteerSection.jsx'
];
for (const orphanPath of deletedOrphans) {
  assert.strictEqual(fs.existsSync(orphanPath), false, `L'orphelin ${orphanPath} doit être supprimé`);
}
console.log('  ✅ [PASS] HubSetupWizard, classification Varal, résilience & purge des 6 orphelins vérifiés');

console.log('\n🏆 SUCCÈS TOTAL : TOUS LES TESTS LOT 2 / PALIER 2A SONT VERTS !');
