import React from 'react';
import { useTranslation } from '../LanguageContext';
import { isToRelance, formatGigDate } from '../../utils/diffusionUtils';

/**
 * Tableau des contacts du carnet CRM Diffusion avec actions de relance e-mail, création de prestation,
 * édition et suppression (toutes masquées en `readOnly`).
 */
export default function DiffusionContactsTable({ contacts, readOnly = false, onEdit, onDelete, onRelance, onNewGig }) {
  const { t, locale } = useTranslation();
  const actionClass = 'px-2 py-1 text-[10px] font-bold uppercase rounded border cursor-pointer';

  return (
    <div className="w-full overflow-x-auto bg-cordel-card-bg rounded-lg border border-stone-200 shadow-xs">
      <table className="w-full text-left border-collapse min-w-[650px]">
        <thead>
          <tr className="bg-stone-100 border-b border-stone-200 text-[10px] font-extrabold uppercase text-cordel-wood">
            <th className="p-3">{t('diffusion.crm.colStructure')}</th>
            <th className="p-3">{t('diffusion.crm.colType')}</th>
            <th className="p-3">{t('diffusion.crm.colCoordinates')}</th>
            <th className="p-3">{t('diffusion.crm.colLastContact')}</th>
            <th className="p-3">{t('diffusion.crm.colFollowUp')}</th>
            {!readOnly && <th className="p-3 text-right">{t('diffusion.crm.colActions')}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 text-xs">
          {contacts.map((contact) => {
            const needsRelance = isToRelance(contact.date_prochaine_relance);
            return (
              <tr key={contact.id} className="hover:bg-stone-50/10 transition-colors">
                <td className="p-3">
                  <div className="flex flex-col">
                    <span className="font-extrabold">{contact.nom_structure || t('diffusion.crm.noStructure')}</span>
                    {contact.nom_contact && <span className="text-[11px] font-medium text-stone-600">👤 {contact.nom_contact}</span>}
                    {contact.ville && <span className="text-[10px] text-stone-500">📍 {contact.ville}</span>}
                  </div>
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
                        <button type="button" onClick={() => onRelance(contact)} className={`${actionClass} ${needsRelance ? 'bg-amber-100 text-amber-950 border-[var(--color-cordel-ocre)]' : 'bg-stone-100 text-stone-800 border-stone-300'}`} title={t('diffusion.crm.relanceHint')}>
                          🔔 {t('diffusion.crm.relance')}
                        </button>
                      )}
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
