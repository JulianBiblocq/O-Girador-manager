import React from 'react';
import { toGuideLocale } from '../../data/guide';

/**
 * En-tête de la modale du Manuel Interactif (titre, onglets Organizador/Mostrador, recherche, visites).
 */
export default function InteractiveManualHeader({
  activeApp,
  onSwitchApp,
  searchQuery,
  onChangeSearch,
  onRestartTours,
  onClose,
  t
}) {
  return (
    <header className="px-4 py-3 border-b-2 border-encre-noire bg-[#faf4e6] flex flex-col gap-2.5 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-left">
          <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-cordel-wood flex items-center gap-2">
            <span>📖</span>
            <span>{t('guideManual.modalTitle')}</span>
          </h3>
          <p className="text-[10.5px] font-bold text-encre-noire/65">
            {t('guideManual.modalSubtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onRestartTours}
            className="px-2.5 py-1 rounded border-2 border-encre-noire bg-white hover:bg-amber-50 text-[10px] font-black uppercase tracking-wider cursor-pointer shadow-[1.5px_1.5px_0px_0px_#181716]"
          >
            🧭 {t('guideManual.restartToursBtn')}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="w-8 h-8 rounded border-2 border-encre-noire bg-white hover:bg-stone-100 font-black cursor-pointer shadow-[1.5px_1.5px_0px_0px_#181716]"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          {['organizador', 'mostrador'].map((appId) => {
            const isSelected = activeApp === appId;
            return (
              <button
                key={appId}
                type="button"
                onClick={() => onSwitchApp(appId)}
                className={`px-3 py-1.5 rounded border-2 border-encre-noire text-[11px] font-black uppercase tracking-wide cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-[#c05621] text-white shadow-none'
                    : 'bg-white text-encre-noire hover:bg-amber-50 shadow-[1.5px_1.5px_0px_0px_#181716]'
                }`}
              >
                {appId === 'organizador'
                  ? t('guideManual.tabOrganizador')
                  : t('guideManual.tabMostrador')}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 flex-1">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder={t('guideManual.searchPlaceholder')}
            className="w-full px-3 py-1.5 rounded border-2 border-encre-noire/40 focus:border-encre-noire bg-white text-xs text-encre-noire outline-hidden"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              className="px-2 py-1.5 rounded border border-encre-noire/40 bg-white text-[10px] font-black cursor-pointer shrink-0"
            >
              {t('guideManual.searchClear')}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

/** Barre latérale des pôles du Manuel Interactif. */
export function InteractiveManualSidebar({ poles = [], activePoleId, hasSearch, onSelectPole, locale = 'fr' }) {
  const lang = toGuideLocale(locale);
  return (
    <aside className="md:w-64 shrink-0 border-b-2 md:border-b-0 md:border-r-2 border-encre-noire/25 bg-[#faf4e6]/80 p-2.5 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto">
      {poles.map((pole) => {
        const isSelected = !hasSearch && pole.id === activePoleId;
        return (
          <button
            key={pole.id}
            type="button"
            onClick={() => onSelectPole(pole.id)}
            className={`shrink-0 md:w-full text-left px-2.5 py-2 rounded border-2 transition-all cursor-pointer flex items-center justify-between gap-2 ${
              isSelected
                ? 'bg-[#2d6a4f] text-white border-encre-noire shadow-none'
                : 'bg-white text-encre-noire border-encre-noire/25 hover:border-encre-noire'
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="text-[10px] font-mono font-black opacity-75 shrink-0">
                {pole.num}
              </span>
              <span className="text-[11px] font-bold truncate">
                {pole.title?.[lang] || pole.title?.fr}
              </span>
            </span>
            {pole.cards.length > 0 && (
              <span className="text-[10px] font-mono font-black opacity-80 shrink-0">
                {pole.cards.length}
              </span>
            )}
          </button>
        );
      })}
    </aside>
  );
}
