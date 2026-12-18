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

/**
 * Widget de démonstration et de validation du Moteur de Thème Public.
 */
export function PublicThemeDemoWidget() {
  const { publicTheme, loading } = usePublicThemeContext();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="p-6 text-center text-xs uppercase font-bold tracking-widest opacity-60">
        ⏳ {t('vitrine.public.themeDemoLoading')}
      </div>
    );
  }

  return (
    <div className="p-8 max-w-2xl mx-auto my-6 rounded-xl border border-gray-200 bg-white shadow-lg flex flex-col gap-6 text-left">
      <div className="border-b pb-4">
        <span
          className="text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded text-white inline-block mb-2"
          style={{ backgroundColor: 'var(--public-secondary)' }}
        >
          {t('vitrine.public.themeDemoBadge')}
        </span>
        <h1
          className="text-3xl font-extrabold"
          style={{
            fontFamily: 'var(--public-font-heading)',
            color: 'var(--public-primary)'
          }}
        >
          {t('vitrine.public.themeDemoTitle')}
        </h1>
      </div>

      <p className="text-base leading-relaxed text-gray-700" style={{ fontFamily: 'var(--public-font-body)' }}>
        {t('vitrine.public.themeDemoDescription', {
          headingFont: publicTheme?.headingFont || '',
          primaryColor: publicTheme?.primaryColor || '',
          bodyFont: publicTheme?.bodyFont || ''
        })}
      </p>

      <div className="flex flex-wrap gap-4 pt-2">
        <button
          type="button"
          className="px-6 py-3 text-sm font-bold uppercase tracking-wider text-white rounded-lg shadow transition-transform active:scale-95 cursor-pointer"
          style={{
            backgroundColor: 'var(--public-primary)',
            fontFamily: 'var(--public-font-heading)'
          }}
        >
          {t('vitrine.public.themeDemoPrimaryBtn')}
        </button>

        <button
          type="button"
          className="px-6 py-3 text-sm font-bold uppercase tracking-wider text-white rounded-lg shadow transition-transform active:scale-95 cursor-pointer"
          style={{
            backgroundColor: 'var(--public-secondary)',
            fontFamily: 'var(--public-font-heading)'
          }}
        >
          {t('vitrine.public.themeDemoSecondaryBtn')}
        </button>
      </div>

      <div className="mt-4 p-4 rounded bg-gray-900 text-green-400 font-mono text-xs flex flex-col gap-1">
        <div className="text-gray-400 font-bold mb-1">{`// ${t('vitrine.public.themeDemoInspectorTitle')}`}</div>
        <div>{`--public-primary: ${publicTheme?.primaryColor};`}</div>
        <div>{`--public-secondary: ${publicTheme?.secondaryColor};`}</div>
        <div>{`--public-font-heading: '${publicTheme?.headingFont}', sans-serif;`}</div>
        <div>{`--public-font-body: '${publicTheme?.bodyFont}', sans-serif;`}</div>
      </div>
    </div>
  );
}
