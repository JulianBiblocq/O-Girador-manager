// Miniatures vivantes du tiroir « Supports » (Paroles, Tablature, Partition, Signes, Culture).
import React from 'react';
import { XiloHand } from '../XiloIcons';

/**
 * Aperçu des 2 à 3 premiers vers de la Toada en italique entre guillemets.
 */
export function LyricsMiniPreview({ lyrics, fallbackTitle = '', emptyLabel = '' }) {
  const lines = lyrics?.lines || [];
  if (lines.length === 0) {
    const meta = [lyrics?.nacao, lyrics?.rythme].filter(Boolean).join(' • ');
    return (
      <p className="text-[11px] italic text-encre-noire/70 line-clamp-2">
        {meta || fallbackTitle || emptyLabel}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 text-[11px] italic leading-snug text-encre-noire/90">
      {lines.map((line, idx) => (
        <p key={idx} className="truncate">
          {idx === 0 ? '« ' : ''}
          {line}
          {idx === lines.length - 1 ? ' »' : ''}
        </p>
      ))}
    </div>
  );
}

/**
 * Aperçu monospace de jusqu'à 3 pistes percussives alignées.
 */
export function TablatureMiniPreview({ rows = [] }) {
  if (rows.length === 0) {
    return (
      <p className="font-mono text-[11px] text-encre-noire/70 truncate">
        | x - - x  - - x - |
      </p>
    );
  }

  return (
    <div className="font-mono text-[10.5px] leading-snug text-encre-noire/90 flex flex-col gap-1">
      {rows.map((row, idx) => (
        <div key={idx} className="flex items-center gap-1.5 min-w-0">
          {row.label && (
            <span className="w-14 shrink-0 font-bold text-cordel-wood truncate">
              {row.label}
            </span>
          )}
          <span className="truncate tracking-tight">{row.steps}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Aperçu vectoriel sobre d'une double portée vocale (Puxador / Chœur) + métrique & tonalité.
 */
export function ScoreMiniPreview({ metric = '', tonality = '', voicePairLabel = '' }) {
  const metaLabel = [metric, tonality].filter(Boolean).join(' • ');

  return (
    <div className="flex flex-col gap-1.5 text-encre-noire/80">
      <svg viewBox="0 0 180 46" className="w-full h-11 overflow-visible" fill="none" stroke="currentColor">
        <line x1="6" y1="5" x2="6" y2="41" strokeWidth="1.8" />
        {[6, 10, 14, 18].map((y) => (
          <line key={`t-${y}`} x1="6" y1={y} x2="174" y2={y} strokeWidth="0.7" opacity="0.5" />
        ))}
        {[28, 32, 36, 40].map((y) => (
          <line key={`b-${y}`} x1="6" y1={y} x2="174" y2={y} strokeWidth="0.7" opacity="0.5" />
        ))}
        <line x1="92" y1="6" x2="92" y2="40" strokeWidth="0.9" strokeDasharray="2 2" opacity="0.65" />
        <line x1="174" y1="6" x2="174" y2="40" strokeWidth="1.4" />
        <ellipse cx="32" cy="14" rx="3.2" ry="2.2" fill="currentColor" />
        <line x1="35" y1="14" x2="35" y2="4" strokeWidth="1.2" />
        <ellipse cx="58" cy="10" rx="3.2" ry="2.2" fill="currentColor" />
        <line x1="61" y1="10" x2="61" y2="2" strokeWidth="1.2" />
        <ellipse cx="114" cy="36" rx="3.2" ry="2.2" fill="currentColor" />
        <line x1="117" y1="36" x2="117" y2="26" strokeWidth="1.2" />
        <ellipse cx="144" cy="32" rx="3.2" ry="2.2" fill="currentColor" />
        <line x1="147" y1="32" x2="147" y2="22" strokeWidth="1.2" />
      </svg>
      <div className="flex items-center justify-between gap-1 text-[9.5px] font-bold text-encre-noire/75 truncate">
        <span className="truncate">{voicePairLabel}</span>
        {metaLabel && <span className="shrink-0 font-black text-cordel-wood">{metaLabel}</span>}
      </div>
    </div>
  );
}

/**
 * Mosaïque des 3 premières vignettes de Signes du Mestre + pastille +N.
 */
export function SignalsMiniPreview({ items = [], remainingCount = 0, fallbackLabel = '' }) {
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 text-[11px] font-bold text-encre-noire/75">
        <XiloHand size={18} className="text-cordel-wood shrink-0" />
        <span className="truncate">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 min-w-0">
      {items.map((sig) => (
        <div key={sig.id} className="flex flex-col items-center gap-0.5 w-12 shrink-0">
          <div className="w-10 h-10 rounded border border-encre-noire/20 bg-cordel-bg-light flex items-center justify-center overflow-hidden">
            {sig.imageUrl ? (
              <img
                src={sig.imageUrl}
                alt={sig.name}
                className="w-full h-full object-contain p-0.5"
                loading="lazy"
              />
            ) : (
              <XiloHand size={15} className="text-cordel-wood" />
            )}
          </div>
          <span className="text-[9px] font-bold text-encre-noire/80 truncate w-full text-center">
            {sig.name}
          </span>
        </div>
      ))}
      {remainingCount > 0 && (
        <span className="text-[10px] font-black px-1.5 py-0.5 rounded border border-encre-noire/20 bg-cordel-bg text-encre-noire shrink-0">
          +{remainingCount}
        </span>
      )}
    </div>
  );
}

/**
 * Aperçu de la fiche culturelle principale (titre + extrait 2 lignes ou catégorie).
 */
export function CultureMiniPreview({ title = '', excerpt = '', category = '', fallbackTitle = '' }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="text-[11px] font-black text-encre-noire truncate">
        {title || fallbackTitle}
      </span>
      {excerpt ? (
        <p className="text-[10.5px] text-encre-noire/80 leading-snug line-clamp-2">
          {excerpt}
        </p>
      ) : category ? (
        <span className="text-[10px] font-bold uppercase tracking-wide text-cordel-wood truncate">
          {category}
        </span>
      ) : null}
    </div>
  );
}
