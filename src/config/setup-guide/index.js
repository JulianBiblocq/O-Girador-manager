/**
 * Point d'entrée centralisé du « Guide de Mise en Route » (5 sous-onglets bilingues)
 * et bus d'événements global d'ouverture du Guide et de l'Assistant rapide.
 */

import { setupGuideTab1Carte } from './setupGuideTab1Carte.js';
import { setupGuideTab2Identite } from './setupGuideTab2Identite.js';
import { setupGuideTab3Eleves } from './setupGuideTab3Eleves.js';
import { setupGuideTab4MediasMails } from './setupGuideTab4MediasMails.js';
import { setupGuideTab5Permissions } from './setupGuideTab5Permissions.js';

export {
  ALLOWED_SETUP_GUIDE_CHECK_IDS,
  SETUP_GUIDE_CONFIG_SECTIONS,
  sanitizeSetupGuideCheckedIds,
  buildSetupGuideHiddenKey,
  readSetupGuideHiddenFlag
} from './setupGuideConstants.js';

export const OPEN_ADMIN_SETUP_GUIDE_EVENT = 'og-open-admin-setup-guide';
export const OPEN_ONBOARDING_WIZARD_EVENT = 'og-open-onboarding-wizard';

export const SETUP_GUIDE_TABS = Object.freeze([
  setupGuideTab1Carte,
  setupGuideTab2Identite,
  setupGuideTab3Eleves,
  setupGuideTab4MediasMails,
  setupGuideTab5Permissions
]);

/** Ouvre la modale du Guide de mise en route sur le sous-onglet demandé. */
export function openAdminSetupGuide(initialTabId = 'carte') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OPEN_ADMIN_SETUP_GUIDE_EVENT, {
      detail: { tabId: initialTabId || 'carte' }
    })
  );
}

/** Déclenche l'ouverture globale de l'Assistant de démarrage rapide (4 étapes). */
export function openOnboardingWizardGlobal() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_ONBOARDING_WIZARD_EVENT));
}
