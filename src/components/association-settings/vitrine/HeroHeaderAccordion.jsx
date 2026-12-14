import React from 'react';
import CordelAccordion from '../../CordelAccordion';
import { useTranslation } from '../../../hooks/useTranslation';
import HeroCtaConfigBlock from './HeroCtaConfigBlock';

/**
 * Accordéon 1 : En-tête & Accroche (Hero)
 * Gère le titre principal, la phrase d'accroche, le visuel/vidéo de couverture et le bouton CTA.
 */
export default function HeroHeaderAccordion({
  formData = {},
  handleChange,
  heroImageFile,
  setHeroImageFile,
  saving,
  defaultOpen = false
}) {
  const { t } = useTranslation();
  const publicTheme = formData.publicTheme || {};
  const isMaracatu = String(formData.universeId || formData.universe || '').toLowerCase() === 'maracatu';

  const handleThemeChange = (field, value) => {
    const updatedTheme = {
      ...publicTheme,
      [field]: value
    };
    if (field === 'publicCatchphrase') updatedTheme.heroCatchphrase = value;
    if (field === 'publicVideoLink') updatedTheme.videoUrl = value;
    handleChange('publicTheme', updatedTheme);
  };

  return (
    <CordelAccordion
      title={t('vitrine.admin.content.heroHeaderAccordion.enTeteAccrocheHero')}
      subtitle={t('vitrine.admin.content.heroHeaderAccordion.titrePhraseDAccrocheVisuel')}
      icon="🖼️"
      defaultOpen={defaultOpen}
      className="mb-3"
    >
      <div className="flex flex-col gap-4 text-left pt-1">
        {/* Titre principal du site */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>{t('vitrine.admin.content.heroHeaderAccordion.titrePrincipalDuSiteNom')}</span>
          </label>
          <input
            type="text"
            value={formData.nom || ''}
            onChange={(e) => handleChange('nom', e.target.value)}
            disabled={saving}
            placeholder={t(isMaracatu ? 'vitrine.admin.content.heroHeaderAccordion.exGroupName' : 'vitrine.admin.content.heroHeaderAccordion.exGroupNameNeutral')}
            className="text-xs font-bold px-3 py-2 border border-encre-noire/30 rounded bg-white"
          />
        </div>

        {/* Phrase d'accroche */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-encre-noire/80">
            {t('vitrine.admin.content.heroHeaderAccordion.phraseDAccrocheHeroSection')}
          </label>
          <input
            type="text"
            value={publicTheme.publicCatchphrase || publicTheme.heroCatchphrase || ''}
            onChange={(e) => handleThemeChange('publicCatchphrase', e.target.value)}
            disabled={saving}
            placeholder={t(isMaracatu ? 'vitrine.admin.content.heroHeaderAccordion.exLEnergiePercutanteEt' : 'vitrine.admin.content.heroHeaderAccordion.exCatchphraseNeutral')}
            className="text-xs font-medium px-3 py-2 border border-encre-noire/30 rounded bg-white"
          />
        </div>

        {/* Image de Couverture Hero */}
        <div className="flex flex-col gap-2 p-3 bg-cordel-bg-light border border-encre-noire/20 rounded-[4px_6px_3px_5px]">
          <label className="text-xs font-bold uppercase tracking-wider text-encre-noire/80">
            {t('vitrine.admin.content.heroHeaderAccordion.imageDeCouvertureHeroBanniere')}
          </label>
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            {setHeroImageFile && (
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setHeroImageFile(e.target.files[0]);
                  }
                }}
                disabled={saving}
                className="text-xs text-stone-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-bold file:bg-cordel-bg file:text-encre-noire hover:file:brightness-95 cursor-pointer"
              />
            )}
            {heroImageFile && (
              <span className="text-xs font-bold text-[var(--color-cordel-vert,#2d6a4f)] flex items-center gap-1">
                {t('vitrine.admin.content.heroHeaderAccordion.nouvelleImage')}
                {Math.round(heroImageFile.size / 1024)}{' '}
                {t('vitrine.admin.content.heroHeaderAccordion.ko')}
              </span>
            )}
          </div>
          <input
            type="url"
            value={publicTheme.publicHeroImage || ''}
            onChange={(e) => handleThemeChange('publicHeroImage', e.target.value)}
            disabled={saving}
            placeholder="https://example.com/cover.jpg"
            className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white"
          />

          <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-encre-noire/15">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-bold uppercase tracking-wider text-encre-noire/80">
                {t('vitrine.admin.content.heroHeaderAccordion.voileDAssombrissementSurL')}
              </label>
              <span className="text-[11px] font-black text-cordel-wood bg-cordel-bg px-2 py-0.5 rounded border border-encre-noire/20">
                {publicTheme.heroOverlayOpacity !== undefined ? publicTheme.heroOverlayOpacity : 25}%
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={publicTheme.heroOverlayOpacity !== undefined ? publicTheme.heroOverlayOpacity : 25}
                onChange={(e) => handleThemeChange('heroOverlayOpacity', Number(e.target.value))}
                disabled={saving}
                className="flex-1 accent-cordel-wood cursor-pointer"
              />
              <span className="text-[10px] text-stone-500 font-medium">
                {publicTheme.heroOverlayOpacity <= 15
                  ? t('vitrine.admin.content.heroHeaderAccordion.eclatant')
                  : publicTheme.heroOverlayOpacity <= 35
                    ? t('vitrine.admin.content.heroHeaderAccordion.equilibre')
                    : t('vitrine.admin.content.heroHeaderAccordion.sombre')}
              </span>
            </div>
          </div>
        </div>

        {/* Lien Vidéo Optionnelle */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-encre-noire/80">
            {t('vitrine.admin.content.heroHeaderAccordion.lienVideoYoutubeOuVimeo')}
          </label>
          <input
            type="url"
            value={publicTheme.publicVideoLink || publicTheme.videoUrl || ''}
            onChange={(e) => handleThemeChange('publicVideoLink', e.target.value)}
            disabled={saving}
            placeholder={t('vitrine.admin.content.heroHeaderAccordion.exHttpsWwwYoutubeCom')}
            className="text-xs font-mono px-3 py-2 border border-encre-noire/30 rounded bg-white"
          />
        </div>

        <HeroCtaConfigBlock
          publicTheme={publicTheme}
          handleThemeChange={handleThemeChange}
          saving={saving}
        />
      </div>
    </CordelAccordion>
  );
}
