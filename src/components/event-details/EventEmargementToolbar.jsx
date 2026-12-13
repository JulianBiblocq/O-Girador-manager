import React from 'react';

/**
 * Barre de contrôle de la feuille d'émargement :
 * recherche d'adhérent, filtre groupe convoqué et actions groupées Tous / Aucun.
 * Extrait de EventEmargementSection.jsx conformément à la Règle du Boy-Scout.
 */
export default function EventEmargementToolbar({
  searchQuery,
  setSearchQuery,
  caOnlyFilter,
  setCaOnlyFilter,
  isTargetGroupSpecific,
  targetGroupLabel,
  isAdmin,
  onCheckAllVisible,
  onUncheckAllVisible,
  t
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between">
      <div className="flex-1 relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('eventEmargementUi.searchPlaceholder')}
          className="theme-input text-xs w-full py-1 px-2.5 bg-white"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-2 top-1.5 text-stone-400 hover:text-stone-700 text-xs font-bold"
          >
            ✕
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {/* Filtre Groupe convoqué (CA / Bureau / Badge) */}
        <button
          type="button"
          onClick={() => setCaOnlyFilter(!caOnlyFilter)}
          className={`text-[9.5px] font-extrabold uppercase px-2 py-1 rounded border transition-all cursor-pointer ${
            caOnlyFilter
              ? 'bg-cordel-wood text-white border-encre-noire shadow-2xs'
              : 'bg-white text-stone-700 border-neutral-300 hover:bg-neutral-50'
          }`}
          title={t('eventEmargementUi.filterGroupTooltip')}
        >
          🔒 {t('eventEmargementUi.filterGroupBtn', {
            group: isTargetGroupSpecific ? targetGroupLabel : t('eventEmargementUi.caBureauDefaultLabel')
          })}
        </button>

        {isAdmin && (
          <div className="flex gap-1">
            <button
              type="button"
              onClick={onCheckAllVisible}
              className="text-[9px] font-bold px-2 py-1 bg-green-50 text-green-800 border border-green-300 rounded hover:bg-green-100 cursor-pointer"
              title={t('eventEmargementUi.checkAllTooltip')}
            >
              ✓ {t('common.all')}
            </button>
            <button
              type="button"
              onClick={onUncheckAllVisible}
              className="text-[9px] font-bold px-2 py-1 bg-neutral-100 text-stone-700 border border-neutral-300 rounded hover:bg-neutral-200 cursor-pointer"
              title={t('eventEmargementUi.uncheckAllTooltip')}
            >
              ✕ {t('agendaUi.noneOption')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
