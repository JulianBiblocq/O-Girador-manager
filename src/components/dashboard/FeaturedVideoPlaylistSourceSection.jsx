import React from 'react';

/**
 * Sous-bloc de sélection de source playlist (playlists configurées de l'association,
 * lien libre YouTube ou sélection manuelle) et nombre maximal de vidéos du ruban.
 */
export default function FeaturedVideoPlaylistSourceSection({
  draft,
  playlists,
  sourceMode,
  loadingPlaylist,
  isBusy,
  onSelectSource,
  onUpdateField,
  onLoadPlaylist,
  t
}) {
  const selectValue =
    sourceMode === 'configured' && draft.playlistId ? draft.playlistId : sourceMode;

  return (
    <div className="p-3 bg-cordel-card-bg/60 border border-cordel-master-dark/25 rounded flex flex-col gap-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-black uppercase tracking-wider text-cordel-master-dark mb-1">
            {t('lot9Ui.featuredVideoSourceLabel')}
          </label>
          <select
            value={selectValue}
            onChange={(e) => onSelectSource(e.target.value)}
            disabled={isBusy}
            className="w-full px-2.5 py-2 text-xs font-bold bg-cordel-bg-light text-encre-noire border border-cordel-master-dark/35 rounded focus:outline-hidden focus:border-cordel-wood"
          >
            <option value="manual">{t('lot9Ui.featuredVideoSourceManual')}</option>
            {playlists.map((pl) => (
              <option key={pl.id || pl.playlistId} value={pl.playlistId}>
                📺 {pl.label}
              </option>
            ))}
            <option value="custom">{t('lot9Ui.featuredVideoSourceCustomPlaylist')}</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-cordel-master-dark mb-1">
            {t('lot9Ui.featuredVideoMaxItemsLabel')}
          </label>
          <select
            value={draft.maxItems}
            onChange={(e) => onUpdateField('maxItems', Number(e.target.value))}
            disabled={isBusy}
            className="w-full px-2.5 py-2 text-xs font-bold bg-cordel-bg-light text-encre-noire border border-cordel-master-dark/35 rounded focus:outline-hidden focus:border-cordel-wood"
          >
            <option value={6}>6</option>
            <option value={9}>9</option>
            <option value={12}>12</option>
          </select>
        </div>
      </div>

      {sourceMode === 'custom' && (
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-cordel-master-dark mb-1">
            {t('lot9Ui.featuredVideoCustomPlaylistLabel')}
          </label>
          <input
            type="text"
            value={draft.playlistUrl}
            onChange={(e) => onUpdateField('playlistUrl', e.target.value)}
            placeholder={t('lot9Ui.featuredVideoCustomPlaylistPlaceholder')}
            disabled={isBusy}
            className="w-full px-3 py-1.5 text-xs font-semibold bg-cordel-bg-light text-encre-noire border border-cordel-master-dark/35 rounded focus:outline-hidden focus:border-cordel-wood"
          />
        </div>
      )}

      {sourceMode !== 'manual' && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => onLoadPlaylist(true)}
            disabled={isBusy || (!draft.playlistId && !draft.playlistUrl.trim())}
            className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5 bg-[var(--color-cordel-ocre)] text-white border border-encre-noire rounded shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] hover:brightness-105 cursor-pointer disabled:opacity-50"
          >
            {loadingPlaylist
              ? t('lot9Ui.featuredVideoLoadingPlaylist')
              : t('lot9Ui.featuredVideoLoadPlaylistBtn')}
          </button>
        </div>
      )}
    </div>
  );
}
