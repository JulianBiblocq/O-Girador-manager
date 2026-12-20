import React, { useState, useCallback } from 'react';
import CordelCard from '../../CordelCard';
import CordelButton from '../../CordelButton';
import YouTubeVideoPickerModal from '../../common/YouTubeVideoPickerModal';
import FeaturedVideoEditorFields from '../../dashboard/FeaturedVideoEditorFields';
import FeaturedVideoItemsStrip from '../../dashboard/FeaturedVideoItemsStrip';
import { useFeaturedVideoEditor } from '../../../hooks/useFeaturedVideoEditor';

/**
 * Bloc du pôle Studio dédié à la configuration du ruban « Vidéo à la une »
 * diffusé sur l'écran d'Accueil. Partage le moteur `useFeaturedVideoEditor`
 * avec `ModalVideoALaUne` et persiste exclusivement via `saveStudioSettings`.
 */
export default function FeaturedVideoStudioBlock({
  formData,
  handleChange,
  groupId,
  disabled = false,
  t
}) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const handleSyncFormDraft = useCallback(
    (nextDraft) => {
      if (typeof handleChange === 'function') {
        handleChange('videoALaUne', nextDraft);
      }
    },
    [handleChange]
  );

  const editor = useFeaturedVideoEditor({
    videoALaUne: formData?.videoALaUne,
    groupId,
    isOpen: true,
    initialActiveWhenEmpty: false,
    playlistsOverride: formData?.youtubePlaylists,
    onDraftChange: handleSyncFormDraft,
    t
  });

  const handleSelectPickedVideo = ({ title, url }) => {
    editor.updateField('url', url);
    if (title && !editor.draft.pinnedVideoTitle) {
      editor.updateField('pinnedVideoTitle', title);
    }
  };

  return (
    <>
      <CordelCard
        variant="default"
        className="p-5 flex flex-col gap-4 bg-cordel-bg border-2 border-encre-noire shadow-xs"
      >
        <div className="flex items-center gap-2.5 border-b border-dashed border-cordel-master-dark/25 pb-3">
          <span className="text-xl">🎬</span>
          <div>
            <h4 className="text-xs font-black uppercase tracking-widest text-cordel-wood">
              {t('studio.communication.videoALaUneAccueil')}
            </h4>
            <p className="text-[10px] text-cordel-master-dark/75 font-semibold mt-0.5">
              {t('studio.communication.mettezEnAvantUneCaptation')}
            </p>
          </div>
        </div>

        <FeaturedVideoEditorFields
          editor={editor}
          disabled={disabled}
          onOpenPicker={() => setIsPickerOpen(true)}
          t={t}
        />

        <FeaturedVideoItemsStrip
          items={editor.draft.items}
          onMoveItem={editor.handleMoveItem}
          onRemoveItem={editor.handleRemoveItem}
          statusMsg={editor.statusMsg}
          errorMsg={editor.errorMsg}
          disabled={disabled || editor.saving}
          t={t}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-dashed border-cordel-master-dark/25">
          <span className="text-[10px] text-cordel-master-dark/75 font-semibold">
            {t('studio.communication.sauvegardeImmediateSansImpacterLa')}
          </span>
          <CordelButton
            type="button"
            variant="vert"
            useExtremeBorder={true}
            onClick={() => editor.handleSave()}
            disabled={editor.saving || editor.loadingPlaylist || disabled}
            className="text-[10px] font-black uppercase tracking-wider px-3.5 py-1.5 shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] self-start sm:self-auto"
          >
            {editor.saving
              ? t('studio.communication.enregistrement')
              : t('studio.communication.enregistrerLaVideo')}
          </CordelButton>
        </div>
      </CordelCard>

      <YouTubeVideoPickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onSelectVideo={handleSelectPickedVideo}
        playlists={formData?.youtubePlaylists}
        groupId={groupId}
      />
    </>
  );
}
