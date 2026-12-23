import React from 'react';

/**
 * Bandeau séparateur de changement de jour dans « Le Zap », les groupes
 * et les discussions privées (esthétique Cordel sobre et lisible).
 */
export default function ChatDaySeparator({ label, compact = false }) {
  if (!label) return null;

  const wrapperSpacing = compact ? 'my-1 gap-1.5' : 'my-1.5 gap-2.5';
  const pillSizing = compact ? 'px-2 py-0.5 text-[8.5px]' : 'px-3 py-0.5 text-[9.5px]';

  return (
    <div
      role="separator"
      aria-label={label}
      className={`flex items-center w-full select-none shrink-0 ${wrapperSpacing}`}
    >
      <div className="flex-1 h-px bg-encre-noire/20" />
      <span
        className={`rounded-full bg-cordel-bg text-cordel-master-dark border border-encre-noire/30 font-black uppercase tracking-wider shadow-2xs whitespace-nowrap ${pillSizing}`}
      >
        {label}
      </span>
      <div className="flex-1 h-px bg-encre-noire/20" />
    </div>
  );
}
