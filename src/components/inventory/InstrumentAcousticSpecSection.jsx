import React, { useMemo, useState } from 'react';
import {
  formatLutherieSpecSummary,
  getSubTypeSuggestionsForType
} from '../../utils/lutherieSpecUtils.js';
import { getPhysicalFamilyMeta } from '../../constants/physicalInstrumentFamilies.js';
import InstrumentAcousticDimensionFields from './InstrumentAcousticDimensionFields';

/** Section optionnelle des cotes et du système de tension partagés avec Afinador. */
export default function InstrumentAcousticSpecSection({ formData = {}, setFormData, saving = false, t }) {
  const rawSpec = formData.lutherieSpec;
  const spec = rawSpec && typeof rawSpec === 'object' ? rawSpec : {};
  const hasInitialData = Boolean(
    spec.subTypeLabel || spec.diameterInches || spec.shellDepthValue || spec.tensionSystem || spec.lugCount || spec.membraneKind
  );
  const hideDiameter = getPhysicalFamilyMeta(formData.type).requiresDiameterInches;
  const [expanded, setExpanded] = useState(hasInitialData);
  const suggestions = useMemo(() => getSubTypeSuggestionsForType(formData.type), [formData.type]);
  const summary = useMemo(() => formatLutherieSpecSummary(rawSpec, t), [rawSpec, t]);

  const patchSpec = (patch) => {
    setFormData((prev) => ({
      ...prev,
      lutherieSpec: { ...(prev.lutherieSpec || {}), ...patch }
    }));
  };

  const handleClear = () => {
    setFormData((prev) => ({
      ...prev,
      lutherieSpec: prev.lutherieSpec?.sectionId ? { sectionId: prev.lutherieSpec.sectionId } : null
    }));
  };

  const pillClass = (active) =>
    `text-[9.5px] font-bold px-2 py-0.5 rounded border cursor-pointer transition-colors ${
      active
        ? 'bg-cordel-wood text-cordel-bg-light border-encre-noire shadow-xs'
        : 'bg-white dark:bg-stone-800 border-encre-noire/20 text-encre-noire hover:bg-cordel-bg-light'
    }`;

  return (
    <div className="flex flex-col gap-2 pt-2 border-t border-dashed border-cordel-master-dark/15">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center justify-between gap-2 text-left cursor-pointer py-1"
        aria-expanded={expanded}
      >
        <span className="text-[8.5px] uppercase font-black tracking-wider text-cordel-master-dark">
          {expanded ? '▾' : '▸'} {t('inventory.lutherieSectionTitle')}
        </span>
        <span className="text-[8.5px] font-semibold text-stone-500 truncate">
          {summary || t('inventory.lutherieOptionalHint')}
        </span>
      </button>

      {expanded && (
        <div className="flex flex-col gap-2.5 p-2.5 rounded border border-encre-noire/15 bg-cordel-bg-light/50">
          {spec.sectionId && (
            <div className="text-[9px] font-bold text-cordel-wood">
              {t('inventory.lutherieSectionIdLinked')} : <span className="font-mono">{spec.sectionId}</span>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('inventory.lutherieSubTypeLabel')}
            </label>
            <input
              type="text"
              value={spec.subTypeLabel || ''}
              disabled={saving}
              placeholder={t('inventory.lutherieSubTypePlaceholder')}
              onChange={(e) => patchSpec({ subTypeLabel: e.target.value })}
              className="theme-input text-xs font-bold py-1"
            />
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {suggestions.map((label) => (
                  <button key={label} type="button" disabled={saving} onClick={() => patchSpec({ subTypeLabel: label })} className={pillClass((spec.subTypeLabel || '') === label)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <InstrumentAcousticDimensionFields
            spec={spec}
            patchSpec={patchSpec}
            setFormData={setFormData}
            pillClass={pillClass}
            hideDiameter={hideDiameter}
            saving={saving}
            t={t}
          />

          {summary && (
            <div className="flex justify-end">
              <button type="button" disabled={saving} onClick={handleClear} className="text-[9.5px] font-bold underline text-cordel-wood cursor-pointer">
                {t('inventory.lutherieClearBtn')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
