import React from 'react';
import { extractYouTubeVideoId } from '../../utils/mediaUrlUtils';
import FeaturedVideoPlaylistSourceSection from './FeaturedVideoPlaylistSourceSection';
import FeaturedVideoUniversalInput from './FeaturedVideoUniversalInput';

/**
 * Champs de configuration Cordel du ruban « Vidéo à la une » :
 * statut d'affichage, titre, playlists rapides en 1 clic, champ universel et titre épinglé.
 */
export default function FeaturedVideoEditorFields({ editor, disabled = false, t }) {
  const { draft, universalInput, parsedInput } = editor;
  const isBusy = disabled || editor.saving || editor.loadingPlaylist;
  const pinnedId = extractYouTubeVideoId(draft.url);

  return (
    <div className="flex flex-col gap-3.5">
      <div className="p-3 bg-cordel-bg-light border border-encre-noire/25 rounded flex items-center justify-between gap-3">
        <div>
          <span className="text-xs font-black uppercase text-encre-noire block">
            {t('lot9Ui.modalVideoStatusLabel')}
          </span>
          <span className="text-[10px] text-cordel-master-dark/75">
            {draft.active ? t('lot9Ui.modalVideoVisibleDesc') : t('lot9Ui.modalVideoHiddenDesc')}
          </span>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={Boolean(draft.active)}
            onChange={(e) => editor.updateField('active', e.target.checked)}
            disabled={isBusy}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-cordel-master-dark/30 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-cordel-bg-light after:border after:border-encre-noire/30 after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--color-cordel-vert)] relative" />
          <span className="text-xs font-bold text-encre-noire select-none">
            {draft.active ? t('lot9Ui.modalVideoActive') : t('lot9Ui.modalVideoHidden')}
          </span>
        </label>
      </div>

      <div>
        <label className="block text-[10px] font-black uppercase tracking-wider text-cordel-master-dark mb-1">
          {t('lot9Ui.modalVideoTitleLabel')}
        </label>
        <input
          type="text"
          value={draft.titre}
          onChange={(e) => editor.updateField('titre', e.target.value)}
          placeholder={t('lot9Ui.featuredVideoSectionTitlePlaceholder')}
          disabled={isBusy}
          className="w-full px-3 py-2 text-xs font-semibold bg-cordel-bg-light text-encre-noire border border-cordel-master-dark/35 rounded focus:outline-hidden focus:border-cordel-wood"
        />
      </div>

      <FeaturedVideoPlaylistSourceSection
        groupId={editor.groupId}
        draft={draft}
        playlists={editor.playlists}
        loadingPlaylist={editor.loadingPlaylist}
        isBusy={isBusy}
        onSelectSavedPlaylist={editor.handleSelectSavedPlaylist}
        onUpdateField={editor.updateField}
        onRefreshPlaylist={editor.handleLoadPlaylist}
        onClearPlaylist={editor.handleClearPlaylist}
        onSelectPickedVideo={editor.handleSelectPickedVideo}
        t={t}
      />

      <FeaturedVideoUniversalInput
        universalInput={universalInput}
        parsedInput={parsedInput}
        loadingPlaylist={editor.loadingPlaylist}
        isBusy={isBusy}
        onChange={editor.handleUniversalInputChange}
        onLoadPlaylist={editor.handleLoadPlaylistFromUrl}
        onAddVideo={editor.handleAddVideoFromInput}
        onPinVideo={editor.handlePinVideoFromInput}
        t={t}
      />

      {pinnedId && (
        <div className="px-3 py-2 bg-cordel-card-bg/60 border border-cordel-master-dark/25 rounded flex flex-col gap-1">
          <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
            📌 {t('lot9Ui.featuredVideoPinnedLabel')}
          </label>
          <input
            type="text"
            value={draft.pinnedVideoTitle}
            onChange={(e) => editor.updateField('pinnedVideoTitle', e.target.value)}
            onBlur={editor.handlePinnedUrlBlur}
            placeholder={t('lot9Ui.featuredVideoPinnedTitlePlaceholder')}
            disabled={isBusy}
            className="w-full px-3 py-1.5 text-xs font-semibold bg-cordel-bg-light text-encre-noire border border-cordel-master-dark/30 rounded focus:outline-hidden focus:border-cordel-wood"
          />
        </div>
      )}
    </div>
  );
}
