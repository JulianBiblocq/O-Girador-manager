import React, { useState } from 'react';

/**
 * Section réutilisable de pastilles supprimables avec formulaire d'ajout rapide
 * pour le panneau d'administration du Studio Social (lexique et mentions).
 */
export default function StudioAdminChipSection({
  title,
  titleClass,
  chipClass,
  textClass,
  items,
  placeholder,
  buttonLabel,
  buttonClass,
  onAdd,
  onDelete,
  deleteTitle
}) {
  const [value, setValue] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = await onAdd(value);
    if (ok) setValue('');
  };

  return (
    <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-cordel-master-dark/10">
      <span className={`text-[10px] uppercase font-bold tracking-wider ${titleClass}`}>{title}</span>
      <div className="flex gap-1.5 flex-wrap items-center">
        {items.map((item) => (
          <div key={item.key} className={`flex items-center gap-1 border px-2 py-0.5 rounded text-[11px] ${chipClass}`}>
            <span className={`font-bold ${textClass}`}>{item.label}</span>
            {item.subLabel && <span className="text-[10px] text-blue-900/70 font-mono">({item.subLabel})</span>}
            <button
              type="button"
              onClick={() => onDelete(item.raw)}
              className="text-[var(--color-cordel-rouge,#8b2a1a)] font-bold ml-0.5 cursor-pointer"
              title={deleteTitle}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="flex gap-2 mt-0.5 items-center">
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="theme-input text-xs py-1 px-2 flex-1"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className={`text-[10px] font-black uppercase tracking-wider text-white px-3 py-1.5 rounded-[4px] border border-encre-noire cursor-pointer hover:brightness-95 disabled:opacity-50 ${buttonClass}`}
        >
          {buttonLabel}
        </button>
      </form>
    </div>
  );
}
