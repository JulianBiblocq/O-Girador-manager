import React from 'react';
import { useTranslation } from '../../LanguageContext';
import { resolveCultureThemeKey, isNationsMestresCategory } from '../varal/varalCultureThemes';
import DocumentFormCultureChaptersAndDance from './DocumentFormCultureChaptersAndDance';

const ORIXA_STAMP_OPTIONS = [
  { value: 'axe-oxala', label: 'Oxalá' },
  { value: 'axe-yemanja', label: 'Yemanjá' },
  { value: 'axe-oxum', label: 'Oxum' },
  { value: 'axe-iansa', label: 'Iansã' },
  { value: 'axe-oxossi', label: 'Oxóssi' },
  { value: 'axe-ogum', label: 'Ogum' },
  { value: 'axe-xango', label: 'Xangô' },
  { value: 'axe-nana', label: 'Nanã' },
  { value: 'axe-obaluai', label: 'Obaluaiê' },
  { value: 'axe-exu', label: 'Exu' },
  { value: 'axe-oxumare', label: 'Oxumarê' },
  { value: 'axe-logunede', label: 'Logun Edé' },
  { value: 'axe-nations-mestres', labelKey: 'studioVaralUi.cultureThemeNationsMestres' }
];

/**
 * Sous-formulaire pour les Fiches Culturelles du Varal :
 * Typologie de fiche (Orixás, Territoire, Cour Royale, Histoire, Musique & Danse, Cuisine, Nations et Mestres),
 * champs contextuels conditionnels, chapitres dynamiques, dictionnaire bilingue et section danse/gestuelle.
 */
