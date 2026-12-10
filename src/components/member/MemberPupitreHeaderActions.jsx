// Slot d'actions d'en-tête du pupitre côté Adhérent : sélecteur de confort canonique + demande de révision.
import React from 'react';
import {
  COMFORT_OPTIONS,
  normalizeComfortLevel
} from '../../utils/repertoirePupitreUtils';
import { useTranslation } from '../LanguageContext';

/**
 * Actions rapides de l'adhérent dans l'en-tête fixe du pupitre Répertoire.
 * Lit les valeurs historiques (1..4) ou canoniques et écrit exclusivement les clés canoniques
 * ('decouverte' | 'pratique' | 'alaise' | 'referent' | null) synchronisées avec MonCarnetAisance.
 *
 * @param {Object} props
 * @param {string} props.pieceId - Identifiant du morceau sélectionné
 * @param {string|number|null} [props.comfortLevel=null] - Niveau de confort actuel
 * @param {boolean} [props.isRevisionRequested=false] - État de la demande de révision
 * @param {Function} props.onSetComfortLevel - Callback (pieceId, canonicalKey | null)
 * @param {Function} props.onToggleRevision - Callback (pieceId)
 */
export default function MemberPupitreHeaderActions({
  pieceId,
  comfortLevel = null,
  isRevisionRequested = false,
  onSetComfortLevel,
  onToggleRevision
}) {
  const { t } = useTranslation();
  const activeComfort = normalizeComfortLevel(comfortLevel);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Sélecteur de confort 4 paliers synchronisé avec MonCarnetAisance */}
      <div className="flex items-center gap-1" role="group" aria-label={t('pedagogy.aisanceTitle')}>
        {COMFORT_OPTIONS.map((option) => {
          const isSelected = activeComfort === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => onSetComfortLevel && onSetComfortLevel(pieceId, isSelected ? null : option.key)}
              title={t(option.labelKey)}
              aria-pressed={isSelected}
              className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded text-sm border-2 transition-all cursor-pointer select-none ${
                isSelected
                  ? 'bg-[var(--color-cordel-vert)] text-[var(--theme-bg)] border-encre-noire scale-105 shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)]'
                  : 'bg-cordel-bg-light border-encre-noire/25 hover:bg-cordel-hover opacity-75 hover:opacity-100'
              }`}
            >
              <span>{option.icon}</span>
            </button>
          );
        })}
      </div>

      {/* Bouton compact de demande de révision au Mestre */}
      <button
        type="button"
        onClick={() => onToggleRevision && onToggleRevision(pieceId)}
        aria-pressed={isRevisionRequested}
        className={`px-2.5 py-1.5 text-xs font-black rounded border-2 transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-2xs select-none ${
          isRevisionRequested
            ? 'bg-[var(--color-cordel-ocre)] text-[var(--theme-bg)] border-encre-noire'
            : 'bg-cordel-bg-light border-encre-noire/25 text-encre-noire hover:bg-cordel-hover'
        }`}
      >
        <span>🙋</span>
        <span>
          {isRevisionRequested
            ? t('pedagogy.revisionRequestedNotice')
            : t('pedagogy.requestRevisionBtn')}
        </span>
      </button>
    </div>
  );
}
