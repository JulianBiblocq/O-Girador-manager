/**
 * Catalogue partagé des gabarits multi-photos Facebook (Studio Social & Porte-Voix).
 * Source unique pour les identifiants autorisés, le repli par tranche de photos
 * et le calcul du calque de débordement `+N`.
 */

const LAYOUT_CATALOG = {
  'cols-2': { id: 'cols-2', labelKey: 'studioSocial.fbLayoutCols2', maxVisible: 2 },
  'rows-2': { id: 'rows-2', labelKey: 'studioSocial.fbLayoutRows2', maxVisible: 2 },
  'left-1-2': { id: 'left-1-2', labelKey: 'studioSocial.fbLayoutLeft12', maxVisible: 3 },
  'top-1-2': { id: 'top-1-2', labelKey: 'studioSocial.fbLayoutTop12', maxVisible: 3 },
  'cols-3': { id: 'cols-3', labelKey: 'studioSocial.fbLayoutCols3', maxVisible: 3 },
  'grid-2x2': { id: 'grid-2x2', labelKey: 'studioSocial.fbLayoutGrid2x2', maxVisible: 4 },
  'top-1-3': { id: 'top-1-3', labelKey: 'studioSocial.fbLayoutTop13', maxVisible: 4 },
  'left-1-3': { id: 'left-1-3', labelKey: 'studioSocial.fbLayoutLeft13', maxVisible: 4 },
  'classic-2-3': { id: 'classic-2-3', labelKey: 'studioSocial.fbLayoutClassic23', maxVisible: 5 }
};

export const ALLOWED_FACEBOOK_LAYOUT_IDS = Object.keys(LAYOUT_CATALOG);

const LAYOUT_IDS_BY_BUCKET = {
  2: ['cols-2', 'rows-2'],
  3: ['left-1-2', 'top-1-2', 'cols-3'],
  4: ['grid-2x2', 'top-1-3', 'left-1-3'],
  5: ['classic-2-3', 'grid-2x2', 'top-1-3', 'left-1-3']
};

/** Valide un identifiant de gabarit Facebook contre la liste blanche autorisée. */
export function sanitizeFacebookLayout(raw) {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  return ALLOWED_FACEBOOK_LAYOUT_IDS.includes(clean) ? clean : null;
}

/** Retourne les gabarits disponibles pour un nombre donné de photos. */
export function getAvailableFacebookLayouts(count = 0) {
  const total = Number(count) || 0;
  if (total < 2) return [];
  const bucketKey = total >= 5 ? 5 : total;
  const ids = LAYOUT_IDS_BY_BUCKET[bucketKey] || [];
  return ids.map((id) => ({ ...LAYOUT_CATALOG[id] }));
}

/** Résout le gabarit effectif pour `count` photos avec repli automatique sur le défaut. */
export function resolveFacebookLayout(count = 0, preferredLayout = null) {
  const total = Number(count) || 0;
  if (total <= 1) return 'single';
  const available = getAvailableFacebookLayouts(total);
  const cleanPreferred = sanitizeFacebookLayout(preferredLayout);
  if (cleanPreferred && available.some((item) => item.id === cleanPreferred)) {
    return cleanPreferred;
  }
  return available[0].id;
}

/** Retourne les métadonnées (`id`, `labelKey`, `maxVisible`) du gabarit résolu. */
export function getFacebookLayoutMeta(count = 0, preferredLayout = null) {
  const resolvedId = resolveFacebookLayout(count, preferredLayout);
  if (resolvedId === 'single') {
    return { id: 'single', labelKey: '', maxVisible: 1 };
  }
  return { ...LAYOUT_CATALOG[resolvedId] };
}

/**
 * Calcule le compteur `+N` affiché sur la dernière case visible.
 * Retourne `0` tant que toutes les photos tiennent dans le gabarit (`count <= maxVisible`).
 */
export function getFacebookOverflowCount(count = 0, preferredLayout = null) {
  const total = Number(count) || 0;
  if (total <= 1) return 0;
  const { maxVisible } = getFacebookLayoutMeta(total, preferredLayout);
  if (total <= maxVisible) return 0;
  return total - (maxVisible - 1);
}
