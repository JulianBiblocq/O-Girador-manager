/**
 * Résolution déterministe de la langue d'interface (`fr` | `pt`) selon la hiérarchie stricte :
 * 1. Paramètre d'URL `?lang=` (priorité maximale)
 * 2. Choix explicite de l'utilisateur dans `localStorage` (`preferredLanguage`)
 * 3. Langue par défaut configurée sur l'association (`defaultLanguage`) — repli uniquement
 * 4. Langue du navigateur (`navigator.language`)
 * 5. Français (`'fr'`)
 */

/** Normalise une valeur de langue vers `'fr'`, `'pt'` ou `null`. */
export function normalizeSupportedLanguage(rawLang) {
  const clean = String(rawLang || '').trim().toLowerCase();
  if (clean.startsWith('pt')) return 'pt';
  if (clean.startsWith('fr')) return 'fr';
  return null;
}

/** Extrait la langue demandée dans une chaîne de requête URL (`?lang=pt` ou `?lang=fr`). */
export function extractUrlLanguage(urlSearch = '') {
  if (!urlSearch) return null;
  try {
    const params = new URLSearchParams(urlSearch);
    return normalizeSupportedLanguage(params.get('lang'));
  } catch {
    return null;
  }
}

/**
 * Résout la langue effective et indique si la sélection provient d'un choix explicite
 * (`url` ou `storage`) qui ne doit jamais être écrasé par `associationDefaultLanguage`.
 */
export function resolveEffectiveLanguage({
  urlSearch = '',
  storedLanguage = null,
  associationDefaultLanguage = null,
  browserLanguage = ''
} = {}) {
  const fromUrl = extractUrlLanguage(urlSearch);
  if (fromUrl) {
    return { locale: fromUrl, source: 'url', hasExplicitPreference: true };
  }

  const fromStorage = normalizeSupportedLanguage(storedLanguage);
  if (fromStorage) {
    return { locale: fromStorage, source: 'storage', hasExplicitPreference: true };
  }

  const fromAssociation = normalizeSupportedLanguage(associationDefaultLanguage);
  if (fromAssociation) {
    return { locale: fromAssociation, source: 'association', hasExplicitPreference: false };
  }

  const fromBrowser = normalizeSupportedLanguage(browserLanguage);
  if (fromBrowser) {
    return { locale: fromBrowser, source: 'browser', hasExplicitPreference: false };
  }

  return { locale: 'fr', source: 'fallback', hasExplicitPreference: false };
}

/**
 * Résout la langue source homogène d'une vitrine publique `Mostrador` (hors Mode Démo) :
 * 1. Paramètre d'URL `?lang=` explicite
 * 2. Langue de l'association (`defaultLanguage` / `language` / `locale`)
 * 3. Devise brésilienne (`BRL` ➔ `'pt'`)
 * 4. Français (`'fr'`)
 * Ignore volontairement `localStorage` et `navigator.language` afin que la page reste
 * 100 % monolingue pour la traduction automatique du navigateur.
 */
export function resolvePublicAssociationLocale({ urlSearch = '', assocData = null } = {}) {
  const fromUrl = extractUrlLanguage(urlSearch);
  if (fromUrl) return fromUrl;

  const fromAssoc = normalizeSupportedLanguage(
    assocData?.defaultLanguage || assocData?.language || assocData?.locale
  );
  if (fromAssoc) return fromAssoc;

  const currency = String(assocData?.currency || assocData?.devise || '').trim().toUpperCase();
  if (currency === 'BRL') return 'pt';

  return 'fr';
}
