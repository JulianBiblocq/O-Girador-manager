/**
 * Calcul centralisé des drapeaux d'accès aux 12 pôles d'administration de l'application.
 * Consomme impérativement le profil effectif, les étiquettes effectives et `breakGlassActive`
 * résolus depuis `ViewSimulatorContext` (zéro lecture directe de `realProfileData`).
 */
import { canAccessPole, canAccessTabPermission, canAccessMestre } from './permissionUtils.js';

/**
 * Calcule l'ensemble des drapeaux `hasAccess*` et `isAdministrativeUser` pour le profil actif.
 */
export function computeAppPoleAccessFlags({
  profileData,
  permissionsMatrice,
  userTags = [],
  tagsDisponibles = [],
  isMasterKeyActive = false,
  isSystemOrSuperAdminOrMestre = false,
  checkTabAccess,
  polesConfig = []
}) {
  const hasPoleOrTabs = (poleId, tabIds = []) =>
    isMasterKeyActive ||
    canAccessPole(poleId, profileData, permissionsMatrice, userTags, isMasterKeyActive, tagsDisponibles) ||
    tabIds.some((tabId) => checkTabAccess(tabId, poleId));

  const hasAccessGouvernance = hasPoleOrTabs('gouvernance', [
    'ca-reunions', 'ca-reports', 'ca-documents', 'ca-finances', 'ca-prestations'
  ]);
  const hasAccessSecretariat = hasPoleOrTabs('secretariat', [
    'export-annu', 'secretariat-reports', 'activity-reports', 'studio-events', 'varal-secretariat', 'secretariat-documents'
  ]);
  const hasAccessDiffusion = hasPoleOrTabs('diffusion', ['gigs-pipeline', 'diffusion-contacts']);
  const hasAccessTresorerie = hasPoleOrTabs('tresorerie', [
    'dashboard-finance', 'cotisations', 'events-finances', 'operations-diverses', 'frais-km', 'reports-exports'
  ]);
  const hasAccessLogistique = hasPoleOrTabs('logistique', [
    'inventory', 'logistics-kits', 'logistics-carpool', 'orders', 'orders-manager'
  ]);
  const hasAccessLutherie = hasPoleOrTabs('lutherie', [
    'instrument-models', 'inventory-projects', 'inventory-parts', 'inventory-supplies', 'workshop-tools', 'varal-lutherie'
  ]);
  const hasAccessCostumerie = hasPoleOrTabs('costumerie', [
    'wardrobe-projects', 'wardrobe-models', 'wardrobe-pieces', 'wardrobe-supplies', 'wardrobe-tools', 'wardrobe-sizes', 'varal-costumerie'
  ]);
  const hasAccessStudio = hasPoleOrTabs('studio', [
    'studio-social', 'newsletter', 'varal-photos', 'studio-communication', 'studio-lexique', 'annonces-publish'
  ]);
  const hasAccessPedagogie = hasPoleOrTabs('pedagogie', [
    'mestre-pedagogy-dashboard', 'varal-manager', 'mestre-pedagogy-qcm'
  ]);
  const hasAccessMestre =
    isMasterKeyActive ||
    canAccessMestre(profileData, permissionsMatrice, userTags, isMasterKeyActive, tagsDisponibles) ||
    ['mestre-repertoire', 'mestre-orientation', 'mestre-stage-layout', 'mestre-mot-mestre'].some(
      (tabId) => checkTabAccess(tabId, 'mestre')
    );
  const hasAccessVitrine =
    isSystemOrSuperAdminOrMestre ||
    hasPoleOrTabs('vitrine', ['vitrine-general', 'vitrine-editor']);
  const hasAccessConfig =
    isSystemOrSuperAdminOrMestre ||
    hasPoleOrTabs('config', [
      'config-identity', 'config-profile', 'config-agenda', 'config-badges', 'config-security', 'config-comms', 'config-modules'
    ]);

  const hasAnyUnlockedAdminPole =
    hasAccessGouvernance ||
    hasAccessSecretariat ||
    hasAccessDiffusion ||
    hasAccessTresorerie ||
    hasAccessLogistique ||
    hasAccessLutherie ||
    hasAccessCostumerie ||
    hasAccessStudio ||
    hasAccessPedagogie ||
    hasAccessMestre ||
    hasAccessVitrine ||
    hasAccessConfig ||
    polesConfig.some(
      (pole) =>
        pole.id !== 'accueil' &&
        pole.id !== 'mon-espace' &&
        Array.isArray(pole.tabs) &&
        pole.tabs.some((tab) =>
          canAccessTabPermission(tab.id, pole.id, profileData, permissionsMatrice, userTags, isMasterKeyActive, tagsDisponibles)
        )
    );

  const isAdministrativeUser = Boolean(
    isMasterKeyActive ||
    isSystemOrSuperAdminOrMestre ||
    hasAnyUnlockedAdminPole
  );

  return {
    hasAccessGouvernance,
    hasAccessSecretariat,
    hasAccessDiffusion,
    hasAccessTresorerie,
    hasAccessLogistique,
    hasAccessLutherie,
    hasAccessCostumerie,
    hasAccessStudio,
    hasAccessPedagogie,
    hasAccessMestre,
    hasAccessVitrine,
    hasAccessConfig,
    hasAnyUnlockedAdminPole,
    isAdministrativeUser
  };
}