export default function DocumentFormCultureFields({
  groupId,
  categorieFiche = 'Orixás',
  setCategorieFiche,
  setThemeCulture,
  iconeStamp = 'axe-default',
  setIconeStamp,
  villeRegion = '',
  setVilleRegion,
  climatGeographie = '',
  setClimatGeographie,
  personnageOrisha = '',
  setPersonnageOrisha,
  elementNaturel = '',
  setElementNaturel,
  hexPrimary = '#EAB308',
  setHexPrimary,
  hexSecondary = '#FFFFFF',
  setHexSecondary,
  outilAccessoire = '',
  setOutilAccessoire,
  symbolesSacres = '',
  setSymbolesSacres,
  roleCortejo = '',
  setRoleCortejo,
  epoque = '',
  setEpoque,
  rythme = '',
  setRythme,
  postureDanse = '',
  setPostureDanse,
  ingredientPrincipal = '',
  setIngredientPrincipal,
  danseData = { nomDuGeste: '', descriptionGeste: '', motsClesCorps: '', mediaGesteUrl: '' },
  setDanseData,
  chapitresCulture = [],
  setChapitresCulture,
  legendeImage = '',
  setLegendeImage,
  anecdote = '',
  setAnecdote,
  lexiqueMotsCles = '',
  setLexiqueMotsCles,
  lexique = [],
  setLexique,
  videoUrlCulture = '',
  setVideoUrlCulture,
  isEditMode = false,
  file = null,
  onFileChange,
  externalUrl = '',
  isSubmitting = false
}) {
  const { t } = useTranslation();
  const isNationsMestres = isNationsMestresCategory(categorieFiche, '');

  const handleCategoryChange = (e) => {
    const val = e.target.value;
    setCategorieFiche(val);
    const resolvedTheme = resolveCultureThemeKey(val);
    setThemeCulture(resolvedTheme);
    if (resolvedTheme === 'orixas') {
      setIconeStamp('axe-default');
    } else if (resolvedTheme === 'nations_mestres') {
      setIconeStamp('axe-nations-mestres');
    }
  };

  return (
    <div className="flex flex-col gap-4 mt-2 border-t-2 border-dashed border-cordel-master-dark/20 pt-4">
      <div className="grid grid-cols-1 gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('studioVaralUi.cultureCategoryFieldLabel')}
          </label>
          <select
            value={isNationsMestres ? 'Nations & Mestres' : categorieFiche}
            onChange={handleCategoryChange}
            disabled={isSubmitting}
            className="theme-input w-full disabled:opacity-50 text-xs font-bold bg-cordel-wood/10 cursor-pointer"
          >
            <option value="Orixás">{t('studioVaralUi.cultureThemeOrixas')}</option>
            <option value="Territoire">{t('studioVaralUi.cultureThemeTerritoire')}</option>
            <option value="Cour Royale">{t('documents.catCourRoyale')}</option>
            <option value="Histoire">{t('studioVaralUi.cultureThemeHistoire')}</option>
            <option value="Musique & Danse">{t('mestre.repertoire.catMusicAndDance')}</option>
            <option value="Cuisine">{t('studioVaralUi.cultureThemeCuisine')}</option>
            <option value="Nations & Mestres">{t('studioVaralUi.cultureThemeNationsMestres')}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-cordel-wood/5 border border-cordel-wood/20 rounded-md">
        {categorieFiche === 'Territoire' && (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureCityRegionLabel')}</label>
              <input type="text" value={villeRegion || ''} onChange={(e) => setVilleRegion(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureClimateGeoLabel')}</label>
              <input type="text" value={climatGeographie || ''} onChange={(e) => setClimatGeographie(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
          </>
        )}

        {categorieFiche === 'Orixás' && (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureOrixaNameLabel')}</label>
              <input type="text" value={personnageOrisha || ''} onChange={(e) => setPersonnageOrisha(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureNaturalElementLabel')}</label>
              <input type="text" value={elementNaturel || ''} onChange={(e) => setElementNaturel(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureColorsPrimarySecondary')}</label>
              <div className="flex gap-2">
                <input type="color" value={hexPrimary || '#EAB308'} onChange={(e) => setHexPrimary(e.target.value)} disabled={isSubmitting} className="w-8 h-8 rounded cursor-pointer" />
                <input type="color" value={hexSecondary || '#FFFFFF'} onChange={(e) => setHexSecondary(e.target.value)} disabled={isSubmitting} className="w-8 h-8 rounded cursor-pointer" />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureToolAccessoryLabel')}</label>
              <input type="text" value={outilAccessoire || ''} onChange={(e) => setOutilAccessoire(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureSacredSymbolsLabel')}</label>
              <input type="text" value={symbolesSacres || ''} onChange={(e) => setSymbolesSacres(e.target.value)} disabled={isSubmitting} placeholder={t('studioVaralUi.cultureSacredSymbolsPlaceholder')} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureSeloAxeStampLabel')}</label>
              <select value={iconeStamp} onChange={(e) => setIconeStamp(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs cursor-pointer">
                <option value="axe-default">{t('studioVaralUi.cultureStampDefault')}</option>
                {ORIXA_STAMP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.labelKey ? t(opt.labelKey) : opt.label}</option>
                ))}
              </select>
            </div>
          </>
        )}

        {(categorieFiche === 'Cour Royale' || categorieFiche === 'Cortège') && (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureCortejoRoleLabel')}</label>
              <input type="text" value={roleCortejo || ''} onChange={(e) => setRoleCortejo(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureAccessoryObjectLabel')}</label>
              <input type="text" value={outilAccessoire || ''} onChange={(e) => setOutilAccessoire(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
          </>
        )}

        {categorieFiche === 'Histoire' && (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureEraDateLabel')}</label>
              <input type="text" value={epoque || ''} onChange={(e) => setEpoque(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureHistoricalFigureLabel')}</label>
              <input type="text" value={personnageOrisha || ''} onChange={(e) => setPersonnageOrisha(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
          </>
        )}

        {categorieFiche === 'Musique & Danse' && (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureRhythmBaqueLabel')}</label>
              <input type="text" value={rythme || ''} onChange={(e) => setRythme(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureDancePostureLabel')}</label>
              <input type="text" value={postureDanse || ''} onChange={(e) => setPostureDanse(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
          </>
        )}

        {categorieFiche === 'Cuisine' && (
          <div className="flex flex-col gap-1 md:col-span-2">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureMainIngredientLabel')}</label>
            <input type="text" value={ingredientPrincipal || ''} onChange={(e) => setIngredientPrincipal(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
          </div>
        )}

        {isNationsMestres && (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureMestreNationLabel')}</label>
              <input type="text" value={personnageOrisha || ''} onChange={(e) => setPersonnageOrisha(e.target.value)} disabled={isSubmitting} placeholder={t('studioVaralUi.cultureMestreNationPlaceholder')} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureCityRegionLabel')}</label>
              <input type="text" value={villeRegion || ''} onChange={(e) => setVilleRegion(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureEraDateLabel')}</label>
              <input type="text" value={epoque || ''} onChange={(e) => setEpoque(e.target.value)} disabled={isSubmitting} className="theme-input w-full text-xs" />
            </div>
          </>
        )}
      </div>

      {!isEditMode && onFileChange && (
        <div className="flex flex-col gap-1 mt-2">
          <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureMainImageLabel')}</label>
          <input type="file" accept="image/*" onChange={(e) => onFileChange(e.target.files[0] || null)} disabled={isSubmitting} className="theme-input w-full disabled:opacity-50 text-xs py-1 file:mr-4 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-cordel-master-light file:text-encre-noire file:cursor-pointer" />
          {externalUrl && !file && (
            <span className="text-[9px] text-cordel-vert font-bold">{t('studioVaralUi.cultureCurrentImageLabel', { name: externalUrl.split('/').pop() })}</span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureImageCaptionLabel')}</label>
        <input type="text" value={legendeImage} onChange={(e) => setLegendeImage(e.target.value)} disabled={isSubmitting} placeholder={t('studioVaralUi.cultureImageCaptionPlaceholder')} className="theme-input w-full disabled:opacity-50 text-xs" />
      </div>

      <DocumentFormCultureChaptersAndDance
        groupId={groupId}
        chapitresCulture={chapitresCulture}
        setChapitresCulture={setChapitresCulture}
        anecdote={anecdote}
        setAnecdote={setAnecdote}
        lexiqueMotsCles={lexiqueMotsCles}
        setLexiqueMotsCles={setLexiqueMotsCles}
        lexique={lexique}
        setLexique={setLexique}
        videoUrlCulture={videoUrlCulture}
        setVideoUrlCulture={setVideoUrlCulture}
        danseData={danseData}
        setDanseData={setDanseData}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
