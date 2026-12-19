import React from 'react';
import { useTranslation } from '../LanguageContext';
import { isToRelance, formatGigDate } from '../../utils/diffusionUtils';
import {
  normalizeProspectStatus,
  normalizeTargetMonth,
  resolveContactPipelineState
} from '../../utils/diffusionProspectUtils';
import { PROSPECT_STATUS_UI } from './diffusionUiTokens';

/**
 * Tableau des contacts du carnet CRM Diffusion : voyant à cycle 4 états, badges
 * (Contact direct, Mois cible, Déjà programmé / Dossier en cours, Ne pas relancer),
 * action de blocage explicite et actions CRUD masquées en `readOnly`.
 */
export default function DiffusionContactsTable({
  contacts,
  pipelineIndex = null,
  readOnly = false,
  onEdit,
  onDelete,
  onRelance,
  onNewGig,
  onCycleStatus,
  onToggleBlocked
}) {
  const { t, locale } = useTranslation();
  const actionClass = 'px-2 py-1 text-[10px] font-bold uppercase rounded border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed';

  return (
    <div className="w-full overflow-x-auto bg-cordel-card-bg rounded-lg border border-stone-200 shadow-xs">
      <table className="w-full text-left border-collapse min-w-[780px]">
        <thead>
          <tr className="bg-stone-100 border-b border-stone-200 text-[10px] font-extrabold uppercase text-cordel-wood">
            <th className="p-3">{t('diffusion.crm.colStructure')}</th>
            <th className="p-3">{t('diffusion.crm.colStatus')}</th>
            <th className="p-3">{t('diffusion.crm.colType')}</th>
            <th className="p-3">{t('diffusion.crm.colCoordinates')}</th>
            <th className="p-3">{t('diffusion.crm.colLastContact')}</th>
            <th className="p-3">{t('diffusion.crm.colFollowUp')}</th>
            {!readOnly && <th className="p-3 text-right">{t('diffusion.crm.colActions')}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 text-xs">
          {contacts.map((contact) => {
            const isBlocked = contact.ne_pas_relancer === true;
            const needsRelance = !isBlocked && isToRelance(contact.date_prochaine_relance);
            const prospectStatus = normalizeProspectStatus(contact.statut_prospection);
            const statusUi = PROSPECT_STATUS_UI[prospectStatus];
            const monthCode = normalizeTargetMonth(contact.mois_cible);
            const pipeline = resolveContactPipelineState(contact, pipelineIndex);
            return (
              <tr key={contact.id} className={`hover:bg-stone-50/10 transition-colors ${isBlocked ? 'opacity-65' : ''}`}>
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
                        <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-red-50 text-[var(--color-cordel-rouge)] border border-[var(--color-cordel-rouge)]">
                          🚫 {t('diffusion.crm.blockedBadge')}
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    disabled={readOnly || !onCycleStatus}
                    onClick={() => onCycleStatus && onCycleStatus(contact)}
                    title={t('diffusion.crm.prospectStatusCycleHint')}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 text-[9px] font-extrabold uppercase rounded-full border cursor-pointer disabled:cursor-default ${statusUi.badge}`}
                  >
                    <span className={`w-2 h-2 rounded-full ${statusUi.dot}`} aria-hidden="true" />
                    <span>{t(`diffusion.crm.prospectStatus.${prospectStatus}`)}</span>
                  </button>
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
                          className={`${actionClass} ${needsRelance ? 'bg-amber-100 text-amber-950 border-[var(--color-cordel-ocre)]' : 'bg-stone-100 text-stone-800 border-stone-300'}`}
                          title={isBlocked ? t('diffusion.crm.relanceBlockedHint') : t('diffusion.crm.relanceHint')}
                        >
                          🔔 {t('diffusion.crm.relance')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleBlocked && onToggleBlocked(contact)}
                        className={`${actionClass} ${isBlocked ? 'bg-emerald-50 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]' : 'bg-red-50 text-[var(--color-cordel-rouge)] border-red-200'}`}
                        title={isBlocked ? t('diffusion.crm.unblockRelanceHint') : t('diffusion.crm.blockRelanceHint')}
                      >
                        {isBlocked ? '▶️' : '🚫'}
                      </button>
                      <button type="button" onClick={() => onNewGig(contact)} className={`${actionClass} bg-emerald-50 text-emerald-900 border-emerald-300`} title={t('diffusion.crm.newGigHint')}>
                        {t('diffusion.crm.newGig')}
                      </button>
                      <button type="button" onClick={() => onEdit(contact)} className={`${actionClass} bg-stone-100 text-stone-800 border-stone-300`}>
                        ✏️ {t('diffusion.crm.edit')}
                      </button>
                      <button type="button" onClick={() => onDelete(contact.id)} className={`${actionClass} bg-red-50 text-[var(--color-cordel-rouge)] border-red-200`} title={t('diffusion.crm.delete')}>
                        🗑️
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
