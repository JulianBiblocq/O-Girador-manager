import React from 'react';
import { useTranslation } from '../LanguageContext';
import { useGroupRepertoirePieces } from '../../hooks/useGroupRepertoirePieces';
import { findMatchingRepertoirePiece } from '../../utils/setlistItemNormalizer';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { openPieceInRepertoire } from '../../utils/repertoireNavigationUtils';

/**
 * Bandeau minimaliste de puces cliquables dans l'onglet Mon RSVP.
 * Retourne strictement null si la setlist est vide (règle « Zéro Bruit »).
 */
export default function EventRsvpSetlistStrip({
  event,
  setlist = null,
  groupId = '',
  onOpenProgramTab = null,
  onCloseEventDetails = null
}) {
  const { t } = useTranslation();
  const items = Array.isArray(setlist)
    ? setlist
    : (Array.isArray(event?.setlist) ? event.setlist : []);
  const effectiveGroupId = groupId || event?.groupId || '';
  const { pieces } = useGroupRepertoirePieces(items.length > 0 ? effectiveGroupId : null);

  if (items.length === 0) return null;

  return (
    <div className="flex items-center flex-wrap gap-1.5 px-3 py-2 rounded-[6px_9px_7px_8px] border border-dashed border-[var(--encre-noire)]/25 bg-[var(--cordel-bg-light)]">
      <span className="text-[10px] font-black uppercase tracking-wider text-[var(--cordel-wood)] flex items-center gap-1 shrink-0 mr-1">
        <span>🎼</span>
        <span>{t('agenda.rsvpToReviseLabel') || 'À réviser :'}</span>
      </span>

      {items.map((item, idx) => {
        const matchedRepPiece = findMatchingRepertoirePiece(item, pieces);
        const displayTitle =
          extractPieceDisplayTitle(matchedRepPiece, '') ||
          extractPieceDisplayTitle(item, t('repertoire.untitledPiece') || 'Morceau sans titre');
        const tooltip = matchedRepPiece
          ? (t('agenda.rsvpOpenRepertoireTooltip') || 'Ouvrir la fiche dans le Répertoire')
          : (t('agenda.rsvpOpenProgramTooltip') || 'Voir le détail dans le Fil conducteur');

        return (
          <button
            key={item.id || item.pieceId || `rsvp_piece_${idx}`}
            type="button"
            title={tooltip}
            onClick={() => {
              if (matchedRepPiece) {
                openPieceInRepertoire(matchedRepPiece.id, {
                  piece: matchedRepPiece,
                  onBeforeNavigate: onCloseEventDetails
                });
              } else if (typeof onOpenProgramTab === 'function') {
                onOpenProgramTab();
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[4px_6px_3px_5px] border border-[var(--encre-noire)]/35 bg-[var(--cordel-card-bg,white)] hover:bg-[var(--cordel-hover)] text-[var(--encre-noire)] text-[11px] font-bold shadow-[1px_1px_0px_0px_var(--encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer transition-colors"
          >
            <span className="truncate max-w-[180px]">{displayTitle}</span>
          </button>
        );
      })}
    </div>
  );
}
