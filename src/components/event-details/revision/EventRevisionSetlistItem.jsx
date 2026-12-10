import React from 'react';
import { getDisciplineBadges, getSetlistResourceCues } from './revisionBadgeUtils';
import EventRevisionMestreControls from './EventRevisionMestreControls';
import { useTranslation } from '../../LanguageContext';
import { extractPieceDisplayTitle } from '../../../utils/repertoirePreviewHelpers';
import { openPieceInRepertoire } from '../../../utils/repertoireNavigationUtils';

/**
 * Ligne épurée d'un morceau dans l'onglet Fil conducteur.
 * Affiche le cap de séance (ordre, titre vivant, témoins discrets, note d'intention)
 * et renvoie d'un clic vers la fiche complète du Pupitre Répertoire.
 */
export default function EventRevisionSetlistItem({
  index = 0,
  total = 0,
  morceau,
  resolved,
  matchedRepPiece = null,
  isAuthorized = false,
  updatingSetlist = false,
  handleMoveMorceau,
  handleRemoveMorceau,
  onCloseEventDetails = null
}) {
  const { t } = useTranslation();
  const badges = getDisciplineBadges(morceau, resolved);
  const resourceCues = getSetlistResourceCues(morceau, resolved);
  const fallbackTitle = extractPieceDisplayTitle(morceau, t('repertoire.untitledPiece') || 'Morceau sans titre');
  const displayTitle = extractPieceDisplayTitle(resolved, fallbackTitle);

  const handleOpenSheet = () => {
    if (!matchedRepPiece) return;
    openPieceInRepertoire(matchedRepPiece.id, {
      piece: matchedRepPiece,
      onBeforeNavigate: onCloseEventDetails
    });
  };

  const cardInteractiveCls = matchedRepPiece ? 'cursor-pointer hover:bg-[var(--cordel-hover)]' : '';

  return (
    <div
      onClick={matchedRepPiece ? handleOpenSheet : undefined}
      className={`text-xs p-3 rounded-[6px_9px_7px_8px] flex flex-col gap-2 border border-[var(--encre-noire)]/20 bg-[var(--cordel-card-bg,white)] shadow-xs transition-colors ${cardInteractiveCls}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="text-[11px] font-black text-[var(--cordel-wood)] shrink-0">{index + 1}.</span>
          <span className="font-extrabold text-[var(--encre-noire)] text-sm break-words">{displayTitle}</span>
          {badges.map((b) => (
            <span key={b.key} title={b.label} className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border inline-flex items-center gap-1 ${b.badgeClass}`}>
              <span>{b.emoji}</span>
              <span className="hidden md:inline">{b.label}</span>
            </span>
          ))}
          {resourceCues.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] opacity-75 ml-0.5" aria-hidden="true">
              {resourceCues.map((cue) => <span key={cue.key} title={cue.label}>{cue.emoji}</span>)}
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-1.5 shrink-0">
          {matchedRepPiece && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); handleOpenSheet(); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px_6px_3px_5px] border border-[var(--encre-noire)] bg-[var(--cordel-bg-light)] hover:bg-[var(--cordel-hover)] text-[var(--encre-noire)] text-[10px] font-black uppercase tracking-wider shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)] cursor-pointer select-none"
            >
              <span>🎼</span>
              <span>{t('agenda.btnViewRepertoireSheet') || 'Voir la fiche →'}</span>
            </button>
          )}
          {isAuthorized && (
            <EventRevisionMestreControls
              index={index}
              total={total}
              morceauId={morceau.id || morceau.pieceId}
              updatingSetlist={updatingSetlist}
              handleMoveMorceau={handleMoveMorceau}
              handleRemoveMorceau={handleRemoveMorceau}
            />
          )}
        </div>
      </div>

      {morceau.notes && (
        <p className="text-[11px] text-[var(--encre-noire)]/85 bg-[var(--cordel-bg-light)] p-2 rounded border border-dashed border-[var(--encre-noire)]/15 italic leading-snug">
          🎯 {morceau.notes}
        </p>
      )}
    </div>
  );
}
