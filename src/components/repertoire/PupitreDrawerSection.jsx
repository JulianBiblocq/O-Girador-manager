// Composant d'un tiroir d'accordéon exclusif du pupitre Répertoire.
import React from 'react';

/**
 * Bandeau et panneau dépliable d'un tiroir d'accordéon exclusif dans le pupitre.
 */
export default function PupitreDrawerSection({
  title,
  icon,
  hint = '',
  isOpen = false,
  onToggle,
  children
}) {
  return (
    <section className="flex flex-col">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer select-none ${
          isOpen
            ? 'bg-cordel-hover/80 text-cordel-wood'
            : 'bg-cordel-bg-light hover:bg-cordel-hover/50 text-encre-noire'
        }`}
      >
        <span className="flex items-center gap-2 text-xs sm:text-sm font-black uppercase tracking-wider shrink-0">
          <span>{isOpen ? '▾' : '▸'}</span>
          {icon}
          <span>{title}</span>
        </span>

        {!isOpen && hint && (
          <span className="text-[10.5px] font-bold text-cordel-master-dark/70 truncate text-right">
            {hint}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="p-4 bg-cordel-card-bg/40 border-t border-encre-noire/10">
          {children}
        </div>
      )}
    </section>
  );
}
