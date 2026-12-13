import React from 'react';
import RichTextEditor from '../../RichTextEditor';
import { useTranslation } from '../../LanguageContext';

/**
 * Sous-composant extrait de `DocumentFormCultureFields.jsx` regroupant :
 * - Les chapitres dynamiques (ajout, réordonnancement, édition riche),
 * - Le dictionnaire bilingue PT / FR,
 * - La section optionnelle Danse & Gestuelle.
 */
export default function DocumentFormCultureChaptersAndDance({
  groupId,
  chapitresCulture = [],
  setChapitresCulture,
  anecdote = '',
  setAnecdote,
  lexiqueMotsCles = '',
  setLexiqueMotsCles,
  lexique = [],
  setLexique,
  videoUrlCulture = '',
  setVideoUrlCulture,
  danseData = { nomDuGeste: '', descriptionGeste: '', motsClesCorps: '', mediaGesteUrl: '' },
  setDanseData,
  isSubmitting = false
}) {
  const { t } = useTranslation();

  const addChapitreCulture = () => setChapitresCulture([...chapitresCulture, { id: Date.now(), sousTitre: '', texte: '' }]);
  const updateChapitreCulture = (id, field, value) => setChapitresCulture(chapitresCulture.map((ch) => (ch.id === id ? { ...ch, [field]: value } : ch)));
  const removeChapitreCulture = (id) => setChapitresCulture(chapitresCulture.filter((ch) => ch.id !== id));

  const moveChapitre = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= chapitresCulture.length) return;
    const next = [...chapitresCulture];
    [next[index], next[target]] = [next[target], next[index]];
    setChapitresCulture(next);
  };

  const addLexiqueItem = () => setLexique([...lexique, { pt: '', fr: '' }]);
  const updateLexiqueItem = (index, field, value) => setLexique(lexique.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  const removeLexiqueItem = (index) => setLexique(lexique.filter((_, idx) => idx !== index));

  return (
    <>
      <div className="flex flex-col gap-1 mt-2 border-t-2 border-dashed border-cordel-master-dark/20 pt-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] uppercase font-bold tracking-wider text-cordel-wood flex items-center gap-1">
            📖 {t('studioVaralUi.cultureChaptersHeading')}
          </label>
          <button
            type="button"
            onClick={addChapitreCulture}
            disabled={isSubmitting}
            className="text-[10px] uppercase font-bold px-2 py-1 bg-cordel-wood text-[#fdfaf2] rounded hover:opacity-90 transition-opacity shadow-sm cursor-pointer"
          >
            + {t('studioVaralUi.cultureAddChapter')}
          </button>
        </div>

        {chapitresCulture.length === 0 ? (
          <p className="text-xs text-cordel-master-dark/70 italic text-center py-2">
            {t('studioVaralUi.cultureNoChapterDefined')}
          </p>
        ) : (
          <div className="flex flex-col gap-6">
            {chapitresCulture.map((chap, index) => (
              <div key={chap.id} className="bg-cordel-bg border border-cordel-wood/20 p-4 rounded-md shadow-sm relative">
                <div className="absolute top-2 right-2 flex gap-1">
                  <button type="button" onClick={() => moveChapitre(index, -1)} disabled={index === 0} className="text-xs text-cordel-master-dark hover:text-cordel-wood disabled:opacity-30 p-1 cursor-pointer" title={t('studioVaralUi.moveUp')}>▲</button>
                  <button type="button" onClick={() => moveChapitre(index, 1)} disabled={index === chapitresCulture.length - 1} className="text-xs text-cordel-master-dark hover:text-cordel-wood disabled:opacity-30 p-1 cursor-pointer" title={t('studioVaralUi.moveDown')}>▼</button>
                  <button type="button" onClick={() => removeChapitreCulture(chap.id)} className="text-xs text-cordel-rouge hover:opacity-80 p-1 cursor-pointer" title={t('common.delete')}>❌</button>
                </div>

                <div className="flex flex-col gap-3 pr-16">
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] uppercase font-bold text-cordel-master-dark">{t('studioVaralUi.cultureChapterSubtitle')}</label>
                    <input type="text" value={chap.sousTitre} onChange={(e) => updateChapitreCulture(chap.id, 'sousTitre', e.target.value)} placeholder={t('studioVaralUi.cultureChapterSubtitlePlaceholder')} className="theme-input w-full text-xs font-bold" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] uppercase font-bold text-cordel-master-dark">{t('studioVaralUi.cultureChapterText')}</label>
                    <div className="mt-1">
                      <RichTextEditor value={chap.texte} onChange={(html) => updateChapitreCulture(chap.id, 'texte', html)} disabled={isSubmitting} placeholder={t('studioVaralUi.cultureChapterTextPlaceholder')} minHeight="120px" showImage={true} groupId={groupId} showLists={true} showAlign={true} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1 mt-2">
        <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureAnecdoteLabel')}</label>
        <textarea value={anecdote} onChange={(e) => setAnecdote(e.target.value)} disabled={isSubmitting} placeholder={t('studioVaralUi.cultureAnecdotePlaceholder')} className="theme-input w-full disabled:opacity-50 text-xs min-h-[60px] resize-y" />
      </div>

      <div className="flex flex-col gap-1 mt-2">
        <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureKeywordsLabel')}</label>
        <input type="text" value={lexiqueMotsCles} onChange={(e) => setLexiqueMotsCles(e.target.value)} disabled={isSubmitting} placeholder={t('studioVaralUi.cultureKeywordsPlaceholder')} className="theme-input w-full disabled:opacity-50 text-xs" />
      </div>

      <div className="flex flex-col gap-1 mt-2 border-t border-dashed border-cordel-master-dark/20 pt-3">
        <div className="flex items-center justify-between mb-1">
          <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureBilingualDictLabel')}</label>
          <button type="button" onClick={addLexiqueItem} disabled={isSubmitting} className="text-[9px] uppercase font-bold px-2 py-0.5 bg-cordel-wood text-[#fdfaf2] rounded hover:opacity-90 transition-opacity shadow-xs cursor-pointer">
            + {t('studioVaralUi.cultureAddTranslation')}
          </button>
        </div>
        {lexique.length > 0 && (
          <div className="flex flex-col gap-2 mt-1">
            {lexique.map((lex, index) => (
              <div key={index} className="flex gap-2 items-center">
                <input type="text" placeholder={t('studioVaralUi.culturePortugueseWordPlaceholder')} value={lex.pt} onChange={(e) => updateLexiqueItem(index, 'pt', e.target.value)} className="theme-input flex-1 text-xs py-1" />
                <input type="text" placeholder={t('studioVaralUi.cultureFrenchTranslationPlaceholder')} value={lex.fr} onChange={(e) => updateLexiqueItem(index, 'fr', e.target.value)} className="theme-input flex-1 text-xs py-1" />
                <button type="button" onClick={() => removeLexiqueItem(index)} className="text-cordel-rouge text-xs px-2 hover:opacity-80 cursor-pointer">✕</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1 mt-2">
        <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureYoutubeUrlLabel')}</label>
        <input type="url" value={videoUrlCulture} onChange={(e) => setVideoUrlCulture(e.target.value)} disabled={isSubmitting} placeholder="https://www.youtube.com/watch?v=..." className="theme-input w-full disabled:opacity-50 text-xs" />
      </div>

      <div className="flex flex-col gap-3 mt-4 border-2 border-dashed border-cordel-wood/30 p-4 rounded-md bg-cordel-wood/5">
        <label className="text-[11px] uppercase font-black tracking-wider text-cordel-wood flex items-center gap-1.5">
          <span>💃</span> {t('studioVaralUi.cultureDanceSectionHeading')}
        </label>
        <p className="text-[10px] text-stone-600 dark:text-stone-400 italic">{t('studioVaralUi.cultureDanceSectionHint')}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureDanceNameLabel')}</label>
            <input type="text" value={danseData.nomDuGeste || ''} onChange={(e) => setDanseData((prev) => ({ ...prev, nomDuGeste: e.target.value }))} placeholder={t('studioVaralUi.cultureDanceNamePlaceholder')} className="theme-input text-xs w-full" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureDanceBodyKeywordsLabel')}</label>
            <input type="text" value={danseData.motsClesCorps || ''} onChange={(e) => setDanseData((prev) => ({ ...prev, motsClesCorps: e.target.value }))} placeholder={t('studioVaralUi.cultureDanceBodyKeywordsPlaceholder')} className="theme-input text-xs w-full" />
          </div>
          <div className="flex flex-col gap-1 md:col-span-2">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureDanceDescriptionLabel')}</label>
            <textarea value={danseData.descriptionGeste || ''} onChange={(e) => setDanseData((prev) => ({ ...prev, descriptionGeste: e.target.value }))} placeholder={t('studioVaralUi.cultureDanceDescriptionPlaceholder')} className="theme-input text-xs w-full min-h-[50px] resize-y" />
          </div>
          <div className="flex flex-col gap-1 md:col-span-2">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.cultureDanceMediaUrlLabel')}</label>
            <input type="url" value={danseData.mediaGesteUrl || ''} onChange={(e) => setDanseData((prev) => ({ ...prev, mediaGesteUrl: e.target.value }))} placeholder={t('studioVaralUi.cultureDanceMediaUrlPlaceholder')} className="theme-input text-xs w-full" />
          </div>
        </div>
      </div>
    </>
  );
}
