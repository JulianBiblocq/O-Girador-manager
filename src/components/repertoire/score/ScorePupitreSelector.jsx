/**
 * Sélecteur de pupitres « à la carte » et raccourcis 1 clic (Ensemble complet,
 * Chant + Mon instrument, Percussions seules, Chant seul) aux variables sémantiques Cordel.
 */
import React from 'react';
import { useTranslation } from '../../LanguageContext';

const CHIP_BASE = 'px-2 py-0.5 rounded border text-[11px] font-bold transition-colors cursor-pointer select-none';
const CHIP_IDLE = `${CHIP_BASE} bg-[var(--cordel-master-bg)] text-[var(--cordel-text)] border-[var(--cordel-border)]/35 hover:bg-[var(--cordel-hover-bg)]`;
const CHIP_ACT = `${CHIP_BASE} bg-[var(--cordel-wood)] text-white border-[var(--cordel-wood)]`;
const PRESET_IDLE = `${CHIP_BASE} bg-[var(--cordel-bg)] text-[var(--cordel-text)] border-[var(--cordel-border)]/45 hover:bg-[var(--cordel-hover-bg)]`;
const PRESET_ACT = `${CHIP_BASE} bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]`;

function sameSelection(a = [], b = []) {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * Barre de raccourcis rapides et de puces cochables par pupitre.
 */
export default function ScorePupitreSelector({
  availablePupitres = [],
  selectedPupitres = [],
  defaultSelectedPupitres = [],
  hasUserInstrumentMatch = false,
  hasVocal = false,
  hasPercussion = false,
  onTogglePupitre,
  onPresetAll,
  onPresetVocalAndMine,
  onPresetPercOnly,
  onPresetVocalOnly,
}) {
  const { t } = useTranslation();
  if (availablePupitres.length === 0) return null;

  const allIds = availablePupitres.map((p) => p.id);
  const percIds = availablePupitres.filter((p) => p.kind === 'percussion').map((p) => p.id);
  const vocalIds = availablePupitres.filter((p) => p.kind === 'vocal').map((p) => p.id);
  const isAll = sameSelection(selectedPupitres, allIds);
  const isMine = hasUserInstrumentMatch && sameSelection(selectedPupitres, defaultSelectedPupitres);
  const isPercOnly = hasVocal && hasPercussion && sameSelection(selectedPupitres, percIds);
  const isVocalOnly = hasVocal && hasPercussion && sameSelection(selectedPupitres, vocalIds);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] font-black uppercase tracking-wide text-[var(--cordel-text)]/80 mr-1">
          {t('repertoire.scorePupitresLabel')}
        </span>

        {availablePupitres.length > 1 && (
          <button
            type="button"
            onClick={onPresetAll}
            className={isAll ? PRESET_ACT : PRESET_IDLE}
          >
            {t('repertoire.scorePresetAll')}
          </button>
        )}

        {hasUserInstrumentMatch && (
          <button
            type="button"
            onClick={onPresetVocalAndMine}
            className={isMine ? PRESET_ACT : PRESET_IDLE}
          >
            {t(hasVocal ? 'repertoire.scorePresetVocalAndMine' : 'repertoire.scorePresetMyInstrument')}
          </button>
        )}

        {hasVocal && hasPercussion && (
          <>
            <button
              type="button"
              onClick={onPresetPercOnly}
              className={isPercOnly ? PRESET_ACT : PRESET_IDLE}
            >
              {t('repertoire.scorePresetPercOnly')}
            </button>
            <button
              type="button"
              onClick={onPresetVocalOnly}
              className={isVocalOnly ? PRESET_ACT : PRESET_IDLE}
            >
              {t('repertoire.scorePresetVocalOnly')}
            </button>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {availablePupitres.map((pup) => {
          const checked = selectedPupitres.includes(pup.id);
          const isLastActive = checked && selectedPupitres.length <= 1;
          return (
            <button
              key={pup.id}
              type="button"
              aria-pressed={checked}
              disabled={isLastActive}
              onClick={() => onTogglePupitre(pup.id)}
              className={`${checked ? CHIP_ACT : CHIP_IDLE} ${isLastActive ? 'opacity-85 cursor-not-allowed' : ''}`}
            >
              {checked ? '✓ ' : ''}{pup.displayName}
            </button>
          );
        })}
      </div>
    </div>
  );
}
