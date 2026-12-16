/**
 * Constantes partagées du « Guide de Mise en Route » côté client et Mode Démo :
 * liste fermée des 12 démarches suivies, filtrage pur et stockage local de visibilité.
 */

export const ALLOWED_SETUP_GUIDE_CHECK_IDS = Object.freeze([
  'carte-modules',
  'carte-vitrine',
  'id-legal',
  'id-signatures-rib',
  'id-agenda-lieux',
  'eleves-danse-pupitres',
  'eleves-profil-fields',
  'eleves-parcours-test',
  'media-cloud-drive',
  'media-emails-brevo',
  'perm-badges-create',
  'perm-matrix-test'
]);

const ALLOWED_SET = new Set(ALLOWED_SETUP_GUIDE_CHECK_IDS);

export const SETUP_GUIDE_CONFIG_SECTIONS = Object.freeze([
  'config-identity',
  'config-profile',
  'config-agenda',
  'config-badges',
  'config-security',
  'config-comms',
  'config-modules'
]);

/** Déduplique et filtre une liste d'identifiants sur la liste fermée des 12 démarches. */
export function sanitizeSetupGuideCheckedIds(rawList) {
  if (!Array.isArray(rawList)) return [];
  const uniqueIds = new Set();

  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const cleanId = item.trim();
    if (ALLOWED_SET.has(cleanId)) uniqueIds.add(cleanId);
    if (uniqueIds.size >= ALLOWED_SETUP_GUIDE_CHECK_IDS.length) break;
  }

  return Array.from(uniqueIds);
}

/** Construit la clé `localStorage` personnelle de masquage de la carte d'accueil du Guide. */
export function buildSetupGuideHiddenKey(groupId, uid) {
  return `admin_setup_guide_card_hidden_${groupId || 'default'}_${uid || 'anon'}`;
}

/** Lit l'état de masquage personnel de la carte d'accueil depuis `localStorage`. */
export function readSetupGuideHiddenFlag(storageKey) {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(storageKey) === 'true';
  } catch {
    return false;
  }
}
