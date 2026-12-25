import React, { createContext, useContext, useEffect } from 'react';
import { usePublicTheme } from '../hooks/usePublicTheme';
import { useTranslation } from './LanguageContext';
import { isDemoMode } from '../demo/demoManager';
import { resolvePublicAssociationLocale } from '../utils/languageResolutionUtils';

// Contexte pour distribuer les réglages du thème public dans le sous-arbre React
const PublicThemeContext = createContext({
  publicTheme: null,
  loading: false,
  error: null
});

/**
 * Hook d'accès au contexte du thème public.
 */
export function usePublicThemeContext() {
  return useContext(PublicThemeContext);
}

/**
 * Composant Provider enveloppant les routes ou composants du site public (`Mostrador`).
 * Active le moteur d'injection CSS & Google Fonts, verrouille en mémoire la langue source
 * de l'association hors Mode Démo, lève `notranslate` pour la traduction navigateur
 * et restaure l'état d'Organizador au démontage.
 */
export default function PublicThemeProvider({
  groupId,
  themeOverride,
  assocData = null,
  children,
  className = ''
}) {
  const { publicTheme, loading, error } = usePublicTheme(groupId, themeOverride);
  const { locale, setForcedPublicLocale } = useTranslation();

  const sourceLang = publicTheme?.defaultLanguage
    || assocData?.defaultLanguage
    || assocData?.language
    || assocData?.locale
    || '';
  const sourceCurrency = publicTheme?.currency
    || assocData?.currency
    || assocData?.devise
    || '';

  useEffect(() => {
    if (isDemoMode()) {
      setForcedPublicLocale?.(null);
      return;
    }
    const urlSearch = typeof window !== 'undefined' ? (window.location?.search || '') : '';
    const resolvedAssocLang = resolvePublicAssociationLocale({
      urlSearch,
      assocData: { defaultLanguage: sourceLang, currency: sourceCurrency }
    });
    setForcedPublicLocale?.(resolvedAssocLang);
  }, [sourceLang, sourceCurrency, setForcedPublicLocale]);

  useEffect(() => () => {
    setForcedPublicLocale?.(null);
  }, [setForcedPublicLocale]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const htmlEl = document.documentElement;
    htmlEl.setAttribute('translate', 'yes');

    const removedMetas = Array.from(document.head.querySelectorAll('meta[name="google"]'))
      .filter((m) => String(m.getAttribute('content') || '').toLowerCase().includes('notranslate'));
    removedMetas.forEach((m) => m.parentNode?.removeChild(m));

    return () => {
      htmlEl.setAttribute('translate', 'no');
      if (!document.head.querySelector('meta[name="google"][content="notranslate"]')) {
        const meta = document.createElement('meta');
        meta.setAttribute('name', 'google');
        meta.setAttribute('content', 'notranslate');
        document.head.appendChild(meta);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = String(locale || 'fr').toLowerCase().startsWith('pt') ? 'pt-BR' : 'fr';
    }
  }, [locale]);

  return (
    <PublicThemeContext.Provider value={{ publicTheme, loading, error }}>
      <div
        data-public-theme="true"
        className={`public-site-container w-full min-h-screen transition-colors duration-300 ${className}`}
        style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
      >
        {children}
      </div>
    </PublicThemeContext.Provider>
  );
}
