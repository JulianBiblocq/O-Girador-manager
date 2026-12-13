/**
 * Barre de filtrage et d'actions groupées pour la liste des membres (`SystemUserList.jsx`).
 * Extrait conformément à la loi des lignes utiles (< 220 L utiles).
 */

import React from 'react';
import { useTranslation } from '../LanguageContext';

export default function SystemUserFilterBar({
  statusFilter,
  setStatusFilter,
  activeCount,
  archivedCount,
  totalCount,
  searchTerm,
  setSearchTerm,
  onToggleAll
}) {
  const { t } = useTranslation();
  return (
    <>
      {/* Barre d'onglets de statut : Actifs / Archivés / Tous */}
      <div className="flex items-center gap-2 mb-3 select-none flex-wrap">
        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className={`px-3 py-1.5 rounded text-xs font-black uppercase tracking-wider border transition-all cursor-pointer flex items-center gap-1.5 ${
            statusFilter === 'active'
              ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716]'
              : 'bg-cordel-bg-light hover:bg-neutral-200 text-encre-noire border-cordel-master-dark/30'
          }`}
        >
          <span>👥 {t('adminMembersUi.filterActiveTab')}</span>
          <span
            className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
              statusFilter === 'active' ? 'bg-white/25 text-white' : 'bg-black/10 text-encre-noire'
            }`}
          >
            {activeCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('archived')}
          className={`px-3 py-1.5 rounded text-xs font-black uppercase tracking-wider border transition-all cursor-pointer flex items-center gap-1.5 ${
            statusFilter === 'archived'
              ? 'bg-cordel-wood text-white border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716]'
              : 'bg-cordel-bg-light hover:bg-neutral-200 text-encre-noire border-cordel-master-dark/30'
          }`}
        >
          <span>🗄️ {t('adminMembersUi.filterArchivedTab')}</span>
          <span
            className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
              statusFilter === 'archived' ? 'bg-white/25 text-white' : 'bg-black/10 text-encre-noire'
            }`}
          >
            {archivedCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`px-3 py-1.5 rounded text-xs font-black uppercase tracking-wider border transition-all cursor-pointer flex items-center gap-1.5 ${
            statusFilter === 'all'
              ? 'bg-cordel-master-dark text-white border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716]'
              : 'bg-cordel-bg-light hover:bg-neutral-200 text-encre-noire border-cordel-master-dark/30'
          }`}
        >
          <span>{t('adminMembersUi.allLabel')}</span>
          <span
            className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
              statusFilter === 'all' ? 'bg-white/25 text-white' : 'bg-black/10 text-encre-noire'
            }`}
          >
            {totalCount}
          </span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-center gap-3 mb-4 bg-cordel-bg-light p-3 rounded border border-cordel-master-dark/20">
        <div className="flex-1 w-full relative">
          <input
            type="text"
            placeholder={t('adminMembersUi.searchMemberPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ paddingLeft: '2.5rem', paddingRight: '2rem' }}
            className="theme-input w-full text-sm font-bold py-2"
          />
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm opacity-50 pointer-events-none select-none">🔍</span>
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-700 cursor-pointer font-bold"
              title={t('trombiUi.clearSearchTitle')}
            >
              ✕
            </button>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleAll(true)}
            className="text-[10px] font-black uppercase bg-cordel-bg border border-encre-noire px-3 py-1.5 rounded shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer hover:bg-neutral-200"
          >
            {t('adminMembersUi.expandAllBtn')}
          </button>
          <button
            type="button"
            onClick={() => onToggleAll(false)}
            className="text-[10px] font-black uppercase bg-cordel-bg border border-encre-noire px-3 py-1.5 rounded shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer hover:bg-neutral-200"
          >
            {t('adminMembersUi.collapseAllBtn')}
          </button>
        </div>
      </div>
    </>
  );
}
