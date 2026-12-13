import React from 'react';
import ToadaLyricsWysiwygEditor from '../toada/ToadaLyricsWysiwygEditor';
import { useTranslation } from '../../LanguageContext';

export default function ToadaChantTabFields({
  category = 'Toadas',
  parolesOriginales = '',
  setParolesOriginales,
  parolesPhonetiques = '',
  setParolesPhonetiques,
  traduction = '',
  setTraduction,
  anecdote = '',
  setAnecdote,
  disabled = false
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {category === 'Culture' ? t('studioVaralUi.toadaSheetContentLabel') : t('studioVaralUi.toadaPortugueseLyricsLabel')}
          </label>
          <ToadaLyricsWysiwygEditor
            value={parolesOriginales}
            onChange={setParolesOriginales}
            disabled={disabled}
            placeholder={t('studioVaralUi.toadaLyricsPlaceholder')}
            minHeight="300px"
          />
        </div>

        {category === 'Toadas' && (
          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
              🗣️ {t('studioVaralUi.toadaPhoneticLabel')}
            </label>
            <ToadaLyricsWysiwygEditor
              value={parolesPhonetiques}
              onChange={setParolesPhonetiques}
              disabled={disabled}
              placeholder={t('studioVaralUi.toadaPhoneticPlaceholder')}
              minHeight="300px"
            />
          </div>
        )}
      </div>

      {category === 'Toadas' && (
        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.toadaTranslationLabel')}</label>
          <textarea
            value={traduction}
            onChange={(e) => setTraduction(e.target.value)}
            disabled={disabled}
            placeholder={t('studioVaralUi.toadaTranslationPlaceholder')}
            className="theme-input w-full text-xs min-h-[150px] resize-y p-2.5 font-sans leading-relaxed"
          />
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('studioVaralUi.toadaLexiconInfoLabel')}</label>
        <textarea
          value={anecdote}
          onChange={(e) => setAnecdote(e.target.value)}
          disabled={disabled}
          placeholder={t('studioVaralUi.toadaLexiconInfoPlaceholder')}
          className="theme-input w-full text-xs min-h-[80px] resize-y p-2 font-sans"
        />
      </div>
    </div>
  );
}
