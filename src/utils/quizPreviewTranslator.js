/**
 * Fabrique un traducteur autonome pour une langue cible ('fr' | 'pt') (< 45 lignes utiles).
 * Permet à l'Inspecteur de questions Mestre d'afficher un aperçu fidèle FR ou PT-BR en 1 clic.
 */
import { fr } from '../locales/fr.js';
import { pt } from '../locales/pt.js';

const DICTS = { fr, pt };

function resolvePath(dict, keys) {
  let cur = dict;
  for (const key of keys) {
    if (cur && cur[key] !== undefined) cur = cur[key];
    else return undefined;
  }
  return cur;
}

export function createScopedTranslator(targetLocale = 'fr') {
  const dict = DICTS[targetLocale === 'pt' ? 'pt' : 'fr'] || fr;
  return (path, fallbackOrParams, maybeParams) => {
    const fallbackStr = typeof fallbackOrParams === 'string' ? fallbackOrParams : undefined;
    const interpParams = maybeParams !== undefined && maybeParams !== null
      ? maybeParams
      : (fallbackStr === undefined ? fallbackOrParams : undefined);

    const keys = String(path || '').split('.');
    let value = resolvePath(dict, keys);
    if (value === undefined) value = resolvePath(fr, keys);
    if (value === undefined && fallbackStr && fallbackStr.trim().length > 0) value = fallbackStr;

    if (typeof value === 'string' && interpParams !== undefined && interpParams !== null) {
      if (typeof interpParams === 'object') {
        Object.keys(interpParams).forEach((paramKey) => {
          const replacement = interpParams[paramKey];
          if (replacement !== undefined && replacement !== null) {
            value = value.replace(new RegExp(`\\{\\{?${paramKey}\\}\\}?`, 'g'), String(replacement));
          }
        });
      } else {
        value = value.replace(/\{\{?(day|0)\}\}?/g, String(interpParams));
      }
    }
    return value;
  };
}
