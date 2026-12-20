import React from 'react';
import { formatLutherieSpecSummary } from '../../utils/lutherieSpecUtils.js';

/** Cellule sticky Nom / Réf d'un instrument avec résumé discret de ses cotes `lutherieSpec`. */
export default function InstrumentNameCell({ inst, iconPath, onInlineFieldChange, t }) {
  const lutherieSummary = formatLutherieSpecSummary(inst.lutherieSpec, t);
  return (
    <td className="p-2 border-r border-encre-noire/15 font-extrabold text-encre-noire sticky left-0 z-10 bg-cordel-bg shadow-[2px_0_5px_-2px_rgba(0,0,0,0.15)] min-w-[170px]">
      <div className="flex items-center gap-2">
        <img src={iconPath} alt={inst.type || t('logisticsUi.instrumentAlt')} className="w-5 h-5 object-contain shrink-0" />
        <div className="flex flex-col flex-1 min-w-0 gap-0.5">
          <input
            type="text"
            key={`${inst.id}_nom_${inst.nom}`}
            defaultValue={inst.nom || ''}
            onClick={(e) => e.stopPropagation()}
            onBlur={(e) => {
              const val = e.target.value.trim();
              if (val && val !== inst.nom && onInlineFieldChange) onInlineFieldChange(inst.id, 'nom', val);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.target.blur();
            }}
            className="theme-input text-xs font-extrabold py-1 px-1.5 bg-white/80 dark:bg-stone-800/80 focus:bg-white border-encre-noire/20 hover:border-encre-noire w-full rounded"
            placeholder={t('logistics.instrumentNamePlaceholder')}
            title={t('logistics.clickToEditNameTitle')}
          />
          {lutherieSummary && (
            <span className="text-[9px] font-semibold text-stone-500 dark:text-stone-400 truncate px-0.5">
              {lutherieSummary}
            </span>
          )}
        </div>
      </div>
    </td>
  );
}
