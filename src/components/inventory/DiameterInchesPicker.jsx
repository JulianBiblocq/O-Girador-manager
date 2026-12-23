import React from 'react';

/**
 * Sélecteur réutilisable du diamètre en pouces (saisie libre `[4..36]` + pastilles rapides)
 * partagé entre la modale d'inventaire, les modèles de lutherie et le baptême.
 */
export default function DiameterInchesPicker({
  label,
  value = '',
  name = 'diameterInches',
  presets = [],
  onChange,
  onSelectPreset,
  disabled = false,
  inputClassName = 'theme-input text-xs font-bold py-1 w-16',
  labelClassName = 'text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark'
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className={labelClassName}>{label}</label>
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="number"
          name={name}
          min={4}
          max={36}
          step="0.5"
          value={value}
          disabled={disabled}
          onChange={onChange}
          className={inputClassName}
        />
        {presets.map((d) => (
          <button
            key={d}
            type="button"
            disabled={disabled}
            onClick={() => onSelectPreset(d)}
            className={`text-[9.5px] font-bold px-2 py-0.5 rounded border cursor-pointer transition-colors ${
              Number(value) === d
                ? 'bg-cordel-wood text-cordel-bg-light border-encre-noire shadow-xs'
                : 'bg-white dark:bg-stone-800 border-encre-noire/20 text-encre-noire hover:bg-cordel-bg-light'
            }`}
          >
            {d}&quot;
          </button>
        ))}
      </div>
    </div>
  );
}
