import React, { useRef, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import DiffusionContactRow from './DiffusionContactRow';

/**
 * Tableau des contacts du carnet CRM Diffusion avec sélection multiple par cases à cocher,
 * case « Tout sélectionner » sur la vue filtrée et rendu délégué à `DiffusionContactRow`.
 */
export default function DiffusionContactsTable({
  contacts,
  pipelineIndex = null,
  readOnly = false,
  selectedIds = null,
  allFilteredSelected = false,
  someFilteredSelected = false,
  onToggleSelect,
  onToggleAllFiltered,
  onEdit,
  onDelete,
  onRelance,
  onNewGig,
  onCycleStatus,
  onToggleBlocked,
  onClearSchedule,
  onMarkVerified
}) {
  const { t } = useTranslation();
  const selectAllRef = useRef(null);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = Boolean(someFilteredSelected && !allFilteredSelected);
    }
  }, [someFilteredSelected, allFilteredSelected]);

  return (
    <div className="w-full overflow-x-auto bg-cordel-card-bg rounded-lg border border-stone-200 shadow-xs">
      <table className="w-full text-left border-collapse min-w-[820px]">
        <thead>
          <tr className="bg-stone-100 border-b border-stone-200 text-[10px] font-extrabold uppercase text-cordel-wood">
            {!readOnly && (
              <th className="p-3 w-8 text-center">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={() => onToggleAllFiltered && onToggleAllFiltered(contacts)}
                  title={t('diffusion.crm.selectAllFilteredHint')}
                  aria-label={t('diffusion.crm.selectAllFilteredHint')}
                  className="cursor-pointer accent-[var(--color-cordel-vert)]"
                />
              </th>
            )}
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
          {contacts.map((contact) => (
            <DiffusionContactRow
              key={contact.id}
              contact={contact}
              pipelineIndex={pipelineIndex}
              readOnly={readOnly}
              selected={Boolean(selectedIds && selectedIds.has(contact.id))}
              onToggleSelect={onToggleSelect}
              onEdit={onEdit}
              onDelete={onDelete}
              onRelance={onRelance}
              onNewGig={onNewGig}
              onCycleStatus={onCycleStatus}
              onToggleBlocked={onToggleBlocked}
              onClearSchedule={onClearSchedule}
              onMarkVerified={onMarkVerified}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
