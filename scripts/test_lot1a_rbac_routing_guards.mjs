import assert from 'node:assert';
import fs from 'node:fs';
import {
  isPoleEnabled,
  isModuleEnabled,
  LEGACY_VIEW_TO_CANONICAL
} from '../src/utils/moduleAccessUtils.js';
import {
  canEditVitrine,
  canAccessPole,
  isUserModeratorOrAdmin,
  checkUserAccessToList,
  TAB_TO_POLE_MAP
} from '../src/utils/permissionUtils.js';
import {
  isSystemSuperAdminIdentity,
  isEmergencyFounderIdentity
} from '../src/utils/founderFallbackUtils.js';

console.log('🧪 Démarrage des tests Lot 1 / Palier 1A (RBAC, Routage & Hygiène)...');

// 1. Source unique de vérité moduleAccessUtils.js
assert.strictEqual(
  isModuleEnabled('ca-prestations', 'diffusion', { enabledModules: { diffusion: false } }),
  false,
  'ca-prestations doit être bloqué quand diffusion === false'
);
assert.strictEqual(
  isModuleEnabled('varal-manager', 'pedagogie', { enabledModules: { pedagogie: false } }),
  false,
  'varal-manager doit être bloqué quand pedagogie === false'
);
assert.strictEqual(
  isModuleEnabled('repertoire', 'mon-espace', {
    enabledModules: { pedagogie: true },
    associationData: { memberTabsVisibility: { repertoire: false }, features: { repertoireEleves: true } },
    profileData: { role: 'eleve' }
  }),
  false,
  'repertoire doit respecter memberTabsVisibility.repertoire === false pour un élève même si features.repertoireEleves === true'
);
assert.strictEqual(
  LEGACY_VIEW_TO_CANONICAL['orders-manager']?.tabId,
  'orders',
  'L’alias orders-manager doit mapper vers orders'
);
assert.strictEqual(
  isPoleEnabled('vitrine', { enabledModules: { vitrine: true }, associationData: { appAccess: { mostrador: false } } }),
  false,
  'Le pôle vitrine doit respecter appAccess.mostrador === false'
);

// 2. Neutralisation UID/email codés en dur
assert.strictEqual(
  isSystemSuperAdminIdentity({ uid: 'iA0SweEHyOPzAPGIDVZdeKAV2mk1', role: 'eleve' }),
  false,
  'Un UID historique codé en dur ne doit plus octroyer super-admin'
);
assert.strictEqual(
  isEmergencyFounderIdentity({ uid: 'iA0SweEHyOPzAPGIDVZdeKAV2mk1', role: 'mestre' }),
  false,
  'Un mestre standard ne doit plus passer isEmergencyFounderIdentity'
);
assert.strictEqual(
  isSystemSuperAdminIdentity({ uid: 'u1', role: 'mestre', isSystemAdmin: true }),
  true,
  'isSystemAdmin === true doit être reconnu comme super-admin'
);

// 3. Priorité permissionsMatrice dans canEditVitrine
const caProfile = { uid: 'u-ca', role: 'ca', tags: ['CA'] };
assert.strictEqual(
  canEditVitrine(caProfile, { vitrine: ['Mestre'] }, ['CA'], false),
  false,
  'permissionsMatrice.vitrine explicite doit primer sur le rôle ca'
);
assert.strictEqual(
  canEditVitrine(caProfile, {}, ['CA'], false),
  true,
  'Sans matrice explicite sur vitrine, le rôle ca reste autorisé'
);

// 4. Héritage récursif inheritsFrom dans canAccessPole / isUserModeratorOrAdmin / checkUserAccessToList
const tagsDisponibles = [
  { id: 't-chef', nomM: 'Chef Pupitre', inheritsFrom: ['t-referent'] },
  { id: 't-referent', nomM: 'Référent Atelier', inheritsFrom: ['t-base'] },
  { id: 't-base', nomM: 'Logistique Base', inheritsFrom: [] }
];
const userWithChef = { uid: 'u-chef', role: 'eleve', tags: ['Chef Pupitre'] };
assert.strictEqual(
  canAccessPole('logistique', userWithChef, { logistique: ['Logistique Base'] }, ['Chef Pupitre'], false, tagsDisponibles),
  true,
  'canAccessPole doit résoudre récursivement inheritsFrom sur 2 niveaux'
);
assert.strictEqual(
  checkUserAccessToList(['Référent Atelier'], 'eleve', ['Chef Pupitre'], tagsDisponibles, false),
  true,
  'checkUserAccessToList doit résoudre récursivement inheritsFrom'
);
assert.strictEqual(
  isUserModeratorOrAdmin({ role: 'eleve', tags: ['Chef Pupitre'] }, false, ['Chef Pupitre'], [
    { id: 't-mod', nomM: 'Modérateur', inheritsFrom: [] },
    { id: 't-chef', nomM: 'Chef Pupitre', inheritsFrom: ['t-mod'] }
  ]),
  true,
  'isUserModeratorOrAdmin doit hériter du badge Modérateur via inheritsFrom'
);

// 5. Parité TAB_TO_POLE_MAP & contrôles statiques
assert.strictEqual(TAB_TO_POLE_MAP['mon-parcours'], 'mon-espace', 'mon-parcours dans TAB_TO_POLE_MAP');
assert.strictEqual(TAB_TO_POLE_MAP['studio-communication'], 'studio', 'studio-communication dans TAB_TO_POLE_MAP');
assert.strictEqual(TAB_TO_POLE_MAP['studio-lexique'], 'studio', 'studio-lexique dans TAB_TO_POLE_MAP');
assert.strictEqual(TAB_TO_POLE_MAP['config-agenda'], 'config', 'config-agenda dans TAB_TO_POLE_MAP');

const tabSecurityCode =
  fs.readFileSync('src/components/association-settings/TabSecurity.jsx', 'utf8') +
  '\n' +
  fs.readFileSync('src/components/admin/security/securityPermissionPolesConfig.js', 'utf8');
assert(!tabSecurityCode.includes("name.includes('ca')"), 'TabSecurity ne doit plus utiliser name.includes("ca")');
assert(/['"]config-agenda['"]/.test(tabSecurityCode), 'TabSecurity doit exposer config-agenda');
assert(!/['"]mestre-events['"]/.test(tabSecurityCode), 'TabSecurity ne doit plus exposer mestre-events');

const appCode = fs.readFileSync('src/App.jsx', 'utf8');
assert(appCode.includes('DEFAULT_VARAL_CATEGORIES'), 'App.jsx doit importer DEFAULT_VARAL_CATEGORIES');
assert(!appCode.includes('setCurrentView('), 'App.jsx ne doit plus appeler setCurrentView');
assert(!appCode.includes("'espace-mestre'"), "App.jsx ne doit plus naviguer vers 'espace-mestre'");
assert(
  !appCode.includes("role === 'mestre' || role === 'admin' || role === 'super-admin' ? true"),
  "App.jsx ne doit plus auto-élever mestre/admin vers isSystemAdmin"
);

const settingsHookCode = fs.readFileSync('src/hooks/useAssociationSettings.js', 'utf8');
assert(settingsHookCode.includes('deleteField()'), 'useAssociationSettings doit purger les clés API publiques via deleteField()');
assert(settingsHookCode.includes('repertoireEleves: Boolean(formData.memberTabsVisibility?.repertoire)'), 'useAssociationSettings doit synchroniser features.repertoireEleves');

console.log('✅ Tous les tests Palier 1A sont verts !');
