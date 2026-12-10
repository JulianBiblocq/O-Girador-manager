// Ligne compacte d'un morceau dans le panneau gauche (liste 1/3) du Répertoire.
import React from 'react';
import {
  XiloScroll,
  XiloDocument,
  XiloDrum,
  XiloTimeline,
  XiloBook
} from '../XiloIcons';
import {
  computePieceResourceSummary,
  getComfortOption
} from '../../utils/repertoirePupitreUtils';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { useTranslation } from '../LanguageContext';

/**
 * Affiche un morceau dans la liste compacte du Répertoire avec ses témoins visuels discrets.
 * Tolère les morceaux minimalistes (titre seul) sans afficher de ligne vide.
 */
export default function RepertoirePieceListItem({
  piece,
  displayTitle = '',
  isSelected = false,
  onSelect,
  mode = 'member',
  trainings = [],
  comfortLevel = null,
  isRevisionRequested = false,
  renderItemStatusDot = null
}) {
  const { t } = useTranslation();
  const resolvedTitle = displayTitle || extractPieceDisplayTitle(piece, t('repertoire.untitledPiece'));
  const summary = computePieceResourceSummary(piece, { trainings, mode });
  const hasNotation = summary.hasTablature || summary.hasScore;
  const hasIndicators =
    summary.hasToada ||
    hasNotation ||
    summary.hasSequencer ||
    summary.hasVideos ||
    summary.hasCulture;
  const comfortOpt = mode === 'member' ? getComfortOption(comfortLevel) : null;

  return (
    <button
      type="button"
      onClick={() => onSelect(piece.id)}
      className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 select-none ${
        isSelected
          ? 'bg-cordel-hover border-l-4 border-l-cordel-wood'
          : 'bg-transparent hover:bg-cordel-hover/60 border-l-4 border-l-transparent'
      }`}
    >
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`text-xs sm:text-[13px] font-black uppercase tracking-wide truncate ${
              isSelected ? 'text-cordel-wood' : 'text-encre-noire'
            }`}
          >
            {resolvedTitle}
          </span>
          {piece.activeBpm && (
            <span className="text-[9.5px] font-bold text-cordel-master-dark/75 bg-cordel-bg px-1.5 py-0.5 rounded border border-encre-noire/15 shrink-0">
              {t('repertoire.tempoBpm', { bpm: piece.activeBpm })}
            </span>
          )}
        </div>

        {/* Témoins visuels discrets des ressources réellement disponibles */}
        {hasIndicators && (
          <div className="flex items-center gap-2 text-cordel-master-dark/65">
            {summary.hasToada && (
              <span title={t('repertoire.lyricsTab')} className="inline-flex items-center">
                <XiloScroll size={12} />
              </span>
            )}
            {hasNotation && (
              <span
                title={`${t('repertoire.btnTablatureShort')} / ${t('repertoire.btnScoreSheet')}`}
                className="inline-flex items-center"
              >
                <XiloDocument size={12} />
              </span>
            )}
            {summary.hasSequencer && (
              <span title={t('repertoire.sequencerTab')} className="inline-flex items-center">
                <XiloDrum size={12} />
              </span>
            )}
            {summary.hasVideos && (
              <span
                title={t('repertoire.drawerVideosTitle')}
                className="inline-flex items-center gap-0.5 text-[10px] font-extrabold"
              >
                <XiloTimeline size={12} />
                <span>{summary.videosCount}</span>
              </span>
            )}
            {summary.hasCulture && (
              <span title={t('repertoire.btnCultureShort')} className="inline-flex items-center">
                <XiloBook size={12} />
              </span>
            )}
          </div>
        )}
      </div>

      {/* Témoin droit : confort & révision élève ou slot Mestria */}
      <div className="flex items-center gap-1 shrink-0">
        {renderItemStatusDot ? (
          renderItemStatusDot(piece)
        ) : mode === 'member' ? (
          <>
            {isRevisionRequested && (
              <span title={t('pedagogy.revisionRequestedNotice')} className="text-xs leading-none">
                🙋
              </span>
            )}
            {comfortOpt && (
              <span title={t(comfortOpt.labelKey)} className="text-sm leading-none">
                {comfortOpt.icon}
              </span>
            )}
          </>
        ) : null}
      </div>
    </button>
  );
}
