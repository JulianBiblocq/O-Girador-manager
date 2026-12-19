import React from 'react';
import { useTranslation } from '../LanguageContext';
import { isToRelance, formatGigDate } from '../../utils/diffusionUtils';
import {
  normalizeTargetMonth,
  normalizeBrevoBlockReason,
  resolveContactPipelineState
} from '../../utils/diffusionProspectUtils';
import DiffusionContactStatusCell from './DiffusionContactStatusCell';

const ACTION_BTN_CLASS =
  'px-2 py-1 text-[10px] font-bold uppercase rounded border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';

/**
 * Ligne individuelle du tableau CRM Diffusion : case à cocher, badges métier,
 * cellule voyant/programmé et actions CRUD masquées en `readOnly`.
 */
export default function DiffusionContactRow({
  contact,
  pipelineIndex = null,
  readOnly = false,
  selected = false,
  onToggleSelect,
  onEdit,
  onDelete,
  onRelance,
  onNewGig,
  onCycleStatus,
  onToggleBlocked,
  onClearSchedule
}) {
  const { t, locale } = useTranslation();
  const isBlocked = contact.ne_pas_relancer === true;
  const blockReason = normalizeBrevoBlockReason(contact.brevo_raison_blocage) || 'manual';
  const needsRelance = !isBlocked && isToRelance(contact.date_prochaine_relance);
  const monthCode = normalizeTargetMonth(contact.mois_cible);
  const pipeline = resolveContactPipelineState(contact, pipelineIndex);

  return (
    <tr className={`hover:bg-stone-50/10 transition-colors ${isBlocked ? 'opacity-65' : ''} ${selected ? 'bg-amber-50/50' : ''}`}>
      {!readOnly && (
        <td className="p-3 w-8 text-center">
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect && onToggleSelect(contact.id)}
            aria-label={t('diffusion.crm.selectRowAria', { name: contact.nom_structure || contact.nom_contact || contact.email || contact.id })}
            className="cursor-pointer accent-[var(--color-cordel-vert)]"
          />
        </td>
      )}
      <td className="p-3">
        <div className="flex flex-col gap-1">
          <span className="font-extrabold">{contact.nom_structure || t('diffusion.crm.noStructure')}</span>
          {contact.nom_contact && <span className="text-[11px] font-medium text-stone-600">👤 {contact.nom_contact}</span>}
          {contact.ville && <span className="text-[10px] text-stone-500">📍 {contact.ville}</span>}
          <div className="flex flex-wrap gap-1 pt-0.5">
            {contact.relation_directe === true && (
              <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-emerald-50 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]">
                ★ {t('diffusion.crm.directRelationBadge')}
              </span>
            )}
            {monthCode && (
              <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-stone-100 text-stone-700 border border-stone-300">
                📅 {t(`diffusion.crm.months.${monthCode}`)}
              </span>
            )}
            {pipeline.status === 'deja_programme' && (
              <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-emerald-50 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]">
                ✓ {t('diffusion.crm.pipelineBookedBadge', { count: pipeline.confirmedCount })}
              </span>
            )}
            {pipeline.status === 'dossier_en_cours' && (
              <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-amber-50 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]">
                ⏳ {t('diffusion.crm.pipelineInProgressBadge', { count: pipeline.inProgressCount })}
              </span>
            )}
            {isBlocked && (
              <span
                title={t(`diffusion.crm.blockReasonHint.${blockReason}`)}
                className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-red-50 text-[var(--color-cordel-rouge)] border border-[var(--color-cordel-rouge)] cursor-help"
              >
                🚫 {t(`diffusion.crm.blockReason.${blockReason}`)}
              </span>
            )}
          </div>
        </div>
      </td>
      <td className="p-3">
        <DiffusionContactStatusCell
          contact={contact}
          readOnly={readOnly}
          onCycleStatus={onCycleStatus}
          onClearSchedule={onClearSchedule}
        />
      </td>
      <td className="p-3">
        <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase rounded bg-stone-100 text-stone-700 border border-stone-200">
          {contact.type ? t(`diffusion.crm.types.${contact.type}`, contact.type) : t('diffusion.crm.typeGeneral')}
        </span>
      </td>
      <td className="p-3">
        <div className="flex flex-col gap-0.5 font-mono text-[11px]">
          {contact.email && <span>✉️ {contact.email}</span>}
          {contact.telephone && <span className="text-stone-600">📞 {contact.telephone}</span>}
        </div>
      </td>
      <td className="p-3 font-semibold text-stone-700">
        {formatGigDate(contact.date_dernier_contact, locale) || t('diffusion.crm.notProvided')}
      </td>
      <td className="p-3">
        {contact.date_prochaine_relance ? (
          <div className="flex items-center gap-1.5">
            <span className="font-semibold">{formatGigDate(contact.date_prochaine_relance, locale)}</span>
            {needsRelance && (
              <span className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-amber-100 text-amber-950 border border-[var(--color-cordel-ocre)] animate-pulse">
                ⏰ {t('diffusion.crm.toFollowUp')}
              </span>
            )}
          </div>
        ) : (
          <span className="text-stone-400 italic">{t('diffusion.crm.noFollowUp')}</span>
        )}
      </td>
      {!readOnly && (
        <td className="p-3 text-right">
          <div className="flex items-center justify-end gap-1.5 flex-wrap">
            {contact.email && (
              <button
                type="button"
                disabled={isBlocked}
                onClick={() => !isBlocked && onRelance(contact)}
                className={`${ACTION_BTN_CLASS} ${needsRelance ? 'bg-amber-100 text-amber-950 border-[var(--color-cordel-ocre)]' : 'bg-stone-100 text-stone-800 border-stone-300'}`}
                title={isBlocked ? t('diffusion.crm.relanceBlockedHint') : t('diffusion.crm.relanceHint')}
              >
                🔔 {t('diffusion.crm.relance')}
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleBlocked && onToggleBlocked(contact)}
              className={`${ACTION_BTN_CLASS} ${isBlocked ? 'bg-emerald-50 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]' : 'bg-red-50 text-[var(--color-cordel-rouge)] border-red-200'}`}
              title={isBlocked ? t('diffusion.crm.unblockRelanceHint') : t('diffusion.crm.blockRelanceHint')}
            >
              {isBlocked ? '▶️' : '🚫'}
            </button>
            <button type="button" onClick={() => onNewGig(contact)} className={`${ACTION_BTN_CLASS} bg-emerald-50 text-emerald-900 border-emerald-300`} title={t('diffusion.crm.newGigHint')}>
              {t('diffusion.crm.newGig')}
            </button>
            <button type="button" onClick={() => onEdit(contact)} className={`${ACTION_BTN_CLASS} bg-stone-100 text-stone-800 border-stone-300`}>
              ✏️ {t('diffusion.crm.edit')}
            </button>
            <button type="button" onClick={() => onDelete(contact.id)} className={`${ACTION_BTN_CLASS} bg-red-50 text-[var(--color-cordel-rouge)] border-red-200`} title={t('diffusion.crm.delete')}>
              🗑️
            </button>
          </div>
        </td>
      )}
    </tr>
  );
}
