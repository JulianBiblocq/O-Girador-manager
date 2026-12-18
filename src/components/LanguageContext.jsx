import React, { useState, useEffect, useCallback, useRef } from 'react';
import { fr } from '../locales/fr';
import { pt } from '../locales/pt';
import { LanguageContext } from '../context/languageContext';
import {
  normalizeSupportedLanguage,
  resolveEffectiveLanguage
} from '../utils/languageResolutionUtils';

const translations = { fr, pt };

/**
 * Fournisseur de langue bilingue (`fr` | `pt`).
 * Applique `defaultLanguage` de l'association uniquement en repli si ni `?lang=` ni choix
 * explicite dans `localStorage` ne sont présents.
 */
export function LanguageProvider({ children }) {
  const initialResolution = resolveEffectiveLanguage({
    urlSearch: typeof window !== 'undefined' ? (window.location?.search || '') : '',
    storedLanguage: (() => {
      try {
        return typeof localStorage !== 'undefined' ? localStorage.getItem('preferredLanguage') : null;
      } catch {
        return null;
      }
    })(),
    browserLanguage: typeof navigator !== 'undefined' ? (navigator.language || '') : ''
  });

  const [userLocale, setLocaleState] = useState(initialResolution.locale);
  const [forcedPublicLocale, setForcedPublicLocaleState] = useState(null);
  const hasExplicitChoiceRef = useRef(initialResolution.hasExplicitPreference);
  const effectiveLocale = forcedPublicLocale || userLocale;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = effectiveLocale === 'pt' ? 'pt-BR' : 'fr';
    }
  }, [effectiveLocale]);

  /**
   * Surcharge temporaire en mémoire pour les vitrines publiques `Mostrador` :
   * n'écrit jamais dans `localStorage` et restaure la langue utilisateur dès passage à `null`.
   */
  const setForcedPublicLocale = useCallback((rawLang) => {
    setForcedPublicLocaleState(rawLang ? normalizeSupportedLanguage(rawLang) : null);
  }, []);

  const setLocale = useCallback((nextOrUpdater) => {
    hasExplicitChoiceRef.current = true;
    setLocaleState((prev) => {
      const rawNext = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      const clean = normalizeSupportedLanguage(rawNext) || 'fr';
      try {
        localStorage.setItem('preferredLanguage', clean);
      } catch {
        // Ignorer l'indisponibilité de localStorage
      }
      return clean;
    });
  }, []);

  const toggleLanguage = useCallback(() => {
    setLocale((prev) => (prev === 'fr' ? 'pt' : 'fr'));
  }, [setLocale]);

  /**
   * Applique la langue par défaut de l'association uniquement en repli
   * (aucun `?lang=` dans l'URL et aucun choix utilisateur explicite dans `localStorage`).
   */
  const applyAssociationDefaultLanguage = useCallback((rawDefaultLang) => {
    const normalized = normalizeSupportedLanguage(rawDefaultLang);
    if (!normalized || hasExplicitChoiceRef.current) return;
    const urlSearch = typeof window !== 'undefined' ? (window.location?.search || '') : '';
    let storedLanguage = null;
    try {
      storedLanguage = typeof localStorage !== 'undefined' ? localStorage.getItem('preferredLanguage') : null;
    } catch {
      storedLanguage = null;
    }
    const resolved = resolveEffectiveLanguage({
      urlSearch,
      storedLanguage,
      associationDefaultLanguage: normalized
    });
    if (!resolved.hasExplicitPreference && resolved.source === 'association') {
      setLocaleState(resolved.locale);
    }
  }, []);

  const t = (path, fallbackOrParams, maybeParams) => {
    const fallbackStr = typeof fallbackOrParams === 'string' ? fallbackOrParams : undefined;
    const interpParams =
      maybeParams !== undefined && maybeParams !== null
        ? maybeParams
        : fallbackStr === undefined
          ? fallbackOrParams
          : undefined;

    const keys = path.split('.');
    let value = translations[effectiveLocale];
    for (const key of keys) {
      if (value && value[key] !== undefined) {
        value = value[key];
      } else {
        let fallbackValue = translations.fr;
        for (const fKey of keys) {
          if (fallbackValue && fallbackValue[fKey] !== undefined) {
            fallbackValue = fallbackValue[fKey];
          } else {
            fallbackValue = fallbackStr && fallbackStr.trim().length > 0 ? fallbackStr : undefined;
            break;
          }
        }
        value = fallbackValue;
        break;
      }
    }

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

  return (
    <LanguageContext.Provider
      value={{
        locale: effectiveLocale,
        setLocale,
        toggleLanguage,
        applyAssociationDefaultLanguage,
        forcedPublicLocale,
        setForcedPublicLocale,
        t
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

// Ré-exportation pour compatibilité ascendante totale
export { useTranslation } from '../hooks/useTranslation';
