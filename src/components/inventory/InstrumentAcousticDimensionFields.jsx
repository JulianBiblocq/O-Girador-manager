import React from 'react';
import {
  LUTHERIE_DIAMETER_PRESETS,
  LUTHERIE_LUG_COUNTS,
  LUTHERIE_MEMBRANE_KINDS,
  LUTHERIE_TENSION_SYSTEMS,
  formatShellDepthEquivalence,
  toggleShellDepthUnit
} from '../../utils/lutherieSpecUtils.js';

const MEMBRANE_KEY_MAP = {
  natural: 'inventory.lutherieMembraneNatural',
  synthetic: 'inventory.lutherieMembraneSynthetic'
};

const TENSION_KEY_MAP = {
  rope: 'inventory.lutherieTensionRope',
  leather_rings: 'inventory.lutherieTensionLeatherRings',
  single_rod: 'inventory.lutherieTensionSingleRod',
  dual_rod: 'inventory.lutherieTensionDualRod',
  key_lugs: 'inventory.lutherieTensionKeyLugs',
  fire: 'inventory.lutherieTensionFire',
  metal: 'inventory.lutherieTensionMetal',
  gourd: 'inventory.lutherieTensionGourd',
  wire: 'inventory.lutherieTensionWire'
};

/** Champs Diamètre (masqué si affiché au 1er plan), Profondeur, Tension, Peau et Tirants. */
export default function InstrumentAcousticDimensionFields({
  spec = {},
  patchSpec,
  setFormData,
  pillClass,
  hideDiameter = false,
  saving = false,
  t
}) {
  const depthUnit = spec.shellDepthUnit === 'in' ? 'in' : 'cm';
  const depthEquiv = formatShellDepthEquivalence(spec.shellDepthValue, depthUnit);

  const handleUnitClick = (nextUnit) => {
    setFormData((prev) => ({
      ...prev,
      lutherieSpec: toggleShellDepthUnit(prev.lutherieSpec || {}, nextUnit)
    }));
  };

  return (
    <>
      {!hideDiameter && (
        <div className="flex flex-col gap-1">
          <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('inventory.lutherieDiameterLabel')}
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="number"
              min={4}
              max={36}
              step="0.5"
              value={spec.diameterInches ?? ''}
              disabled={saving}
              onChange={(e) => patchSpec({ diameterInches: e.target.value })}
              className="theme-input text-xs font-bold py-1 w-20"
            />
            {LUTHERIE_DIAMETER_PRESETS.map((d) => (
              <button key={d} type="button" disabled={saving} onClick={() => patchSpec({ diameterInches: d })} className={pillClass(Number(spec.diameterInches) === d)}>
                {d}&quot;
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
          {t('inventory.lutherieDepthLabel')}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={0.5}
            max={200}
            step="0.5"
            value={spec.shellDepthValue ?? ''}
            disabled={saving}
            onChange={(e) => patchSpec({ shellDepthValue: e.target.value, shellDepthUnit: depthUnit })}
            className="theme-input text-xs font-bold py-1 w-24"
          />
          <div className="inline-flex rounded overflow-hidden border border-encre-noire/25">
            {['cm', 'in'].map((u) => (
              <button
                key={u}
                type="button"
                disabled={saving}
                onClick={() => handleUnitClick(u)}
                className={`text-[10px] font-black px-2.5 py-1 cursor-pointer ${depthUnit === u ? 'bg-cordel-wood text-cordel-bg-light' : 'bg-white dark:bg-stone-800 text-encre-noire'}`}
              >
                {u === 'cm' ? t('inventory.lutherieUnitCm') : t('inventory.lutherieUnitIn')}
              </button>
            ))}
          </div>
          {depthEquiv && <span className="text-[10px] font-semibold text-stone-500">{depthEquiv}</span>}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
          {t('inventory.lutherieTensionLabel')}
        </label>
        <select
          value={spec.tensionSystem || ''}
          disabled={saving}
          onChange={(e) => patchSpec({ tensionSystem: e.target.value })}
          className="theme-input text-xs font-bold py-1 bg-cordel-bg-light"
        >
          <option value="">{t('inventory.lutherieTensionNone')}</option>
          {LUTHERIE_TENSION_SYSTEMS.map((ts) => (
            <option key={ts} value={ts}>{t(TENSION_KEY_MAP[ts])}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
          {t('inventory.lutherieMembraneLabel')}
        </label>
        <select
          value={spec.membraneKind || ''}
          disabled={saving}
          onChange={(e) => {
            const val = e.target.value;
            patchSpec(val === 'synthetic' ? { membraneKind: val, naturalSkinPrep: undefined } : { membraneKind: val });
          }}
          className="theme-input text-xs font-bold py-1 bg-cordel-bg-light"
        >
          <option value="">{t('inventory.lutherieMembraneUnspecified')}</option>
          {LUTHERIE_MEMBRANE_KINDS.map((mk) => (
            <option key={mk} value={mk}>{t(MEMBRANE_KEY_MAP[mk])}</option>
          ))}
        </select>
      </div>

      {spec.tensionSystem !== 'fire' && (
        <div className="flex flex-col gap-1">
          <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('inventory.lutherieLugCountLabel')}
          </label>
          <div className="flex flex-wrap gap-1">
            {LUTHERIE_LUG_COUNTS.map((n) => (
              <button key={n} type="button" disabled={saving} onClick={() => patchSpec({ lugCount: n })} className={pillClass(Number(spec.lugCount) === n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
