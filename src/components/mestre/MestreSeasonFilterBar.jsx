// Barre de filtres de saison Mestre (panneau gauche) et témoin de statut par ligne.
import React from 'react';
import { useTranslation } from '../LanguageContext';

const SEASON_FILTERS = [
  {
    key: 'saison',
    icon: '🟢',
    labelKey: 'mestre.repertoire.seasonFilterProgram',
    activeClass:
      'bg-[var(--color-cordel-vert)] text-[var(--theme-bg)] border-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)]'
  },
  {
    key: 'chantier',
    icon: '🟡',
    labelKey: 'mestre.repertoire.seasonFilterPreparation',
    activeClass:
      'bg-[var(--color-cordel-ocre)] text-[var(--theme-bg)] border-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)]'
  },
  {
    key: 'archive',
    icon: '⚪',
    labelKey: 'mestre.repertoire.seasonFilterArchived',
    activeClass:
      'bg-[var(--color-cordel-bleu-ardoise)] text-[var(--theme-bg)] border-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)]'
  },
  {
    key: 'all',
    icon: '',
    labelKey: 'mestre.repertoire.seasonFilterAll',
    activeClass:
      'bg-cordel-wood text-[var(--theme-bg)] border-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)]'
  }
];

const SEASON_DOT_MAP = {
  saison: '🟢',
  chantier: '🟡',
  archive: '⚪'
};

/**
 * Rend le témoin discret combinant statut de saison et maturité artistique sur une ligne de liste.
 * Destiné au prop `renderItemStatusDot` de RepertoirePieceListPanel.
 */
export function renderMestreItemStatus(piece) {
  if (!piece) return null;
  const seasonDot = SEASON_DOT_MAP[piece.statutSaison] || '🟢';
  const isReady = piece.etatValidation === 'pret';

  return (
    <span className="inline-flex items-center gap-1 shrink-0">
      <span className="text-[10px] leading-none" aria-hidden="true">
        {seasonDot}
      </span>
      <span
        className={`text-[9px] font-black px-1 py-0.2 rounded border leading-tight ${
          isReady
            ? 'border-[var(--color-cordel-vert)] text-[var(--color-cordel-vert)] bg-cordel-bg'
            : 'border-[var(--color-cordel-ocre)] text-[var(--color-cordel-ocre)] bg-cordel-bg'
        }`}
      >
        {isReady ? '✓' : '…'}
      </span>
    </span>
  );
}

/**
 * Filtres compacts par statut de saison avec compteurs dynamiques (slot `listFiltersSlot`).
 */
export default function MestreSeasonFilterBar({
  seasonFilter = 'saison',
  onChangeSeason,
  seasonCounts = { saison: 0, chantier: 0, archive: 0, all: 0 }
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center gap-1 select-none">
      {SEASON_FILTERS.map((item) => {
        const isActive = seasonFilter === item.key;
        const count = seasonCounts[item.key] ?? 0;

        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChangeSeason && onChangeSeason(item.key)}
            className={`px-2 py-1 text-[10px] font-black uppercase tracking-tight rounded border transition-all cursor-pointer inline-flex items-center gap-1 ${
              isActive
                ? item.activeClass
                : 'bg-cordel-bg-light hover:bg-cordel-hover text-encre-noire/80 border-encre-noire/25'
            }`}
          >
            {item.icon && <span className="text-[9px]">{item.icon}</span>}
            <span>{t(item.labelKey)}</span>
            <span className="opacity-80">({count})</span>
          </button>
        );
      })}
    </div>
  );
}
