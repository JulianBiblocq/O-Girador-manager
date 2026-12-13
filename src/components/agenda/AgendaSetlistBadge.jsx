import React from 'react';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { useTranslation } from '../LanguageContext';

/**
 * Micro-pastille compteur compacte affichée sur les billets d'événement lorsqu'une setlist existe.
 * Ouvre directement l'onglet Programme / Fil conducteur au clic sans déclencher l'ouverture générique du billet.
 */
export default function AgendaSetlistBadge({
  event,
  onOpenProgram = null,
  t: propT
}) {
  const { t: contextT } = useTranslation();
  const t = typeof propT === 'function' ? propT : contextT;
  const setlist = Array.isArray(event?.setlist) ? event.setlist : [];
  if (setlist.length === 0) return null;

  const titles = setlist
    .map((item) => extractPieceDisplayTitle(item, ''))
    .filter(Boolean)
    .join(' • ');
  const prefix = t('agenda.ticketProgramTooltip', { count: setlist.length });
  const tooltip = titles ? `${prefix} : ${titles}` : prefix;

  return (
    <button
      type="button"
      title={tooltip}
      aria-label={tooltip}
      onClick={(e) => {
        e.stopPropagation();
        if (typeof onOpenProgram === 'function') {
          onOpenProgram(event);
        }
      }}
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px_6px_3px_5px] border border-[var(--encre-noire)] bg-[var(--cordel-bg-light)] hover:bg-[var(--cordel-hover)] text-[var(--encre-noire)] text-[9px] font-black leading-none shadow-[1px_1px_0px_0px_var(--encre-noire)] cursor-pointer select-none shrink-0"
    >
      <span>🎼</span>
      <span>{setlist.length}</span>
    </button>
  );
}
