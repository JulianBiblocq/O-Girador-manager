/**
 * ToadaScoreSheetModal.jsx
 * Modale autonome A4 Portrait N&B (Partition unifiée Chant + Percussions / Percussions seules /
 * Tablature 4 Étages créateur) avec configurateur « à la carte », Bula et export MuseScore 4.
 */
import React, { useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '../LanguageContext';
import { useUnifiedScoreSheet } from '../../hooks/useUnifiedScoreSheet';
import { renderFilledVocalTabPortraitHTML } from '../../utils/vocal-score/filledVocalTabRenderer';
import { resolveScoreModalDisplayState } from '../../utils/vocal-score/scoreCreatorAccessHelper';
import { printOrganizadorHtmlDocument } from '../../utils/vocalPaperSheetPrinter';
import ToadaScoreSheetActions, { ToadaScoreSheetHeader } from './ToadaScoreSheetActions';
import ScoreModalConfigPanel from './score/ScoreModalConfigPanel';

export default function ToadaScoreSheetModal({
  isOpen,
  onClose,
  piece = null,
  toadaDoc = null,
  groupId = null,
  creatorMode = false,
  signalsCatalog = [],
  userInstrument = '',
  userProfile = null,
}) {
  const { t, locale } = useTranslation();
  const [viewMode, setViewMode] = useState('two_staves');
  const [clefMode, setClefMode] = useState('auto');
  const [notation, setNotation] = useState('letters');
  const [filtersOpen, setFiltersOpen] = useState(true);

  const handlePackLoaded = useCallback(
    (res) => setViewMode(creatorMode && res?.pack?.patterns?.length > 0 && !res.hasMelodicPack ? 'tab_4e' : 'two_staves'),
    [creatorMode]
  );

  const {
    loading,
    scoreState,
    unifiedPreviewHtml,
    hasVocalPatterns,
    hasPercussionScore,
    canExportMusicXml,
    availablePupitres,
    defaultSelectedPupitres,
    filters,
    exportScoreMusicXml,
  } = useUnifiedScoreSheet({
    isOpen,
    piece,
    toadaDoc,
    groupId,
    signalsCatalog,
    userInstrument,
    userProfile,
    locale,
    clefMode,
    onPackLoaded: handlePackLoaded,
  });

  const displayState = useMemo(
    () => resolveScoreModalDisplayState({ creatorMode, viewMode, clefMode, hasVocal: hasVocalPatterns }),
    [creatorMode, viewMode, clefMode, hasVocalPatterns]
  );

  const previewHtml = useMemo(() => {
    if (displayState.effectiveViewMode === 'tab_4e' && displayState.showNotationSelector && scoreState.pack && hasVocalPatterns) {
      return renderFilledVocalTabPortraitHTML(scoreState.pack, { notation, lang: locale === 'pt' ? 'br' : 'fr' }).html;
    }
    return unifiedPreviewHtml;
  }, [displayState.effectiveViewMode, displayState.showNotationSelector, scoreState.pack, hasVocalPatterns, notation, locale, unifiedPreviewHtml]);

  if (!isOpen || typeof document === 'undefined') return null;

  const title = toadaDoc?.titre || piece?.titre || scoreState.pack?.title || 'Toada';
  const showRhythmFallback = !loading && !scoreState.hasMelodicPack && hasVocalPatterns && filters.selectedHasVocal;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-3 bg-black/65 backdrop-blur-xs select-none" onClick={onClose}>
      <div className="relative w-full max-w-5xl max-h-[94vh] flex flex-col bg-[var(--cordel-bg)] text-[var(--cordel-text)] rounded-lg shadow-2xl border-2 border-[var(--cordel-wood)] text-left overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <ToadaScoreSheetHeader titlePrefix={t(displayState.titleKey)} title={title} onClose={onClose} />

        <div className="px-3 py-1.5 bg-[var(--cordel-card-bg)] border-b border-[var(--cordel-wood)]/30 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="px-2 py-1 rounded border border-[var(--cordel-border)]/40 bg-[var(--cordel-master-bg)] hover:bg-[var(--cordel-hover-bg)] font-bold text-[11px] cursor-pointer"
          >
            {filtersOpen ? '▾ ' : '▸ '}{t('repertoire.scoreFiltersToggle')} ({filters.selectedPupitres.length}/{availablePupitres.length || 1})
          </button>

          <ToadaScoreSheetActions
            printDisabled={!previewHtml}
            exportDisabled={!canExportMusicXml}
            onPrint={() => printOrganizadorHtmlDocument(previewHtml)}
            onExportMusicXml={() => exportScoreMusicXml({ title })}
          />
        </div>

        {filtersOpen && displayState.showModeSwitcher !== undefined && (
          <ScoreModalConfigPanel
            availablePupitres={availablePupitres}
            defaultSelectedPupitres={defaultSelectedPupitres}
            hasVocalPatterns={hasVocalPatterns}
            filters={filters}
            displayState={displayState}
            clefMode={clefMode}
            onChangeClefMode={setClefMode}
            notation={notation}
            onChangeNotation={setNotation}
            onChangeViewMode={setViewMode}
          />
        )}

        {showRhythmFallback && (
          <div className="px-3 py-1 bg-[var(--color-cordel-ocre)]/15 text-[var(--cordel-text)] border-b border-[var(--color-cordel-ocre)]/40 text-[11px] font-bold shrink-0">
            {t('repertoire.scoreRhythmFallbackNotice')}
          </div>
        )}

        <div className="flex-1 min-h-0 bg-[var(--cordel-hover-bg)] p-2 sm:p-3 overflow-y-auto flex items-center justify-center">
          {loading ? (
            <p className="text-xs font-bold text-[var(--cordel-text)]">{t('repertoire.scoreLoadingNotice')}</p>
          ) : !previewHtml ? (
            <p className="text-xs font-bold text-[var(--cordel-text)] p-6 bg-[var(--cordel-card-bg)] rounded border border-[var(--cordel-wood)]/40">
              {t(!hasVocalPatterns && hasPercussionScore ? 'repertoire.scoreInstrumentalDetectedNotice' : 'repertoire.scoreEmptyNotice')}
            </p>
          ) : (
            <iframe title={t('repertoireUi.scoreIframeTitle', { title })} srcDoc={previewHtml} className="w-full h-[64vh] sm:h-[70vh] bg-white text-black rounded shadow-md border border-[var(--cordel-border)]/40" />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
