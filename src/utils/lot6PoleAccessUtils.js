/**
 * Miroir client de la politique RBAC cloisonnée du Lot 6.1-A (`logistique` vs `lutherie`).
 * Aligné sur `functions/helpers/logisticsLutheriePolicyHelper.js` pour les verrous UI
 * (`InventoryManager`, `OrdersManager`), la garde sas (`UserMateriel`, `WidgetCommandes`)
 * et le simulateur Mode Démo.
 */

import { findTagObject, resolveEffectiveUserTags } from './tagUtils.js';
import { isSuperAdminProfile, matchesAllowedKeyword, POLE_ALLOWED_KEYWORDS } from './permissionUtils.js';

const TRANSVERSAL_EXEC_ROLES = [
  'admin', 'mestre', 'bureau', 'president', 'président', 'presidente', 'présidente'
];

const TRESORERIE_FALLBACK_KEYWORDS = [
  'trésorier', 'tresorier', 'trésorière', 'tresoriere', 'trésorerie', 'tresorerie',
  'comptable', 'finance', 'admin', 'bureau', 'direction'
];

const WORKSHOP_VALIDATOR_KEYWORDS = [
  "maître d'atelier", "maitre d'atelier", 'luthier',
  'référent lutherie', 'referent lutherie', 'artisan'
];

/** Correspondance entre onglets internes d'InventoryManager et couples `(poleId, tabId)`. */
export const INVENTORY_TAB_SCOPE_MAP = {
  instruments: { poleId: 'logistique', tabId: 'inventory' },
  pupitres: { poleId: 'logistique', tabId: 'inventory' },
  kits: { poleId: 'logistique', tabId: 'logistics-kits' },
  carpool: { poleId: 'logistique', tabId: 'logistics-carpool' },
  projects: { poleId: 'lutherie', tabId: 'inventory-projects' },
  parts: { poleId: 'lutherie', tabId: 'inventory-parts' },
  supplies: { poleId: 'lutherie', tabId: 'inventory-supplies' },
  tools: { poleId: 'lutherie', tabId: 'workshop-tools' }
};

/** Normalise une chaîne de comparaison en minuscule trimmé. */
export function normalizeLot6Token(value) {
  return String(value || '').toLowerCase().trim();
}

/** Indique si un profil est actif et sorti du sas d'inscription (hors `isSystemAdmin`). */
export function isActiveLot6Profile(profile) {
  if (!profile || typeof profile !== 'object') return false;
  if (profile.isArchived === true || profile.archived === true || profile.pending === true) return false;
  if (profile.isNew === true && profile.onboardingCompleted !== true) return false;
  const sa = normalizeLot6Token(profile.statutActuel || 'active');
  const st = normalizeLot6Token(profile.statut || 'active');
  const s = normalizeLot6Token(profile.status || 'active');
  return !['archived', 'inactive', 'suspendu', 'pending'].includes(sa) &&
    !['archive', 'suspendu'].includes(st) &&
    !['archived', 'inactive', 'pending'].includes(s);
}

/** Indique si le compte doit être bloqué en écriture par le sas d'onboarding. */
export function isBlockedByOnboardingSas(profile) {
  if (!profile || typeof profile !== 'object') return true;
  if (profile.isSimulated !== true && profile.isSystemAdmin === true) return false;
  return !isActiveLot6Profile(profile);
}

/** Vérifie qu'un document `inventory_supplies` ou `workshop_tools` relève bien de la Lutherie. */
export function isAllowedLutherieDomaineClient(rawDomaine) {
  const clean = normalizeLot6Token(rawDomaine);
  return clean !== 'costumerie' && clean !== 'artisanat';
}

/** Normalise une entrée de `permissionsMatrice` en liste de chaînes minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((t) => normalizeLot6Token(typeof t === 'string' ? t : (t?.id || t?.nomF || t?.nomM)))
    .filter(Boolean);
}

/** Résout tous les badges effectifs d'un profil (héritage récursif BFS `inheritsFrom` inclus). */
export function collectLot6NormalizedTags(profileData, effectiveUserTags = [], tagsDisponibles = []) {
  const baseTags = [
    ...(Array.isArray(effectiveUserTags) ? effectiveUserTags : []),
    ...(Array.isArray(profileData?.tags) ? profileData.tags : []),
    ...(profileData?.roleOfficiel ? [profileData.roleOfficiel] : [])
  ];
  const hasCatalog = Array.isArray(tagsDisponibles) && tagsDisponibles.length > 0;
  const resolved = hasCatalog ? resolveEffectiveUserTags(baseTags, tagsDisponibles) : baseTags;
  const expanded = hasCatalog
    ? resolved.flatMap((entry) => {
        const obj = findTagObject(entry, tagsDisponibles);
        return obj ? [entry, obj.id, obj.nomM, obj.nomF] : [entry];
      })
    : resolved;
  return Array.from(new Set(
    expanded
      .map((t) => normalizeLot6Token(typeof t === 'string' ? t : (t?.id || t?.nomM || t?.nomF)))
      .filter((t) => t && t !== 'super-admin' && t !== 'superadmin')
  ));
}

