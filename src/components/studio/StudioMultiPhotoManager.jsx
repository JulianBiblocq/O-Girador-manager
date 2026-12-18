import React, { useState, useRef } from 'react';
import { useTranslation } from '../LanguageContext';
import StudioVaralPickerModal from './StudioVaralPickerModal';
import StudioMediaThumbnailGrid from './StudioMediaThumbnailGrid';
import {
  createLocalMediaItems,
  uploadStudioPhotoItem,
  revokeBlobUrlSafely,
  buildEventPosterMediaItem,
  buildVaralMediaItems,
  reorderMediaItem,
  promoteMediaItemToCover,
  removeMediaItemById
} from '../../utils/studioPhotoUploadUtils';

/**
 * Gestionnaire multi-photos pour le Studio Social :
 * Upload direct par lot avec compression, sélection Varal, ordonnancement et photo de couverture.
 * Compatible à la fois avec un événement lié et avec le mode Publication libre (`selectedEvent = null`).
 */
export default function StudioMultiPhotoManager({
  groupId,
  mediaList = [],
  setMediaList,
  selectedEvent = null,
  varalImages = [],
  disabled = false
}) {
  const { t } = useTranslation();
  const [isDragging, setIsDragging] = useState(false);
  const [isVaralModalOpen, setIsVaralModalOpen] = useState(false);
  const fileInputRef = useRef(null);

  /** Traitement par lot : aperçu instantané puis compression & envoi Firebase Storage. */
  const processFiles = async (files) => {
    const newItems = createLocalMediaItems(files, mediaList.length);
    if (newItems.length === 0) return;

    setMediaList((prev) => [...prev, ...newItems]);

    for (const item of newItems) {
      try {
        const downloadUrl = await uploadStudioPhotoItem({ groupId, item });
        revokeBlobUrlSafely(item.url);
        setMediaList((prev) =>
          prev.map((m) => (m.id === item.id ? { ...m, url: downloadUrl, isUploading: false, error: false } : m))
        );
      } catch (uploadErr) {
        console.error('Studio - Erreur upload image :', uploadErr);
        setMediaList((prev) =>
          prev.map((m) => (m.id === item.id ? { ...m, isUploading: false, error: true } : m))
        );
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleAddEventPoster = () => {
    const posterLabel = t('studioSocial.posterFallbackName', {
      titre: selectedEvent?.titre || t('studioVaralUi.defaultEventLabel')
    });
    const posterItem = buildEventPosterMediaItem(selectedEvent, mediaList, posterLabel);
    if (!posterItem) return;
    setMediaList((prev) => [...prev, posterItem]);
  };

  const handleSelectVaralImages = (chosenImages) => {
    const defaultVaralName = t('studioSocial.varalPhotoFallbackName');
    const toAdd = buildVaralMediaItems(chosenImages, mediaList, defaultVaralName);
    if (toAdd.length === 0) return;
    setMediaList((prev) => [...prev, ...toAdd]);
  };

  return (
    <div data-tour="studio-social-media-manager" className="flex flex-col gap-3">
      {/* Barre d'outils d'ajout */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
          📸 {t('studio.photos.photosDeLaPublication')} ({mediaList.length})
        </label>
        {!disabled && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {selectedEvent?.imageUrl && (
              <button
                type="button"
                onClick={handleAddEventPoster}
                className="px-2.5 py-1 text-[10px] font-bold bg-white border border-encre-noire rounded hover:bg-neutral-100 cursor-pointer text-cordel-wood"
              >
                + {t('studio.photos.afficheEvenement')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsVaralModalOpen(true)}
              className="px-2.5 py-1 text-[10px] font-bold bg-white border border-encre-noire rounded hover:bg-neutral-100 cursor-pointer"
            >
              📂 {t('studio.photos.depuisLeVaral')}
            </button>
          </div>
        )}
      </div>

      {disabled ? (
        <div className="border-2 border-dashed border-cordel-master-dark/30 rounded-lg p-3 sm:p-4 text-center bg-cordel-bg/60 text-xs font-semibold text-cordel-master-dark/80">
          {t('studio.communication.veuillezSelectionnerUnEvenementPour')}
        </div>
      ) : (
        <>
          {/* Zone Drag & Drop et sélecteur local */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-3 sm:p-4 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-[var(--color-cordel-vert)] bg-emerald-50 scale-[1.01]'
                : 'border-cordel-master-dark/40 bg-cordel-bg hover:bg-white/80'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => processFiles(e.target.files)}
              className="hidden"
            />
            <div className="flex flex-col items-center gap-1">
              <span className="text-xl select-none">📤</span>
              <p className="text-xs font-black uppercase tracking-wider text-encre-noire">
                {t('studio.photos.glissezDeposezVosPhotosIci')}
              </p>
              <span className="text-[9.5px] text-stone-500 font-semibold">
                {t('studio.photos.selectionMultipleAutoriseeJpegPng')}
              </span>
            </div>
          </div>

          {/* Grille des miniatures ordonnables */}
          <StudioMediaThumbnailGrid
            mediaList={mediaList}
            onMove={(index, dir) => setMediaList((prev) => reorderMediaItem(prev, index, dir))}
            onSetCover={(index) => setMediaList((prev) => promoteMediaItemToCover(prev, index))}
            onRemove={(id) => setMediaList((prev) => removeMediaItemById(prev, id))}
          />

          {/* Modale de sélection depuis la médiathèque Varal */}
          <StudioVaralPickerModal
            isOpen={isVaralModalOpen}
            onClose={() => setIsVaralModalOpen(false)}
            varalImages={varalImages}
            onSelectImages={handleSelectVaralImages}
          />
        </>
      )}
    </div>
  );
}
