/**
 * Utilitaires centralisés d'activation des pôles et onglets SaaS (Niveaux 1 et 2),
 * ainsi que table de normalisation des alias de routage historiques.
 */
import { canAccessPole } from './permissionUtils.js';

export const LEGACY_VIEW_TO_CANONICAL = {
  'orders-manager': { poleId: 'logistique', tabId: 'orders' },
  commandes: { poleId: 'logistique', tabId: 'orders' },
  'logistics-pupitres': { poleId: 'logistique', tabId: 'inventory' },
  'wardrobe-couture': { poleId: 'costumerie', tabId: 'wardrobe-projects' },
  'wardrobe-inventory': { poleId: 'costumerie', tabId: 'wardrobe-pieces' },
  wardrobe: { poleId: 'costumerie', tabId: 'wardrobe-pieces' },
  'costumerie-supplies': { poleId: 'costumerie', tabId: 'wardrobe-supplies' },
  'costumerie-tools': { poleId: 'costumerie', tabId: 'wardrobe-tools' },
  'costumerie-sizes': { poleId: 'costumerie', tabId: 'wardrobe-sizes' },
  'varal-pedagogy': { poleId: 'pedagogie', tabId: 'varal-manager' },
  'vitrine-editor': { poleId: 'vitrine', tabId: 'vitrine-apparence' },
  'diffusion-contacts': { poleId: 'diffusion', tabId: 'gigs-pipeline' },
  'layout-editor': { poleId: 'config', tabId: 'config-modules' },
  'member-layout': { poleId: 'config', tabId: 'config-modules' },
  'config-member-layout': { poleId: 'config', tabId: 'config-modules' },
  'mestre-events': { poleId: 'mestre', tabId: 'mestre-stage-layout' },
  'mestre-sequenceur': { poleId: 'mestre', tabId: 'mestre-repertoire' }
};

/**
 * Vérifie si un pôle complet est activé dans la configuration SaaS de l'association (Niveau 1).
 */
export function isPoleEnabled(poleId, { enabledModules = null, associationData = null } = {}) {
  if (poleId === 'accueil' || poleId === 'mon-espace') return true;
  if (poleId === 'vitrine') {
    const hasVitrineAccess = associationData?.appAccess?.vitrine ?? associationData?.appAccess?.mostrador;
    const satelliteVitrine = associationData?.satelliteApps?.vitrine ?? associationData?.ecosystemAccess?.vitrine;
    return hasVitrineAccess !== false && satelliteVitrine !== false && enabledModules?.vitrine !== false;
  }
  if (poleId === 'config') return enabledModules?.config !== false;
  if (poleId === 'gouvernance' && enabledModules?.gouvernance === false) return false;
  if (poleId === 'secretariat' && enabledModules?.secretariat === false) return false;
  if (poleId === 'diffusion' && enabledModules?.diffusion === false) return false;
  if (poleId === 'tresorerie' && enabledModules?.tresorerie === false) return false;
  if (poleId === 'logistique' && enabledModules?.logistique === false && enabledModules?.commandes === false) return false;
  if (poleId === 'lutherie' && enabledModules?.lutherie === false) return false;
  if (poleId === 'costumerie' || poleId === 'vestiaire') {
    if (enabledModules?.costumerie === false) return false;
    if (enabledModules?.vestiaire === false && enabledModules?.costumerie !== true) return false;
  }
  if (poleId === 'studio' && enabledModules?.studioSocial === false) return false;
  if (poleId === 'pedagogie') {
    if (enabledModules?.pedagogie === false) return false;
    if (enabledModules?.pedagogie === undefined && enabledModules?.mestre === false && enabledModules?.studioSocial === false) return false;
  }
  if (poleId === 'mestre' && enabledModules?.mestre === false) return false;
  return true;
}

/**
 * Vérifie si un onglet spécifique est activé dans la configuration SaaS et l'espace membre (Niveau 2).
 */
