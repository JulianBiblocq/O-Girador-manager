import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Construit les variables CSS sémantiques Cordel à partir du branding de l'association.
 */
export function buildLoginBrandingStyle(branding) {
  if (!branding?.colors) return {};
  return {
    '--cordel-bg': branding.colors.background,
    '--cordel-bg-light-color': branding.colors.background,
    '--color-cordel-bg-light': branding.colors.background,
    '--cordel-text': branding.colors.text,
    '--color-encre-noire': branding.colors.text,
    '--encre-noire': branding.colors.text,
    '--cordel-border': branding.colors.text,
    '--color-cordel-ocre': branding.colors.primary,
    '--cordel-ocre': branding.colors.primary,
    '--cordel-wood': branding.colors.primary,
    '--color-cordel-vert': branding.colors.secondary,
    '--cordel-vert': branding.colors.secondary
  };
}

/**
 * Bandeau d'erreur d'authentification non bloquant (remplace les alert() natifs).
 */
export function LoginErrorBanner({ message, onDismiss }) {
  const { t } = useTranslation();
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 p-3 rounded border-2 border-dashed border-[var(--color-cordel-rouge)] bg-[var(--color-cordel-rouge)]/10 text-left flex items-start justify-between gap-2"
    >
      <p className="text-xs font-bold text-[var(--color-cordel-rouge)] leading-snug">
        ⚠️ {message}
      </p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('lot9Ui.authCloseErrorAria')}
          className="text-xs font-black text-[var(--color-cordel-rouge)] hover:opacity-75 cursor-pointer shrink-0 px-1"
        >
          ✕
        </button>
      )}
    </div>
  );
}
