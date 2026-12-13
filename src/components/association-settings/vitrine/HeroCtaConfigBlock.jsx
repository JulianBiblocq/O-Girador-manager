import React from 'react';
import { useTranslation } from '../../../hooks/useTranslation';

/**
 * Bloc de configuration du bouton d'action principal (Hero CTA) de la vitrine `Mostrador`.
 * Extrait de `HeroHeaderAccordion.jsx` pour garantir un maintien large sous 220 lignes utiles.
 */
export default function HeroCtaConfigBlock({ publicTheme = {}, handleThemeChange, saving = false }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3 p-3 bg-cordel-bg-light border border-encre-noire/20 rounded-[4px_6px_3px_5px]">
      <label className="text-xs font-bold uppercase tracking-wider text-cordel-wood flex items-center justify-between border-b border-dashed border-stone-300 pb-1.5">
        <span>{t('vitrine.admin.content.heroHeaderAccordion.boutonDActionPrincipalHero')}</span>
        <span className="text-[10px] text-stone-500 font-normal">
          {t('vitrine.admin.content.heroHeaderAccordion.hautDeLaVitrine')}
        </span>
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase text-stone-700">
            {t('vitrine.admin.content.heroHeaderAccordion.texteDuBoutonCta')}
          </label>
          <input
            type="text"
            value={publicTheme.heroCtaText !== undefined ? publicTheme.heroCtaText : t('vitrine.public.defaultHeroCtaText')}
            onChange={(e) => handleThemeChange('heroCtaText', e.target.value)}
            disabled={saving}
            placeholder={t('vitrine.admin.content.heroHeaderAccordion.exNousRejoindreProchainesDates')}
            className="text-xs px-2.5 py-1.5 border border-stone-300 rounded bg-white font-bold"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase text-stone-700">
            {t('vitrine.admin.content.heroHeaderAccordion.iconeEmoji')}
          </label>
          <input
            type="text"
            value={publicTheme.heroCtaIcon !== undefined ? publicTheme.heroCtaIcon : '📅'}
            onChange={(e) => handleThemeChange('heroCtaIcon', e.target.value)}
            disabled={saving}
            placeholder="📅"
            className="text-xs px-2.5 py-1.5 border border-stone-300 rounded bg-white text-center font-bold"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
        <div className="sm:col-span-2 flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase text-stone-700">
            {t('vitrine.admin.content.heroHeaderAccordion.lienRedirection')}
          </label>
          <input
            type="text"
            value={publicTheme.heroCtaLink !== undefined ? publicTheme.heroCtaLink : '#agenda'}
            onChange={(e) => handleThemeChange('heroCtaLink', e.target.value)}
            disabled={saving}
            placeholder={t('vitrine.admin.content.heroHeaderAccordion.exAgendaRecrutementMailto')}
            className="text-xs px-2.5 py-1.5 border border-stone-300 rounded bg-white font-mono"
          />
        </div>

        <div className="flex items-center gap-2 pt-3 sm:pt-4">
          <input
            type="checkbox"
            id="showHeroCtaIcon"
            checked={publicTheme.showHeroCtaIcon !== false}
            onChange={(e) => handleThemeChange('showHeroCtaIcon', e.target.checked)}
            disabled={saving}
            className="w-4 h-4 cursor-pointer accent-[var(--color-cordel-vert,#2d6a4f)]"
          />
          <label htmlFor="showHeroCtaIcon" className="text-xs font-bold text-stone-800 cursor-pointer select-none">
            {t('vitrine.admin.content.heroHeaderAccordion.afficherLIcone')}
          </label>
        </div>
      </div>
    </div>
  );
}
