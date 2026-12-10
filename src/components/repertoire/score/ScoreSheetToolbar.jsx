/**
 * Barre d'options solfégiques compacte (Condensé/Déplié, Bula, Alfaias Unisson, Gaucher)
 * ouverte à tous les utilisateurs, plus sélecteurs Partition/Tab 4E & Clé/Notation en `creatorMode`.
 */
import React from 'react';
import { useTranslation } from '../../LanguageContext';

const BTN_BASE = 'px-2 py-0.5 rounded border text-[11px] font-bold transition-colors cursor-pointer select-none';
const BTN_IDLE = `${BTN_BASE} bg-[var(--cordel-master-bg)] text-[var(--cordel-text)] border-[var(--cordel-border)]/35 hover:bg-[var(--cordel-hover-bg)]`;
const BTN_ACT = `${BTN_BASE} bg-[var(--cordel-wood)] text-white border-[var(--cordel-wood)]`;

/**
 * Barre de réglages visuels et créateurs pour la modale Partition A4.
 */
export default function ScoreSheetToolbar({
  displayState,
  repeatMode,
  onChangeRepeatMode,
  showBula,
  onToggleBula,
  alfaiasMode,
  onToggleAlfaiaUnison,
  isLeftHanded,
  onToggleLeftHanded,
  selectedHasPercussion = false,
  hasMultipleAlfaias = false,
  hasHandedPercussion = false,
  clefMode,
  onChangeClefMode,
  notation,
  onChangeNotation,
  onChangeViewMode,
}) {
  const { t } = useTranslation();
  const isTab4E = displayState.effectiveViewMode === 'tab_4e';

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      {!isTab4E && displayState.showRepeatModeToggle && (
        <div className="inline-flex items-center rounded border border-[var(--cordel-border)]/35 overflow-hidden">
          <button
            type="button"
            onClick={() => onChangeRepeatMode('condensed')}
            className={`px-2 py-0.5 font-bold cursor-pointer transition-colors ${repeatMode === 'condensed' ? 'bg-[var(--cordel-wood)] text-white' : 'bg-[var(--cordel-master-bg)] text-[var(--cordel-text)] hover:bg-[var(--cordel-hover-bg)]'}`}
          >
            {t('repertoire.scoreRepeatCondensed')}
          </button>
          <button
            type="button"
            onClick={() => onChangeRepeatMode('unfolded')}
            className={`px-2 py-0.5 font-bold cursor-pointer transition-colors ${repeatMode === 'unfolded' ? 'bg-[var(--cordel-wood)] text-white' : 'bg-[var(--cordel-master-bg)] text-[var(--cordel-text)] hover:bg-[var(--cordel-hover-bg)]'}`}
          >
            {t('repertoire.scoreRepeatUnfolded')}
          </button>
        </div>
      )}

      {!isTab4E && selectedHasPercussion && displayState.showBulaToggle && (
        <label className={`${showBula ? BTN_ACT : BTN_IDLE} inline-flex items-center gap-1`}>
          <input
            type="checkbox"
            checked={showBula}
            onChange={(e) => onToggleBula(e.target.checked)}
            className="accent-[var(--color-cordel-vert)] cursor-pointer"
          />
          <span>{t('repertoire.scoreOptionBula')}</span>
        </label>
      )}

      {!isTab4E && hasMultipleAlfaias && displayState.showAlfaiaUnisonToggle && (
        <button
          type="button"
          onClick={onToggleAlfaiaUnison}
          className={alfaiasMode === 'auto_unison' ? BTN_ACT : BTN_IDLE}
        >
          {t('repertoire.scoreOptionAlfaiaUnison')}
        </button>
      )}

      {!isTab4E && hasHandedPercussion && displayState.showLeftHandedToggle && (
        <button
          type="button"
          onClick={onToggleLeftHanded}
          className={isLeftHanded ? BTN_ACT : BTN_IDLE}
        >
          {t('repertoire.scoreOptionLeftHanded')}
        </button>
      )}

      {displayState.showModeSwitcher && (
        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={() => onChangeViewMode('two_staves')}
            className={!isTab4E ? BTN_ACT : BTN_IDLE}
          >
            {t('repertoire.scoreModeUnified')}
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('tab_4e')}
            className={isTab4E ? BTN_ACT : BTN_IDLE}
          >
            {t('repertoire.scoreModeTab4E')}
          </button>

          {displayState.showClefSelector && (
            <div className="flex items-center gap-1">
              <span className="font-bold text-[var(--cordel-text)]/80">{t('repertoire.scoreClefLabel')}</span>
              {[['auto', 'scoreClefAuto'], ['treble', 'scoreClefTreble'], ['treble_8vb', 'scoreClefTreble8vb']].map(([val, key]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChangeClefMode(val)}
                  className={clefMode === val ? BTN_ACT : BTN_IDLE}
                >
                  {t(`repertoire.${key}`)}
                </button>
              ))}
            </div>
          )}

          {displayState.showNotationSelector && (
            <div className="flex items-center gap-1">
              <span className="font-bold text-[var(--cordel-text)]/80">{t('repertoire.scoreNotationLabel')}</span>
              {[['letters', 'scoreNotationLetters'], ['solfege', 'scoreNotationSolfege'], ['degrees', 'scoreNotationDegrees']].map(([val, key]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChangeNotation(val)}
                  className={notation === val ? BTN_ACT : BTN_IDLE}
                >
                  {t(`repertoire.${key}`)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
