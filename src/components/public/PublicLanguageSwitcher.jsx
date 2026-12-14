import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Sélecteur de langue bilingue (`FR` | `PT-BR`) dédié aux visiteurs publics anonymes de `Mostrador`.
 */
export default function PublicLanguageSwitcher({ className = '' }) {
  const { locale, setLocale, t } = useTranslation();
  const isPt = String(locale || 'fr').toLowerCase().startsWith('pt');

  return (
    <div
      role="group"
      translate="no"
      aria-label={t('vitrine.public.languageSelectorLabel')}
      className={`notranslate inline-flex items-center rounded-md border border-stone-300 bg-white/90 p-0.5 text-[11px] font-extrabold shadow-2xs shrink-0 ${className}`}
    >
      <button
        type="button"
        onClick={() => setLocale('fr')}
        aria-pressed={!isPt}
        className={`px-2 py-1 rounded transition-colors cursor-pointer ${
          !isPt
            ? 'bg-[var(--public-primary,#8B2A1A)] text-white'
            : 'text-stone-700 hover:bg-stone-100'
        }`}
      >
        FR
      </button>
      <button
        type="button"
        onClick={() => setLocale('pt')}
        aria-pressed={isPt}
        className={`px-2 py-1 rounded transition-colors cursor-pointer ${
          isPt
            ? 'bg-[var(--public-primary,#8B2A1A)] text-white'
            : 'text-stone-700 hover:bg-stone-100'
        }`}
      >
        PT
      </button>
    </div>
  );
}
