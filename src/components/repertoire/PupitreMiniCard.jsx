// Gabarit commun de carte-miniature Cordel pour les tiroirs Supports & S'entraîner du pupitre.
import React from 'react';

const ACCENT_BORDERS = {
  default: 'border-encre-noire/35 hover:border-encre-noire',
  ocre: 'border-[var(--color-cordel-ocre)]/65 hover:border-[var(--color-cordel-ocre)]',
  vert: 'border-[var(--color-cordel-vert)]/70 hover:border-[var(--color-cordel-vert)]',
  ardoise: 'border-[var(--color-cordel-bleu-ardoise)]/60 hover:border-[var(--color-cordel-bleu-ardoise)]',
  wood: 'border-cordel-wood/65 hover:border-cordel-wood'
};

const ACCENT_ICONS = {
  default: 'text-cordel-wood',
  ocre: 'text-[var(--color-cordel-ocre)]',
  vert: 'text-[var(--color-cordel-vert)]',
  ardoise: 'text-[var(--color-cordel-bleu-ardoise)] dark:text-encre-noire',
  wood: 'text-cordel-wood'
};

/**
 * Carte-miniature cliquable (ou conteneur statique pour lecteur audio autonome) au style Cordel.
 * Sur PC (>= sm) : encart miniature central façon papier kraft (min-h-[76px]).
 * Sur mobile (< sm) : condensé en 1 ligne de sous-titre pour limiter le défilement.
 */
export default function PupitreMiniCard({
  icon = null,
  title = '',
  badge = null,
  mobileSubtitle = '',
  actionLabel = '',
  isExternal = false,
  accent = 'default',
  onClick = null,
  titleAttr = '',
  alwaysShowBody = false,
  children = null
}) {
  const borderClass = ACCENT_BORDERS[accent] || ACCENT_BORDERS.default;
  const iconClass = ACCENT_ICONS[accent] || ACCENT_ICONS.default;
  const isInteractive = typeof onClick === 'function';
  const Tag = isInteractive ? 'button' : 'div';

  const interactiveClass = isInteractive
    ? 'cursor-pointer hover:-translate-y-0.5 hover:bg-cordel-hover/65 hover:shadow-[3px_3px_0px_0px_var(--encre-noire)] active:translate-y-0'
    : '';

  return (
    <Tag
      type={isInteractive ? 'button' : undefined}
      onClick={isInteractive ? onClick : undefined}
      title={titleAttr || undefined}
      className={`group w-full p-3 rounded-lg border-2 bg-cordel-bg-light text-encre-noire text-left flex flex-col justify-between gap-2 transition-all select-none shadow-[2px_2px_0px_0px_var(--cordel-shadow-color)] ${borderClass} ${interactiveClass}`}
    >
      {/* En-tête : icône xylogravée + titre franc + badge optionnel */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {icon && <span className={`shrink-0 ${iconClass}`}>{icon}</span>}
          <span className="text-xs font-black uppercase tracking-wide text-encre-noire truncate">
            {title}
          </span>
        </div>
        {badge && <span className="shrink-0">{badge}</span>}
      </div>

      {/* Sous-titre condensé sur mobile (< sm) */}
      {!alwaysShowBody && mobileSubtitle && (
        <p className="sm:hidden text-[11px] font-medium text-encre-noire/75 truncate leading-snug">
          {mobileSubtitle}
        </p>
      )}

      {/* Encart miniature vivant façon papier kraft (visible dès sm:, ou toujours si lecteur audio) */}
      {children && (
        <div
          className={`${alwaysShowBody ? 'flex' : 'hidden sm:flex'} flex-col justify-center min-h-[76px] px-2.5 py-2 rounded border border-dashed border-encre-noire/25 bg-[var(--color-cordel-papier-card)]/50 overflow-hidden`}
        >
          {children}
        </div>
      )}

      {/* Pied d'action discret avec flèche modale (→) ou studio externe (↗) */}
      {actionLabel && (
        <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px] font-black uppercase tracking-wider text-cordel-wood">
          <span className="truncate">{actionLabel}</span>
          <span className="shrink-0 transition-transform group-hover:translate-x-0.5">
            {isExternal ? '↗' : '→'}
          </span>
        </div>
      )}
    </Tag>
  );
}