export function isModuleEnabled(tabId, poleId, ctx = {}) {
  const {
    enabledModules = null,
    associationData = null,
    features = null,
    profileData = null,
    permissionsMatrice = null,
    userTags = [],
    isMasterKeyActive = false,
    isSimulating = false,
    breakGlassActive = false
  } = ctx;

  if (!enabledModules) return true;
  const memberTabsVisibility = associationData?.memberTabsVisibility || {};

  if (poleId === 'vitrine' || (tabId && tabId.startsWith('vitrine-'))) {
    return isPoleEnabled('vitrine', { enabledModules, associationData });
  }
  if (poleId === 'config' || (tabId && tabId.startsWith('config-'))) {
    return isPoleEnabled('config', { enabledModules, associationData });
  }
  if (poleId && poleId !== 'mon-espace' && !isPoleEnabled(poleId, { enabledModules, associationData })) {
    return false;
  }

  if (poleId === 'mon-espace' || !poleId) {
    if (tabId === 'materiel') {
      return (enabledModules.logistique !== false || enabledModules.lutherie !== false) && memberTabsVisibility.materiel !== false;
    }
    if (tabId === 'vestiaire') {
      if (!isPoleEnabled('costumerie', { enabledModules, associationData })) return false;
      if (associationData?.wardrobeMemberMode === 'disabled') {
        const hasCostumerieAdmin = isMasterKeyActive || canAccessPole('costumerie', profileData, permissionsMatrice, userTags, breakGlassActive);
        if (!hasCostumerieAdmin) return false;
      }
      return memberTabsVisibility.vestiaire !== false;
    }
    if (tabId === 'atelier') {
      const hasParent = isPoleEnabled('lutherie', { enabledModules, associationData }) || isPoleEnabled('costumerie', { enabledModules, associationData });
      return hasParent && memberTabsVisibility.atelier !== false;
    }
    if (tabId === 'mon-parcours') {
      return isPoleEnabled('pedagogie', { enabledModules, associationData }) && enabledModules.monParcoursGlobal !== false && memberTabsVisibility.monParcours !== false;
    }
    if (tabId === 'repertoire') {
      const hasParent = isPoleEnabled('pedagogie', { enabledModules, associationData }) || isPoleEnabled('mestre', { enabledModules, associationData });
      if (!hasParent) return false;
      const effectiveFeatures = features || associationData?.features;
      const role = (profileData?.role || '').toLowerCase();
      const isMestreOrAdmin = role === 'mestre' || role === 'super-admin' || role === 'admin' || profileData?.isSystemAdmin === true;
      const hasAccessMestreLocal = !isSimulating && (isMasterKeyActive || isMestreOrAdmin);
      const isExplicitlyHidden = memberTabsVisibility.repertoire === false;
      return hasAccessMestreLocal || (!isExplicitlyHidden && (memberTabsVisibility.repertoire === true || effectiveFeatures?.repertoireEleves === true));
    }
    if (tabId === 'trombinoscope') return memberTabsVisibility.trombinoscope !== false;
    if (tabId === 'varal') return enabledModules.studioSocial !== false && memberTabsVisibility.varal !== false;
    if (tabId === 'covoiturage') return enabledModules.covoiturage !== false && memberTabsVisibility.covoiturage !== false;
    if (tabId === 'forum' && enabledModules.forum === false) return false;
  }

  if (['gigs-pipeline', 'ca-prestations'].includes(tabId) && enabledModules.diffusion === false) return false;
  if (['dashboard-finance', 'cotisations', 'events-finances', 'operations-diverses', 'frais-km', 'reports-exports', 'ca-finances'].includes(tabId) && enabledModules.tresorerie === false) return false;
  if (['inventory', 'logistics-kits', 'logistics-carpool'].includes(tabId) && enabledModules.logistique === false) return false;
  if (['orders', 'orders-manager'].includes(tabId) && enabledModules.commandes === false) return false;
  if (['inventory-projects', 'instrument-models', 'inventory-parts', 'inventory-supplies', 'workshop-tools', 'varal-lutherie'].includes(tabId) && enabledModules.lutherie === false) return false;
  if (['wardrobe-inventory', 'wardrobe-couture', 'wardrobe-sizes', 'wardrobe-projects', 'wardrobe-models', 'wardrobe-pieces', 'wardrobe-supplies', 'wardrobe-tools', 'varal-costumerie'].includes(tabId)) {
    if (!isPoleEnabled('costumerie', { enabledModules, associationData })) return false;
  }
  if (['export-annu', 'studio-events', 'varal-secretariat', 'secretariat-documents'].includes(tabId) && enabledModules.secretariat === false) return false;
  if (['studio-social', 'studio-lexique', 'varal-manager', 'newsletter', 'varal-photos', 'studio-communication'].includes(tabId) && enabledModules.studioSocial === false) return false;
  if (['reunion-manager', 'ca-reunions'].includes(tabId) && enabledModules.reunions === false) return false;
  if (tabId === 'forum' && enabledModules.forum === false) return false;
  if (['mestre-pedagogy-dashboard', 'mestre-pedagogy-qcm'].includes(tabId) && enabledModules.pedagogie === false) return false;
  if (['mestre-repertoire', 'mestre-sante-troupe', 'mestre-orientation', 'mestre-categories', 'mestre-events', 'mestre-stage-layout', 'mestre-mot-mestre'].includes(tabId) && enabledModules.mestre === false) return false;

  return true;
}
