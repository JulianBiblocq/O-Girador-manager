import React from 'react';
import { extractYouTubeVideoId } from '../../utils/mediaUrlUtils';
import FeaturedVideoPlaylistSourceSection from './FeaturedVideoPlaylistSourceSection';

/**
 * Champs de configuration Cordel du ruban « Vidéo à la une » (statut, titre, source playlist,
 * vidéo épinglée en n°1 et ajout manuel de liens YouTube).
 */
export default function FeaturedVideoEditorFields({
  editor,
  disabled = false,
  onOpenPicker = null,
  t
}) {
  const { draft } = editor;
  const isBusy = disabled || editor.saving || editor.loadingPlaylist;
  const pinnedId = extractYouTubeVideoId(draft.url);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Statut d'affichage sur l'Accueil */}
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

      {/* Titre du bandeau */}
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
        draft={draft}
        playlists={editor.playlists}
        sourceMode={editor.sourceMode}
        loadingPlaylist={editor.loadingPlaylist}
        isBusy={isBusy}
        onSelectSource={editor.handleSourceSelection}
        onUpdateField={editor.updateField}
        onLoadPlaylist={editor.handleLoadPlaylist}
        t={t}
      />

      {/* Vidéo épinglée en position n°1 (optionnelle) */}
      <div className="p-3 bg-cordel-bg-light border border-cordel-master-dark/25 rounded flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
            📌 {t('lot9Ui.featuredVideoPinnedLabel')}
          </label>
          {typeof onOpenPicker === 'function' && (
            <button
              type="button"
              onClick={onOpenPicker}
              disabled={isBusy}
              className="text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 bg-[var(--color-cordel-ocre)] text-white rounded hover:brightness-110 cursor-pointer disabled:opacity-50"
            >
              {t('studio.communication.choisirParmiNosVideos')}
            </button>
          )}
        </div>

        <input
          type="text"
          value={draft.url}
          onChange={(e) => editor.updateField('url', e.target.value)}
          onBlur={editor.handlePinnedUrlBlur}
          placeholder="https://www.youtube.com/watch?v=... / https://youtu.be/..."
          disabled={isBusy}
          className="w-full px-3 py-1.5 text-xs font-semibold bg-cordel-bg text-encre-noire border border-cordel-master-dark/35 rounded focus:outline-hidden focus:border-cordel-wood"
        />

        {pinnedId && (
          <input
            type="text"
            value={draft.pinnedVideoTitle}
            onChange={(e) => editor.updateField('pinnedVideoTitle', e.target.value)}
            placeholder={t('lot9Ui.featuredVideoPinnedTitlePlaceholder')}
            disabled={isBusy}
            className="w-full px-3 py-1.5 text-xs font-semibold bg-cordel-bg text-encre-noire border border-cordel-master-dark/30 rounded focus:outline-hidden focus:border-cordel-wood"
          />
        )}
      </div>

      {/* Ajout manuel de vidéos supplémentaires au ruban */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
          {t('lot9Ui.featuredVideoAddManualLabel')}
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={editor.manualUrlInput}
            onChange={(e) => editor.setManualUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                editor.handleAddManualVideo();
              }
            }}
            placeholder={t('lot9Ui.featuredVideoAddManualPlaceholder')}
            disabled={isBusy}
            className="flex-1 min-w-0 px-3 py-1.5 text-xs font-semibold bg-cordel-bg-light text-encre-noire border border-cordel-master-dark/35 rounded focus:outline-hidden focus:border-cordel-wood"
          />
          <button
            type="button"
            onClick={() => editor.handleAddManualVideo()}
            disabled={isBusy || !editor.manualUrlInput.trim()}
            className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5 bg-[var(--color-cordel-vert)] text-white border border-encre-noire rounded shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] hover:brightness-105 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {t('lot9Ui.featuredVideoAddManualBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
