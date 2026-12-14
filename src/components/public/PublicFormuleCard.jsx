import React from 'react';
import PublicRichText from './PublicRichText';
import { useTranslation } from '../LanguageContext';
import { resolvePublicFormuleTarifLabel } from '../../utils/vitrineUniverseDefaults';
import { resolveLocalizedField } from '../../utils/publicLocalizedTextHelper';

/**
 * Carte individuelle d'une formule/modalité d'adhésion sur la vitrine publique (`Mostrador`).
 * Supporte les variantes localisées `*Pt` (Mode Démo ou associations bilingues) en lecture anonyme.
 */
export default function PublicFormuleCard({ formule, currency = 'EUR', onSelect }) {
  const { t, locale } = useTranslation();
  if (!formule) return null;

  const bgImg = formule.backgroundImageUrl || formule.imageUrl;
  const hasBgImage = Boolean(bgImg);
  const fTitle = resolveLocalizedField(formule, 'titre', locale);
  const fDesc = resolveLocalizedField(formule, 'description', locale);
  const fAvantages = resolveLocalizedField(formule, 'avantages', locale);
  const cardButtonText = resolveLocalizedField(formule, 'boutonText', locale) || t('vitrine.public.learnMore');
  const formattedTarif = resolvePublicFormuleTarifLabel(
    resolveLocalizedField(formule, 'tarif', locale),
    { currency, locale }
  );

  return (
    <div
      className={`rounded-2xl border-2 p-6 sm:p-7 shadow-md hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-6 relative overflow-hidden ${
        hasBgImage ? 'border-stone-400/30 bg-stone-900 text-white' : 'bg-white/95 border-stone-200 text-stone-900'
      }`}
    >
      {hasBgImage && (
        <div
          className="absolute inset-0 bg-cover bg-center transition-transform duration-700 hover:scale-105"
          style={{ backgroundImage: `url(${bgImg})` }}
        />
      )}
      {hasBgImage && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] pointer-events-none z-0" />
      )}

      <div className="flex flex-col gap-4 relative z-10">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl shadow-xs shrink-0 ${
              hasBgImage ? 'bg-white/20 backdrop-blur-md text-white border border-white/30' : 'bg-stone-100 text-stone-800'
            }`}
          >
            {formule.icone || '🥁'}
          </div>
          <div className="flex flex-col text-left">
            <h3
              className={`text-lg font-bold leading-snug ${hasBgImage ? 'text-white drop-shadow-sm' : ''}`}
              style={{
                fontFamily: 'var(--public-font-heading, sans-serif)',
                color: hasBgImage ? '#FFFFFF' : 'var(--public-primary, #8B2A1A)'
              }}
            >
              {fTitle}
            </h3>
            {formattedTarif && (
              <span className={`text-xs font-bold uppercase tracking-wider ${hasBgImage ? 'text-amber-300' : 'text-stone-500'}`}>
                {formattedTarif}
              </span>
            )}
          </div>
        </div>

        {fDesc && (
          <div className={`text-xs sm:text-sm leading-relaxed font-medium text-left border-t border-dashed pt-3 ${
            hasBgImage ? 'text-stone-200 border-white/20' : 'text-stone-600 border-stone-200'
          }`}>
            <PublicRichText
              content={fDesc}
              className={hasBgImage ? '[&_strong]:text-white [&_b]:text-white [&_a]:text-amber-300 [&_li::marker]:text-emerald-400' : ''}
            />
          </div>
        )}

        {Array.isArray(fAvantages) && fAvantages.length > 0 && (
          <ul className="flex flex-col gap-2 text-left pt-2">
            {fAvantages.map((avantage, aIdx) => (
              <li key={aIdx} className={`text-xs font-medium flex items-start gap-2 ${hasBgImage ? 'text-stone-100' : 'text-stone-700'}`}>
                <span className={`font-bold text-sm shrink-0 ${hasBgImage ? 'text-emerald-400' : 'text-emerald-700'}`}>✓</span>
                <span>{avantage}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={`pt-4 border-t relative z-10 ${hasBgImage ? 'border-white/20' : 'border-stone-100'}`}>
        <button
          type="button"
          onClick={() => onSelect && onSelect(formule)}
          className={`w-full py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-lg transition-all duration-200 flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
            hasBgImage
              ? 'bg-white text-stone-900 hover:bg-amber-400 hover:text-stone-950 font-extrabold'
              : 'bg-stone-100 text-stone-800 hover:bg-[var(--public-primary,#8B2A1A)] hover:text-white'
          }`}
          style={{ fontFamily: 'var(--public-font-heading, sans-serif)' }}
        >
          <span>🔍 {cardButtonText}</span>
        </button>
      </div>
    </div>
  );
}