/** Vérifie la supervision transversale (Break-Glass UI ou mode serveur/Démo). */
function hasTransversalAccess(profileData, breakGlassActive, serverMode) {
  if (!profileData || typeof profileData !== 'object') return false;
  const role = normalizeLot6Token(profileData.role);
  const officialRole = normalizeLot6Token(profileData.roleOfficiel);
  if (serverMode && (profileData.isSystemAdmin === true || role === 'super-admin' || role === 'superadmin')) return true;
  if (breakGlassActive && isSuperAdminProfile(profileData)) return true;
  return TRANSVERSAL_EXEC_ROLES.includes(role) || TRANSVERSAL_EXEC_ROLES.includes(officialRole);
}

/** Évalue l'accès cloisonné à un pôle/onglet Lot 6 côté client. */
function evaluateLot6Pole(opts, poleKey, tabKeys, flagValue, fallbackKeywords) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  const sysBypass = (opts.serverMode || opts.breakGlassActive) && profile.isSimulated !== true && profile.isSystemAdmin === true;
  if (sysBypass) return true;
  if (!isActiveLot6Profile(profile)) return false;

  const cleanTarget = normalizeLot6Token(opts.targetGroupId);
  if (cleanTarget && normalizeLot6Token(profile.groupId) !== cleanTarget) return false;
  if (hasTransversalAccess(profile, opts.breakGlassActive, opts.serverMode)) return true;

  const userTags = collectLot6NormalizedTags(profile, opts.effectiveUserTags, opts.tagsDisponibles);
  const poleTags = normalizeMatriceTags(opts.permissionsMatrice?.[poleKey]);
  const tabTags = tabKeys.flatMap((k) => normalizeMatriceTags(opts.permissionsMatrice?.[k]));
  if (tabTags.length > 0 && tabTags.some((e) => userTags.includes(e))) return true;
  if (poleTags.length > 0 && poleTags.some((e) => userTags.includes(e))) return true;
  if (poleTags.length > 0 || tabTags.length > 0) return false;
  if (flagValue === true) return true;
  return userTags.some((tag) => fallbackKeywords.some((kw) => matchesAllowedKeyword(tag, kw)));
}

/** Accès cloisonné Logistique côté client (`inventory`, `logistics-kits`, `logistics-carpool`, `orders`). */
export function canAccessLot6Logistics(opts = {}) {
  const tabKeys = opts.tabId === 'orders' || opts.tabId === 'orders-manager'
    ? ['orders', 'orders-manager']
    : (opts.tabId ? [opts.tabId] : []);
  const flag = Boolean(opts.hasAccessLogistique || opts.profileData?.hasAccessLogistique === true);
  return evaluateLot6Pole(opts, 'logistique', tabKeys, flag, POLE_ALLOWED_KEYWORDS.logistique);
}

/** Accès Trésorerie autorisé pour l'encaissement d'une commande (`mark_order_paid`). */
export function canAccessLot6TreasuryPayment(opts = {}) {
  return evaluateLot6Pole(opts, 'tresorerie', ['dashboard-finance', 'operations-diverses'], false, TRESORERIE_FALLBACK_KEYWORDS);
}

/** Accès cloisonné Lutherie côté client (sans repli `logistique` ni `matériel`). */
export function canAccessLot6Lutherie(opts = {}) {
  const tabKeys = opts.tabId ? [opts.tabId] : [];
  const flag = Boolean(opts.hasAccessLutherie || opts.profileData?.hasAccessLutherie === true);
  return evaluateLot6Pole(opts, 'lutherie', tabKeys, flag, POLE_ALLOWED_KEYWORDS.lutherie);
}

/** Accès dédié à la validation/retouche d'étape d'atelier (`canValidateWorkshopSteps`). */
export function canValidateLot6WorkshopStep(opts = {}) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  if ((opts.serverMode || opts.breakGlassActive) && profile.isSimulated !== true && profile.isSystemAdmin === true) return true;
  if (!isActiveLot6Profile(profile)) return false;

  const cleanTarget = normalizeLot6Token(opts.targetGroupId);
  if (cleanTarget && normalizeLot6Token(profile.groupId) !== cleanTarget) return false;
  if (hasTransversalAccess(profile, opts.breakGlassActive, opts.serverMode)) return true;

  const userTags = collectLot6NormalizedTags(profile, opts.effectiveUserTags, opts.tagsDisponibles);
  const configuredTags = normalizeMatriceTags(opts.permissionsMatrice?.canValidateWorkshopSteps);
  if (configuredTags.length > 0) return configuredTags.some((e) => userTags.includes(e));
  return userTags.some((tag) => WORKSHOP_VALIDATOR_KEYWORDS.some((kw) => matchesAllowedKeyword(tag, kw)));
}

/** Évalue le droit d'édition sur l'onglet actif d'InventoryManager (cloisonnement strict Logistique / Lutherie). */
export function canEditInventoryManagerTab(opts = {}) {
  const effectiveProfile = opts.profileData || {
    role: opts.role,
    isSystemAdmin: opts.isSystemAdmin,
    groupId: opts.groupId,
    hasAccessLogistique: opts.hasAccessLogistique,
    hasAccessLutherie: opts.hasAccessLutherie
  };
  const scope = INVENTORY_TAB_SCOPE_MAP[opts.activeTab] || INVENTORY_TAB_SCOPE_MAP.instruments;
  const ctx = { ...opts, profileData: effectiveProfile, targetGroupId: opts.groupId, tabId: scope.tabId };
  return scope.poleId === 'lutherie' ? canAccessLot6Lutherie(ctx) : canAccessLot6Logistics(ctx);
}
