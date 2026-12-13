/**
 * Utilitaires de contrôle d'accès granulaire intra-pôle pour la Trésorerie (`tresorerie`).
 * Garantit qu'un bénévole délégué uniquement sur un sous-onglet (ex: `frais-km` ou `cotisations`)
 * ne peut monter que ses sous-onglets autorisés et respecte l'étanchéité de `ca-finances` (`readOnly`).
 */

export const TREASURY_SUB_TABS = [
  'dashboard-finance',
  'cotisations',
  'events-finances',
  'operations-diverses',
  'frais-km',
  'reports-exports'
];

/**
 * Calcule la liste ordonnée des sous-onglets Trésorerie réellement autorisés pour l'utilisateur courant.
 *
 * @param {Object} params Contexte RBAC transmis depuis App.jsx
 * @returns {Array<string>} Liste des identifiants d'onglets autorisés
 */
export function resolveAllowedTreasuryTabs({
  readOnly = false,
  allowedTreasuryTabs = null,
  checkTabAccess = null,
  hasAccessTresorerie = undefined,
  role = ''
} = {}) {
  if (readOnly) {
    return ['dashboard-finance'];
  }

  if (Array.isArray(allowedTreasuryTabs)) {
    return TREASURY_SUB_TABS.filter((tabId) => allowedTreasuryTabs.includes(tabId));
  }

  if (typeof checkTabAccess === 'function') {
    return TREASURY_SUB_TABS.filter((tabId) => Boolean(checkTabAccess(tabId, 'tresorerie')));
  }

  const legacyFullAccess = hasAccessTresorerie !== undefined
    ? hasAccessTresorerie === true
    : (role === 'mestre' || role === 'tresorier' || role === 'admin' || role === 'bureau');

  return legacyFullAccess ? [...TREASURY_SUB_TABS] : [];
}

/**
 * Détermine l'onglet actif effectif en garantissant qu'il appartient strictement aux onglets autorisés.
 * Si l'onglet demandé est interdit, bascule automatiquement sur le premier onglet autorisé.
 *
 * @param {Object} params Onglet demandé et liste autorisée
 * @returns {string|null} Identifiant d'onglet autorisé ou null si aucun accès
 */
export function resolveEffectiveTreasuryTab({ requestedTab, allowedTabs = [], readOnly = false }) {
  if (readOnly) {
    return 'dashboard-finance';
  }
  if (!Array.isArray(allowedTabs) || allowedTabs.length === 0) {
    return null;
  }
  if (requestedTab && allowedTabs.includes(requestedTab)) {
    return requestedTab;
  }
  return allowedTabs[0];
}

/**
 * Résout la destination interne d'un deep-link ou d'une notification Trésorerie (`frais-km`,
 * `treasury`, `cotisations`, etc.) selon les droits exacts onglet par onglet.
 *
 * @param {Object} params Contexte de route et callbacks RBAC
 * @returns {Object} Destination `{ poleId, tabId, viewName, scrollToId?, searchParams }`
 */
export function resolveTreasuryNavigationTarget({
  segment,
  tabParam,
  searchParams,
  hasAccessTresorerie = true,
  canAccessTreasuryTab = null
}) {
  const isAllowed = (targetTab) => (
    typeof canAccessTreasuryTab === 'function' ? Boolean(canAccessTreasuryTab(targetTab)) : Boolean(hasAccessTresorerie)
  );

  if (segment === 'frais-km') {
    return isAllowed('frais-km')
      ? { poleId: 'tresorerie', tabId: 'frais-km', viewName: 'kilometric-reimbursement', searchParams }
      : { poleId: 'mon-espace', tabId: 'profil', viewName: 'profil', scrollToId: 'member-expense-section', searchParams };
  }

  const defaultTab = ['cotisations', 'cotisation', 'adhesions'].includes(segment)
    ? 'cotisations'
    : 'dashboard-finance';
  const targetTab = TREASURY_SUB_TABS.includes(tabParam) ? tabParam : defaultTab;

  if (isAllowed(targetTab)) {
    return { poleId: 'tresorerie', tabId: targetTab, viewName: 'treasury', searchParams };
  }
  return targetTab === 'frais-km'
    ? { poleId: 'mon-espace', tabId: 'profil', viewName: 'profil', scrollToId: 'member-expense-section', searchParams }
    : { poleId: 'mon-espace', tabId: 'cotisation', viewName: 'cotisation', searchParams };
}
