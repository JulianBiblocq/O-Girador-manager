import React from 'react';
import { useTranslation } from '../../LanguageContext';
import FacebookLayoutSelector from './FacebookLayoutSelector';
import FacebookPhotoGrid from './FacebookPhotoGrid';

/**
 * Aperçu réaliste d'une publication au format Grille Mosaïque Facebook
 * avec sélecteur de disposition multi-photos et synchronisation de la photo active.
 */
export default function FacebookPreviewGrid({
  mediaList = [],
  branding = null,
  publicationText = '',
  facebookLayout = null,
  onChangeFacebookLayout = null,
  activeIndex = 0,
  onSelectPhoto = null
}) {
  const { t } = useTranslation();
  const assocName = branding?.nom || t('common.association', { defaultValue: 'Notre Association' });
  const logoUrl = branding?.logoUrl || '/og-girador-frame.svg';

  return (
    <div className="w-full max-w-[380px] flex flex-col gap-2">
      <FacebookLayoutSelector
        count={mediaList.length}
        selectedLayout={facebookLayout}
        onSelectLayout={onChangeFacebookLayout}
      />

      <div className="w-full bg-white border border-stone-300 rounded-lg overflow-hidden shadow-md flex flex-col text-left font-sans select-none text-neutral-900">
        {/* En-tête profil Facebook */}
        <div className="p-3 flex items-center gap-2.5 border-b border-stone-100">
          <img
            src={logoUrl}
            alt={t('studio.communication.logo')}
            className="w-9 h-9 rounded-full border border-stone-200 object-cover"
          />
          <div className="flex flex-col">
            <span className="text-xs font-black text-stone-900">{assocName}</span>
            <span className="text-[10px] text-stone-500 font-semibold flex items-center gap-1">
              {t('studio.communication.aLInstant')}
            </span>
          </div>
        </div>

        {/* Texte de la publication Facebook au-dessus des photos */}
        <div className="px-3 py-2 text-xs text-stone-800 font-mono whitespace-pre-wrap max-h-[100px] overflow-y-auto leading-relaxed">
          {publicationText || t('studio.communication.texteDePublicationEnCours')}
        </div>

        {/* Mosaïque de photos adaptative selon le gabarit choisi */}
        <div className="w-full bg-stone-200 overflow-hidden">
          <FacebookPhotoGrid
            urlsOrMedia={mediaList}
            layoutId={facebookLayout}
            activeIndex={activeIndex}
            onSelectPhoto={onSelectPhoto}
            emptyLabel={t('studio.communication.aucunePhotoSelectionnee')}
          />
        </div>

        {/* Barre d'actions Facebook */}
        <div className="p-2 border-t border-stone-200 flex items-center justify-around text-xs font-semibold text-stone-600">
          <span className="flex items-center gap-1 cursor-pointer hover:text-blue-600">
            {t('studio.communication.jAime')}
          </span>
          <span className="flex items-center gap-1 cursor-pointer hover:text-blue-600">
            {t('studio.communication.commenter')}
          </span>
          <span className="flex items-center gap-1 cursor-pointer hover:text-blue-600">
            {t('studio.communication.facebookPreviewGrid_partager')}
          </span>
        </div>
      </div>
    </div>
  );
}
