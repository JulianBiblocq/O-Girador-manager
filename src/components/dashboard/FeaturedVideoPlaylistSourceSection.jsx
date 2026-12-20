import React, { useState } from 'react';
import YouTubeVideoPickerModal from '../common/YouTubeVideoPickerModal';

/**
 * Sélecteur rapide en 1 clic des playlists enregistrées de l'association,
 * réglage du nombre max de vidéos et accès au sélecteur de vidéos YouTube.
 */
export default function FeaturedVideoPlaylistSourceSection({
  groupId,
  draft,
  playlists = [],
  loadingPlaylist = false,
  isBusy = false,
  onSelectSavedPlaylist,
  onUpdateField,
  onRefreshPlaylist,
  onClearPlaylist,
  onSelectPickedVideo,
  t
}) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  return (
    <>
      <div className="p-3 bg-cordel-card-bg/60 border border-cordel-master-dark/25 rounded flex flex-col gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
          <div className="flex-1 min-w-0">
            <span className="block text-[10px] font-black uppercase tracking-wider text-cordel-master-dark mb-1.5">
              {t('lot9Ui.featuredVideoSavedPlaylistsLabel')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {playlists.map((pl) => {
                const isActive = Boolean(draft.playlistId && draft.playlistId === pl.playlistId);
                return (
                  <button
                    key={pl.id || pl.playlistId}
                    type="button"
                    onClick={() => onSelectSavedPlaylist(pl)}
                    disabled={isBusy}
                    className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 cursor-pointer transition-all disabled:opacity-50 ${
                      isActive
                        ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire'
                        : 'bg-cordel-bg-light text-encre-noire border-encre-noire/35 hover:border-encre-noire'
                    }`}
                  >
                    📺 {pl.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setIsPickerOpen(true)}
                disabled={isBusy}
                className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider rounded-[4px_6px_3px_5px] bg-[var(--color-cordel-ocre)] text-white border-2 border-encre-noire cursor-pointer hover:brightness-110 disabled:opacity-50"
              >
                {t('studio.communication.choisirParmiNosVideos')}
              </button>
            </div>
          </div>

          <div className="w-24 shrink-0">
            <label className="block text-[10px] font-black uppercase tracking-wider text-cordel-master-dark mb-1">
              {t('lot9Ui.featuredVideoMaxItemsLabel')}
            </label>
            <select
              value={draft.maxItems}
              onChange={(e) => onUpdateField('maxItems', Number(e.target.value))}
              disabled={isBusy}
              className="w-full px-2 py-1.5 text-xs font-bold bg-cordel-bg-light text-encre-noire border border-cordel-master-dark/35 rounded focus:outline-hidden focus:border-cordel-wood"
            >
              <option value={6}>6</option>
              <option value={9}>9</option>
              <option value={12}>12</option>
            </select>
          </div>
        </div>

        {draft.playlistId && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-cordel-master-dark/20">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--color-cordel-vert)]/15 border border-[var(--color-cordel-vert)]/40 text-[10px] font-black text-[var(--color-cordel-vert)]">
              ✓ {t('lot9Ui.featuredVideoDetectedPlaylist')}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onRefreshPlaylist(true)}
                disabled={isBusy}
                className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 bg-[var(--color-cordel-ocre)] text-white border border-encre-noire rounded hover:brightness-105 cursor-pointer disabled:opacity-50"
              >
                {loadingPlaylist
                  ? t('lot9Ui.featuredVideoLoadingPlaylist')
                  : t('lot9Ui.featuredVideoRefreshPlaylistBtn')}
              </button>
              <button
                type="button"
                onClick={onClearPlaylist}
                disabled={isBusy}
                className="w-6 h-6 rounded border border-encre-noire/40 bg-cordel-bg-light text-encre-noire text-[10px] font-black cursor-pointer hover:brightness-95 disabled:opacity-50"
                title={t('lot9Ui.featuredVideoDetachPlaylistBtn')}
                aria-label={t('lot9Ui.featuredVideoDetachPlaylistBtn')}
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </div>

      <YouTubeVideoPickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onSelectVideo={onSelectPickedVideo}
        playlists={playlists}
        groupId={groupId}
      />
    </>
  );
}
