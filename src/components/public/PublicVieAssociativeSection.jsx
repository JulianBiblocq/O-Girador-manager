import React from 'react';
import PublicRichText from './PublicRichText';
import { useTranslation } from '../LanguageContext';
import { DEFAULT_VITRINE_TEXTS } from '../../constants/associationPublicThemeDefaults';
import { resolveVitrineText, resolveVitrineUniversePresets } from '../../utils/vitrineUniverseDefaults';

/**
 * Composant de la Section Publique "Vie Associative & Organisation" (Notre Quotidien).
 * Résout un texte de secours adapté à l'univers et à `hasAssociationDanceSection` si rien n'est saisi.
 */
export default function PublicVieAssociativeSection({ publicTheme }) {
  const { t, locale } = useTranslation();

  if (publicTheme?.afficherVieAssociative === false) {
    return null;
  }

  const universePresets = resolveVitrineUniversePresets(publicTheme, locale);
  const content = publicTheme?.texteVieAssociative?.trim()
    ? publicTheme.texteVieAssociative
    : universePresets.vieAssociative;
  const vitrineTexts = publicTheme?.vitrineTexts || {};
  const badgeVieAssociative = resolveVitrineText(
    vitrineTexts.badgeVieAssociative,
    DEFAULT_VITRINE_TEXTS.badgeVieAssociative,
    t('vitrine.public.defaultBadgeVieAssociative')
  );
  const titreVieAssociative = resolveVitrineText(
    vitrineTexts.titreVieAssociative,
    DEFAULT_VITRINE_TEXTS.titreVieAssociative,
    t('vitrine.public.defaultTitreVieAssociative')
  );

  return (
    <section
      id="vie-associative"
      className="py-16 sm:py-20 border-b border-stone-200/60 relative overflow-hidden transition-all duration-300 bg-[#F4ECD8]/90"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 md:px-8 flex flex-col gap-8">
        <div className="text-center flex flex-col items-center gap-3">
          <span
            className="text-xs font-bold uppercase tracking-widest px-4 py-1 rounded-full text-white shadow-xs flex items-center gap-2"
            style={{
              backgroundColor: 'var(--public-secondary, #15803D)',
              fontFamily: 'var(--public-font-heading, sans-serif)'
            }}
          >
            <span className="text-sm">🌿</span>
            <span>{badgeVieAssociative}</span>
          </span>

          <h2
            className="text-3xl sm:text-4xl font-extrabold tracking-tight uppercase"
            style={{
              fontFamily: 'var(--public-font-heading, sans-serif)',
              color: 'var(--public-primary, #8B2A1A)'
            }}
          >
            {titreVieAssociative}
          </h2>

          <div
            className="w-20 h-1 rounded-full"
            style={{ backgroundColor: 'var(--public-secondary, #15803D)' }}
          />
        </div>

        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border-2 border-stone-300/70 p-6 sm:p-10 shadow-md relative overflow-hidden">
          <PublicRichText
            content={content}
            className="text-base sm:text-lg text-stone-700 leading-relaxed max-w-4xl mx-auto font-medium"
            style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
          />
        </div>
      </div>
    </section>
  );
}
