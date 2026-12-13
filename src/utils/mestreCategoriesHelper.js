/**
 * Constantes et helpers de persistance pour `MestreCustomCategories.jsx` (Lot 7.2).
 * Permet de respecter le Mode Cliquet tout en routant la sauvegarde et la migration via `manageMestriaPedagogy`.
 */

import { saveCustomCategories, migrateMemberCategories } from '../services/mestriaPedagogyService.js';

export const CORDEL_COLOR_PRESETS = [
  { labelKey: 'mestriaUi.colorTerracotta', color: '#8b2a1a' },
  { labelKey: 'mestriaUi.colorCordelGreen', color: '#2d6a4f' },
  { labelKey: 'mestriaUi.colorAmberOchre', color: '#c05621' },
  { labelKey: 'mestriaUi.colorStrawYellow', color: '#d99f4d' },
  { labelKey: 'mestriaUi.colorMidnightBlue', color: '#1e3a8a' },
  { labelKey: 'mestriaUi.colorDeepPurple', color: '#581c87' },
  { labelKey: 'mestriaUi.colorSage', color: '#52796f' },
  { labelKey: 'mestriaUi.colorSlate', color: '#475569' }
];

/** Normalise la liste des catégories personnalisées en objets `{ id, name, color }`. */
export function normalizeCustomCategoryEntries(rawList = [], fallbackList = []) {
  const source = Array.isArray(rawList) && rawList.length > 0 ? rawList : fallbackList;
  return source.map((cat, idx) => (
    typeof cat === 'string'
      ? { id: `cat_${idx}_${cat.toLowerCase()}`, name: cat, color: idx === 0 ? '#2d6a4f' : '#8b2a1a' }
      : cat
  ));
}

/** Enregistre la liste de catégories via la callable `manageMestriaPedagogy`. */
export async function persistMestreCustomCategories(groupId, categories) {
  if (!groupId) return null;
  return saveCustomCategories({ groupId, customCategories: categories });
}

/** Synchronise les libellés de catégories sur les fiches membres du groupe via la callable. */
export async function syncMestreMemberCategories(groupId, categories, renameMap = null) {
  if (!groupId) return { count: 0 };
  return migrateMemberCategories({ groupId, categories, renameMap });
}

/** Formate le message de retour après synchronisation globale des catégories membres. */
export function formatCategorySyncFeedback(count, catDebutant, catConfirme, t = null) {
  if (typeof t === 'function') {
    return count > 0
      ? t('mestriaUi.catSyncSuccessCount', { count, catDebutant, catConfirme })
      : t('mestriaUi.catSyncAlreadyAligned');
  }
  return count > 0 ? `${count} (${catDebutant} / ${catConfirme})` : '0';
}

/** Formate le message de retour après renommage rétroactif d'une catégorie. */
export function formatCategoryRenameFeedback(count, newName, t = null) {
  if (typeof t === 'function') {
    return count > 0
      ? t('mestriaUi.catRenameSuccessCount', { count, newName })
      : t('mestriaUi.catRenameSuccessNoMembers', { newName });
  }
  return `${newName} (${count})`;
}
