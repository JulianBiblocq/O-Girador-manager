import React, { useState } from 'react';
import XiloAvatar from '../XiloAvatar';
import { useTranslation } from '../LanguageContext';

/**
 * Cellule de la matrice croisée (Date × Pupitre) affichant titulaires, renforts/secondaires
 * distincts (`2ᵉ / Renf.`) et compteurs dépliables « Indispo » / « Sans réponse ».
 */
export default function PollPupitreMatrixCell({
  cell = {},
  isSelected = false,
  canManagePoll,
  isSuperAdminOrMestre = false,
  onSelectSlot,
  t: propT
}) {
  const i18n = useTranslation();
  const t = propT || i18n.t;
  const [expandedTab, setExpandedTab] = useState(null);
  const canEdit = canManagePoll !== undefined ? Boolean(canManagePoll) : Boolean(isSuperAdminOrMestre);

  const availableMembers = cell.availableMembers || [];
  const secondaryAvailableMembers = cell.secondaryAvailableMembers || [];
  const unavailableMembers = cell.unavailableMembers || [];
  const unansweredMembers = cell.unansweredMembers || [];
  const count = cell.count || 0;
  const totalPupitre = cell.totalPupitre || 0;
  const percentage = cell.percentage || 0;

  const toggleTab = (e, tab) => {
    e.stopPropagation();
    setExpandedTab((prev) => (prev === tab ? null : tab));
  };

  const activeList = expandedTab === 'indispo'
    ? unavailableMembers
    : expandedTab === 'unanswered'
      ? unansweredMembers
      : [];

  return (
    <td
      onClick={() => canEdit && onSelectSlot && onSelectSlot()}
      className={`p-2 border-r border-encre-noire/15 last:border-r-0 align-top transition-all ${
        canEdit ? 'cursor-pointer' : ''
      } ${
        isSelected
          ? 'bg-emerald-50 dark:bg-emerald-950/40 ring-2 ring-inset ring-[var(--color-cordel-vert)] font-bold'
          : 'hover:bg-amber-50/50'
      }`}
    >
      <div className="flex items-center justify-between gap-1 flex-wrap">
        <span className={isSelected ? 'text-[var(--color-cordel-vert)] font-black' : 'font-bold text-encre-noire'}>
          {t('pollMatrix.availableRatio', { count, total: totalPupitre, pct: percentage })}
        </span>
        {secondaryAvailableMembers.length > 0 && (
          <span
            title={t('pollMatrix.secondaryRenfortTooltip', { count: secondaryAvailableMembers.length })}
            className="text-[8px] font-black px-1.5 py-0.5 rounded border border-[var(--color-cordel-ocre)]/40 bg-amber-50/90 text-[var(--color-cordel-ocre)] whitespace-nowrap"
          >
            {t('pollMatrix.secondaryRenfortBadge', { count: secondaryAvailableMembers.length })}
          </span>
        )}
      </div>

      {availableMembers.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 mt-1">
          {availableMembers.slice(0, 4).map((m) => (
            <span key={m.uid} className="inline-flex items-center gap-0.5 text-[8.5px] bg-white/90 border border-encre-noire/20 px-1 py-0.2 rounded">
              <XiloAvatar src={m.photoURL} name={m.name} size={11} /> <span>{m.prenom}</span>
            </span>
          ))}
          {availableMembers.length > 4 && <span className="text-[8px] opacity-70">+{availableMembers.length - 4}</span>}
        </div>
      )}

      {secondaryAvailableMembers.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 mt-1">
          {secondaryAvailableMembers.slice(0, 4).map((m) => (
            <span
              key={`sec_${m.uid}`}
              className="inline-flex items-center gap-1 text-[8px] bg-amber-50/80 border border-[var(--color-cordel-ocre)]/35 px-1 py-0.2 rounded text-encre-noire"
            >
              <XiloAvatar src={m.photoURL} name={m.name} size={10} />
              <span>{m.prenom}</span>
              <span className="text-[7px] font-black uppercase px-1 rounded bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)]">
                {t('pollMatrix.secondaryRenfortPill')}
              </span>
            </span>
          ))}
          {secondaryAvailableMembers.length > 4 && (
            <span className="text-[8px] font-bold text-[var(--color-cordel-ocre)]">+{secondaryAvailableMembers.length - 4}</span>
          )}
        </div>
      )}

      {(unavailableMembers.length > 0 || unansweredMembers.length > 0) && (
        <div className="flex flex-wrap items-center gap-1 mt-1.5 pt-1 border-t border-dashed border-encre-noire/10">
          <button
            type="button"
            disabled={unavailableMembers.length === 0}
            onClick={(e) => unavailableMembers.length > 0 && toggleTab(e, 'indispo')}
            title={unavailableMembers.length > 0 ? t('pollMatrix.unavailableTooltip') : t('pollMatrix.noneUnavailableTooltip')}
            className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded border transition-all ${
              expandedTab === 'indispo'
                ? 'bg-[var(--color-cordel-rouge)] text-white border-encre-noire'
                : 'bg-red-50/80 text-[var(--color-cordel-rouge)] border-red-800/25 hover:bg-red-100/80'
            } ${unavailableMembers.length > 0 ? 'cursor-pointer' : 'opacity-40 cursor-default'}`}
          >
            {t('pollMatrix.unavailableShort', { count: unavailableMembers.length })}
          </button>

          <button
            type="button"
            disabled={unansweredMembers.length === 0}
            onClick={(e) => unansweredMembers.length > 0 && toggleTab(e, 'unanswered')}
            title={unansweredMembers.length > 0 ? t('pollMatrix.unansweredCellTooltip') : t('pollMatrix.allAnsweredCellTooltip')}
            className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded border transition-all ${
              expandedTab === 'unanswered'
                ? 'bg-[var(--color-cordel-ocre)] text-white border-encre-noire'
                : 'bg-amber-50/80 text-[var(--color-cordel-ocre)] border-amber-800/25 hover:bg-amber-100/80'
            } ${unansweredMembers.length > 0 ? 'cursor-pointer' : 'opacity-40 cursor-default'}`}
          >
            {t('pollMatrix.unansweredShort', { count: unansweredMembers.length })}
          </button>
        </div>
      )}

      {expandedTab && activeList.length > 0 && (
        <div onClick={(e) => e.stopPropagation()} className="mt-1 p-1.5 rounded bg-white/95 dark:bg-black/50 border border-encre-noire/25 flex flex-wrap items-center gap-1">
          {activeList.map((m) => (
            <span key={m.uid} className="inline-flex items-center gap-0.5 text-[8px] font-semibold bg-cordel-bg-light border border-encre-noire/15 px-1 py-0.2 rounded text-encre-noire">
              <XiloAvatar src={m.photoURL} name={m.name} size={10} /> <span>{m.prenom}</span>
            </span>
          ))}
        </div>
      )}
    </td>
  );
}
