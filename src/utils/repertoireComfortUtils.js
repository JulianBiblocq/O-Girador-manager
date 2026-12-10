/**
 * Normalisation des niveaux de confort du pupitre Répertoire,
 * alignés sur MonCarnetAisance et aisanceAutoSync.
 */

export const COMFORT_OPTIONS = [
  { key: 'decouverte', legacyNum: 1, icon: '🌱', labelKey: 'pedagogy.comfortDiscovery' },
  { key: 'pratique', legacyNum: 2, icon: '🌿', labelKey: 'pedagogy.comfortPractice' },
  { key: 'alaise', legacyNum: 3, icon: '🌳', labelKey: 'pedagogy.comfortComfortable' },
  { key: 'referent', legacyNum: 4, icon: '👑', labelKey: 'pedagogy.comfortReferent' }
];

const LEGACY_NUM_TO_COMFORT = {
  1: 'decouverte',
  2: 'pratique',
  3: 'alaise',
  4: 'referent'
};

/**
 * Convertit un niveau de confort historique (1..4) ou canonique en clé chaîne normalisée.
 *
 * @param {string|number|null|undefined} rawValue - Valeur stockée dans Firestore
 * @returns {'decouverte'|'pratique'|'alaise'|'referent'|null} Clé canonique ou null
 */
export function normalizeComfortLevel(rawValue) {
  if (
    rawValue === null ||
    rawValue === undefined ||
    rawValue === '' ||
    rawValue === 0 ||
    rawValue === '0'
  ) {
    return null;
  }

  if (typeof rawValue === 'number' || /^[1-4]$/.test(String(rawValue).trim())) {
    return LEGACY_NUM_TO_COMFORT[Number(rawValue)] || null;
  }

  const normalized = String(rawValue).trim().toLowerCase();
  const match = COMFORT_OPTIONS.find((opt) => opt.key === normalized);
  return match ? match.key : null;
}

/**
 * Retourne la définition complète (icône, libellé i18n, clé) d'un niveau de confort.
 *
 * @param {string|number|null|undefined} rawValue - Niveau brut
 * @returns {Object|null} Option de confort correspondante
 */
export function getComfortOption(rawValue) {
  const canonical = normalizeComfortLevel(rawValue);
  if (!canonical) return null;
  return COMFORT_OPTIONS.find((opt) => opt.key === canonical) || null;
}
