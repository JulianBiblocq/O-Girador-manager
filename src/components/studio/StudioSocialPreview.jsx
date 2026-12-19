import React, { useState, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import InstagramPreviewCard from './preview/InstagramPreviewCard';
import FacebookPreviewGrid from './preview/FacebookPreviewGrid';
import { buildStudioPreviewMeta } from './preview/studioPreviewLabels';

/**
 * Composant de prévisualisation interactif du Studio Social avec 3 vues :
 * 1. Carrousel Instagram (export / copie / partage multi-photos)
 * 2. Mosaïque Facebook (export / copie / partage multi-photos)
 * 3. Affiche Cordel Canvas 1080×1080 (compatible événement lié et Publication libre)
 */
export default function StudioSocialPreview({
  mediaList = [],
  branding = null,
  selectedEvent = null,
  isFreeMode = false,
  publicationText = '',
  canvasRef,
  canvasError,
  imageCopied,
  sendingValidation,
  isUploading = false,
  onDownload,
  onCopyImage,
  onShare,
  onSendForValidation,
  validationBar = null,
  facebookLayout = null,
  onChangeFacebookLayout = null
}) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('instagram');
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    if (mediaList.length === 0) {
      setActivePhotoIndex(0);
    } else if (activePhotoIndex >= mediaList.length) {
      setActivePhotoIndex(mediaList.length - 1);
    }
  }, [mediaList.length, activePhotoIndex]);

  const { downloadLabel, copyLabel, submitLabel, previewTabs } = buildStudioPreviewMeta({
    activeTab,
    mediaList,
    activePhotoIndex,
    imageCopied,
    sendingValidation,
    isUploading,
    selectedEvent,
    t
  });

  return (
    <CordelCard data-tour="studio-social-preview-validation" variant="default" useExtremeBorder={true} className="p-4 w-full flex flex-col gap-3 items-center">
      {/* Onglets de commutation du type d'aperçu */}
      <div className="flex items-center justify-between w-full border-b-2 border-dashed border-cordel-master-dark/25 pb-2">
        <span className="text-[10px] uppercase font-black tracking-wider text-cordel-master-dark">
          {t('studio.communication.apercuReseauxSociaux')}
        </span>
        <div className="flex gap-1 bg-cordel-bg p-0.5 rounded border border-encre-noire/30 text-[10px] font-bold">
          {previewTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                activeTab === tab.id ? 'bg-cordel-wood text-white shadow-xs' : 'text-stone-600 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rendu dynamique selon l'onglet actif */}
      <div className="w-full flex justify-center min-h-[360px] items-center">
        {activeTab === 'instagram' && (
          <InstagramPreviewCard
            mediaList={mediaList}
            branding={branding}
            selectedEvent={selectedEvent}
            publicationText={publicationText}
            activeIndex={activePhotoIndex}
            onActiveIndexChange={setActivePhotoIndex}
          />
        )}

        {activeTab === 'facebook' && (
          <FacebookPreviewGrid
            mediaList={mediaList}
            branding={branding}
            publicationText={publicationText}
            facebookLayout={facebookLayout}
            onChangeFacebookLayout={onChangeFacebookLayout}
            activeIndex={activePhotoIndex}
            onSelectPhoto={setActivePhotoIndex}
          />
        )}

        {/* Le Canvas reste toujours monté dans le DOM pour l'export/copie/partage et la validation Forum */}
        <div className={`flex-col items-center gap-2 w-full max-w-[380px] ${activeTab === 'canvas' ? 'flex' : 'hidden'}`}>
          <div className="relative aspect-square w-full border-4 border-encre-noire rounded-lg overflow-hidden bg-white shadow-lg">
            <canvas
              ref={canvasRef}
              width={1080}
              height={1080}
              className="w-full h-full object-cover bg-neutral-100"
            />
            {!selectedEvent && !isFreeMode && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/15 backdrop-blur-xs select-none">
                <span className="text-xs font-black uppercase tracking-wider text-center p-4 bg-white/90 text-[#181716] rounded border border-encre-noire shadow-md">
                  {t('studio.communication.veuillezSelectionnerUnEvenementPour')}
                </span>
              </div>
            )}
          </div>
          {canvasError && (
            <div className="p-2 bg-red-100 border border-red-400 text-red-800 text-[10px] rounded leading-tight font-semibold">
              {t('studio.communication.restrictionCorsUtilisezLeClic')}
            </div>
          )}
        </div>
      </div>

      {/* Panneau d'action d'export (Multi-Photos ou Canvas) et validation Forum */}
      <div className="flex flex-col gap-2 w-full max-w-[380px] pt-2 border-t-2 border-dashed border-cordel-master-dark/20">
        <div className="grid grid-cols-3 gap-2 w-full">
          <CordelButton
            onClick={() => onDownload(activeTab)}
            variant="default"
            useExtremeBorder={true}
            className="text-[10px] leading-tight py-2 font-bold uppercase tracking-wider px-1 text-center"
            title={downloadLabel}
          >
            {downloadLabel}
          </CordelButton>

          <CordelButton
            onClick={() => onCopyImage(activeTab, activePhotoIndex)}
            variant={imageCopied ? 'vert' : 'default'}
            useExtremeBorder={true}
            className="text-[10px] leading-tight py-2 font-bold uppercase tracking-wider px-1 text-center"
            title={copyLabel}
          >
            {copyLabel}
          </CordelButton>

          <CordelButton
            onClick={() => onShare(activeTab)}
            variant="ocre"
            useExtremeBorder={true}
            className="text-[10px] leading-tight py-2 font-bold uppercase tracking-wider px-1 text-center"
          >
            {t('studio.communication.partager')}
          </CordelButton>
        </div>

        {validationBar}

        <CordelButton
          onClick={onSendForValidation}
          variant={selectedEvent?.statutPublication === 'approuve' ? 'vert' : 'jaune'}
          useExtremeBorder={true}
          disabled={sendingValidation || isUploading || (mediaList.length === 0 && !publicationText)}
          className="w-full text-xs py-2.5 font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[2px_2px_0px_0px_#181716]"
        >
          {submitLabel}
        </CordelButton>
      </div>
    </CordelCard>
  );
}
