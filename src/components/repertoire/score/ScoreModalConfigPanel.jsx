/**
 * Panneau repliable de configuration « à la carte » de la modale Partition A4 :
 * regroupe `ScorePupitreSelector` et `ScoreSheetToolbar`.
 */
import React from 'react';
import ScorePupitreSelector from './ScorePupitreSelector';
import ScoreSheetToolbar from './ScoreSheetToolbar';

/**
 * Affiche la sélection de pupitres et la barre d'options solfégiques sous l'en-tête.
 */
export default function ScoreModalConfigPanel({
  availablePupitres,
  defaultSelectedPupitres,
  hasVocalPatterns,
  filters,
  displayState,
  clefMode,
  onChangeClefMode,
  notation,
  onChangeNotation,
  onChangeViewMode,
}) {
  if (availablePupitres.length === 0) return null;

  return (
    <div className="px-3 py-2 bg-[var(--cordel-card-bg)]/80 border-b border-[var(--cordel-wood)]/25 flex flex-col gap-1.5 shrink-0">
      <ScorePupitreSelector
        availablePupitres={availablePupitres}
        selectedPupitres={filters.selectedPupitres}
        defaultSelectedPupitres={defaultSelectedPupitres}
        hasUserInstrumentMatch={filters.hasUserInstrumentMatch}
        hasVocal={hasVocalPatterns}
        hasPercussion={availablePupitres.some((p) => p.kind === 'percussion')}
        onTogglePupitre={filters.togglePupitre}
        onPresetAll={filters.applyPresetAll}
        onPresetVocalAndMine={filters.applyPresetVocalAndMine}
        onPresetPercOnly={filters.applyPresetPercOnly}
        onPresetVocalOnly={filters.applyPresetVocalOnly}
      />
      <ScoreSheetToolbar
        displayState={displayState}
        repeatMode={filters.repeatMode}
        onChangeRepeatMode={filters.setRepeatMode}
        showBula={filters.showBula}
        onToggleBula={filters.setShowBula}
        alfaiasMode={filters.alfaiasMode}
        onToggleAlfaiaUnison={() =>
          filters.setAlfaiasMode((m) => (m === 'auto_unison' ? 'separate' : 'auto_unison'))
        }
        isLeftHanded={filters.isLeftHanded}
        onToggleLeftHanded={() => filters.setIsLeftHanded((v) => !v)}
        selectedHasPercussion={filters.selectedHasPercussion}
        hasMultipleAlfaias={filters.hasMultipleAlfaias}
        hasHandedPercussion={filters.hasHandedPercussion}
        clefMode={clefMode}
        onChangeClefMode={onChangeClefMode}
        notation={notation}
        onChangeNotation={onChangeNotation}
        onChangeViewMode={onChangeViewMode}
      />
    </div>
  );
}
