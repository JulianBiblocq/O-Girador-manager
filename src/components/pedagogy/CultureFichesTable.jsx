import React, { useState, useMemo } from 'react';
import CordelCard from '../CordelCard';
import { useTranslation } from '../LanguageContext';
import {
  CULTURE_TABLE_THEME_FILTERS,
  matchesCultureTheme,
  getThemeBadgeLabel,
  extractCustomCultureThemes
} from './cultureFichesTableUtils';

/**
 * Tableau B du Pôle Pédagogie : Fiches Culture & Histoire avec barre de filtres thématiques.
 * Options par défaut : Tous, Orixás & Spiritualité, Musique & Nações, Histoire & Cortège, Cuisine & Recettes
 * + Détection dynamique de tout nouveau thème personnalisé.
 */
export default function CultureFichesTable({
  fiches = [],
  canWrite = false,
  onSelectDoc,
  onEditDoc,
  onDeleteDoc,
  onToggleHiddenDoc = null
}) {
  const { t } = useTranslation();
  const [selectedTheme, setSelectedTheme] = useState('all');
  const [togglingDocId, setTogglingDocId] = useState(null);

  // Bascule rapide 1 clic de la visibilité sur le Varal via la callable sécurisée existante
  const handleQuickToggleHidden = async (fiche) => {
    if (!onToggleHiddenDoc || !fiche?.id || togglingDocId === fiche.id) return;
    setTogglingDocId(fiche.id);
    try {
      await onToggleHiddenDoc(fiche);
    } finally {
      setTogglingDocId(null);
    }
  };

  // Extraction dynamique des thèmes personnalisés présents dans les fiches
  const customThemes = useMemo(() => extractCustomCultureThemes(fiches), [fiches]);

  // Fiches filtrées selon le thème sélectionné
  const filteredFiches = useMemo(() => {
    return fiches.filter(f => matchesCultureTheme(f, selectedTheme));
  }, [fiches, selectedTheme]);

  return (
    <CordelCard variant="default" useExtremeBorder={false} className="p-4 flex flex-col gap-3.5 text-left select-none">
      {/* 1. Barre de pastilles / boutons de filtres rapides (Pills Cordel) */}
      <div className="flex items-center gap-1.5 flex-wrap border-b border-dashed border-cordel-master-dark/15 pb-2.5">
        <button
          type="button"
          onClick={() => setSelectedTheme('all')}
          className={`px-2.5 py-1 text-[9.5px] font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border transition-all cursor-pointer ${
            selectedTheme === 'all'
              ? 'bg-cordel-master-dark text-[#FEF9E7] border-cordel-master-dark shadow-2xs font-extrabold'
              : 'bg-cordel-bg text-encre-noire/75 border-encre-noire/30 hover:border-encre-noire'
          }`}
        >
          {t('pedagogy.progress.tous')}{fiches.length})
        </button>

        {CULTURE_TABLE_THEME_FILTERS.map((filterItem) => (
          <button
            key={filterItem.id}
            type="button"
            onClick={() => setSelectedTheme(filterItem.id)}
            className={`px-2.5 py-1 text-[9.5px] font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border transition-all cursor-pointer ${
              selectedTheme === filterItem.id
                ? `${filterItem.activeClass} shadow-2xs font-extrabold`
                : 'bg-cordel-bg text-encre-noire/75 border-encre-noire/30 hover:border-encre-noire'
            }`}
          >
            {t(filterItem.labelKey)}
          </button>
        ))}

        {/* Thèmes dynamiques découverts dans les fiches */}
        {customThemes.map((th) => (
          <button
            key={th}
            type="button"
            onClick={() => setSelectedTheme(th)}
            className={`px-2 py-0.5 text-[9px] font-bold rounded border transition-all cursor-pointer ${
              selectedTheme === th
                ? 'bg-cordel-master-dark text-[#FEF9E7] border-cordel-master-dark shadow-2xs font-extrabold'
                : 'bg-cordel-bg text-encre-noire/70 border-encre-noire/30 hover:border-encre-noire'
            }`}
          >
            ✨ {th}
          </button>
        ))}
      </div>

      {/* 2. Tableau des fiches culturelles */}
      {filteredFiches.length === 0 ? (
        <div className="text-center py-8 text-xs font-bold text-cordel-master-dark/60">
          {t('pedagogy.progress.aucuneFicheCulturelleTrouvee')}{selectedTheme !== 'all' ? selectedTheme : t('pedagogy.progress.toutes')}).
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="min-w-full divide-y divide-cordel-master-dark/15 text-xs text-left">
            <thead>
              <tr className="bg-cordel-master-dark/5 text-[9px] font-black uppercase tracking-wider text-cordel-master-dark">
                <th className="px-3 py-2">{t('documents.thCultureTitle')}</th>
                <th className="px-3 py-2">{t('documents.thThemeStamp')}</th>
                <th className="px-3 py-2 text-right">{t('pedagogy.progress.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cordel-master-dark/10 font-semibold">
              {filteredFiches.map((fiche) => {
                const theme = fiche.themeCulture || fiche.categorieFiche || fiche.theme || '';
                const isHidden = fiche.isHidden === true;
                const isToggling = togglingDocId === fiche.id;

                return (
                  <tr
                    key={fiche.id}
                    className={
                      isHidden
                        ? 'bg-[var(--color-cordel-ocre,#c05621)]/5 hover:bg-[var(--color-cordel-ocre,#c05621)]/10 transition-colors'
                        : 'hover:bg-cordel-bg/40 transition-colors'
                    }
                  >
                    <td className="px-3 py-2 font-bold text-encre-noire flex items-center gap-2">
                      <span className="text-sm">📖</span>
                      <button
                        type="button"
                        onClick={() => onSelectDoc && onSelectDoc(fiche)}
                        className="text-left font-bold hover:underline hover:text-cordel-wood truncate max-w-sm cursor-pointer"
                      >
                        {fiche.titre || t('pedagogy.progress.ficheSansTitre')}
                      </button>
                      {isHidden && (
                        <span
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--color-cordel-ocre,#c05621)]/50 bg-[var(--color-cordel-ocre,#c05621)]/15 text-[var(--color-cordel-ocre,#c05621)] text-[8.5px] font-black uppercase tracking-wider shrink-0"
                          title={t('studioVaralUi.bookletHiddenTitle')}
                        >
                          <span>🙈</span>
                          <span>{t('studioVaralUi.bookletHiddenBadge')}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="theme-stamp-badge theme-stamp-badge-wood text-[8.5px] tracking-wider border-dashed">
                        {getThemeBadgeLabel(theme, t)}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectDoc && onSelectDoc(fiche)}
                        className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-cordel-bg border border-encre-noire shadow-2xs hover:bg-white cursor-pointer"
                        title={t('pedagogy.progress.consulterLaFicheCulturelle')}
                      >{t('documents.btnConsult')}</button>
                      {canWrite && (
                        <>
                          {onToggleHiddenDoc && (
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => handleQuickToggleHidden(fiche)}
                              className={`px-2 py-0.5 text-[9px] font-black uppercase rounded border shadow-2xs transition-all cursor-pointer disabled:opacity-50 ${
                                isHidden
                                  ? 'bg-[var(--color-cordel-vert,#2d6a4f)]/15 text-[var(--color-cordel-vert,#2d6a4f)] border-[var(--color-cordel-vert,#2d6a4f)] hover:bg-[var(--color-cordel-vert,#2d6a4f)]/25'
                                  : 'bg-[var(--color-cordel-ocre,#c05621)]/15 text-[var(--color-cordel-ocre,#c05621)] border-[var(--color-cordel-ocre,#c05621)] hover:bg-[var(--color-cordel-ocre,#c05621)]/25'
                              }`}
                              title={isHidden ? t('studioVaralUi.docStatusShowTitle') : t('studioVaralUi.docStatusHideTitle')}
                              aria-label={isHidden ? t('studioVaralUi.docStatusShowBtn') : t('studioVaralUi.docStatusHideBtn')}
                            >
                              {isToggling ? '⏳' : (isHidden ? '👁️' : '🙈')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditDoc && onEditDoc(fiche)}
                            className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-amber-100 border border-amber-900 shadow-2xs hover:bg-amber-200 cursor-pointer"
                            title={t('pedagogy.progress.editerLeTexteExplicatifEt')}
                          >{t('documents.btnEditTextQcm')}</button>
                          <button
                            type="button"
                            onClick={() => onDeleteDoc && onDeleteDoc(fiche)}
                            className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-red-100 text-red-900 border border-red-900 shadow-2xs hover:bg-red-200 cursor-pointer"
                            title={t('pedagogy.progress.supprimerLaFiche')}
                          >
                            🗑️
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </CordelCard>
  );
}
