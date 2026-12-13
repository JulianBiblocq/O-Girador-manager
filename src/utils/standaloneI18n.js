/**
 * Résolution bilingue autonome (`fr` / `pt`) destinée aux services JS purs
 * (hors composants React, sans accès au hook `useTranslation`).
 */

import { fr } from '../locales/fr.js';
import { pt } from '../locales/pt.js';

const DICTS = { fr, pt };

/**
 * Résout la langue active (`'fr'` ou `'pt'`) depuis un paramètre explicite,
 * `localStorage.preferredLanguage` ou `navigator.language`.
 *
 * @param {string|null|undefined} explicitLocale Langue forcée optionnelle
 * @returns {'fr'|'pt'}
 */
export function resolveActiveLocale(explicitLocale = null) {
  if (typeof explicitLocale === 'string' && explicitLocale.trim()) {
    return explicitLocale.trim().toLowerCase().startsWith('pt') ? 'pt' : 'fr';
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('preferredLanguage');
      if (saved === 'pt' || saved === 'fr') return saved;
    }
  } catch {
    // Stockage local indisponible
  }
  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    if (navigator.language.toLowerCase().startsWith('pt')) return 'pt';
  }
  return 'fr';
}

/**
 * Retourne la balise BCP-47 (`'pt-BR'` ou `'fr-FR'`) correspondant à la langue active.
 *
 * @param {string|null|undefined} explicitLocale Langue optionnelle
 * @returns {'fr-FR'|'pt-BR'}
 */
export function resolveIntlLocale(explicitLocale = null) {
  return resolveActiveLocale(explicitLocale) === 'pt' ? 'pt-BR' : 'fr-FR';
}

/**
 * Recherche une clé de traduction pointée (ex. `'commsUi.budgetApprovalTitle'`)
 * avec interpolation `{param}` / `{{param}}` et repli vers le français.
 *
 * @param {string} keyPath Chemin de clé dans `fr.js` / `pt.js`
 * @param {Object|null} [params=null] Variables d'interpolation
 * @param {string|null} [explicitLocale=null] Langue forcée optionnelle
 * @returns {string}
 */
export function translateStandalone(keyPath, params = null, explicitLocale = null) {
  const lang = resolveActiveLocale(explicitLocale);
  const lookup = (dict) =>
    String(keyPath || '')
      .split('.')
      .reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), dict);

  let value = lookup(DICTS[lang]);
  if (value === undefined) value = lookup(DICTS.fr);
  if (typeof value !== 'string') return String(keyPath || '');

  if (params && typeof params === 'object') {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) {
        value = value.replace(new RegExp(`\\{\\{?${k}\\}\\}?`, 'g'), String(v));
      }
    }
  }
  return value;
}
