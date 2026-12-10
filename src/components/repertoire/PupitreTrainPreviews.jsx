// Miniatures vivantes du tiroir « S'entraîner » (Toada à dévoiler, Baque, Tempo, Cantador, Dançador).
import React from 'react';

/**
 * Aperçu « Toada à dévoiler » : 3 lignes étiquetées recouvertes de bandes hachurées Cordel.
 */
export function ToadaRevealMiniPreview({ rythmeLabel, puxadorLabel, choeurLabel }) {
  const rows = [
    { label: rythmeLabel, width: 'w-20' },
    { label: puxadorLabel, width: 'w-28' },
    { label: choeurLabel, width: 'w-24' }
  ];

  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2 min-w-0">
          <span className="w-12 shrink-0 text-[9.5px] font-black uppercase tracking-tight text-encre-noire/75 truncate">
            {row.label}
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 96 12"
            preserveAspectRatio="none"
            className={`h-3 rounded-xs border border-encre-noire/45 text-encre-noire/55 ${row.width} max-w-full`}
          >
            <rect x="0" y="0" width="96" height="12" fill="currentColor" opacity="0.16" />
            {[4, 14, 24, 34, 44, 54, 64, 74, 84, 94].map((x) => (
              <line key={x} x1={x - 6} y1="12" x2={x + 4} y2="0" stroke="currentColor" strokeWidth="1.6" />
            ))}
          </svg>
        </div>
      ))}
    </div>
  );
}

/**
 * Pastilles compactes des pupitres présents dans le Baque complet Sequenciador.
 */
export function BaqueMiniPreview({ instruments = [], fallbackLabel = '' }) {
  if (instruments.length === 0) {
    return (
      <p className="text-[11px] font-bold text-encre-noire/75">
        {fallbackLabel}
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-1">
      {instruments.map((inst) => (
        <span
          key={inst}
          className="text-[10px] font-black px-1.5 py-0.5 rounded bg-cordel-bg-light border border-encre-noire/25 text-encre-noire"
        >
          {inst}
        </span>
      ))}
    </div>
  );
}

/**
 * Mini-rampe visuelle de montée en tempo pour un entraînement progressif Sequenciador.
 */
export function TempoRampMiniPreview({
  startBpm,
  targetBpm,
  totalStages = 4,
  completedCount = 0,
  rangeLabel = ''
}) {
  const barsCount = Math.max(3, Math.min(6, totalStages || 4));
  const bars = Array.from({ length: barsCount }, (_, idx) => ({
    idx,
    heightPct: Math.round(32 + ((idx + 1) / barsCount) * 68),
    isDone: idx < completedCount
  }));

  return (
    <div className="flex flex-col justify-between gap-1.5 h-full">
      <div className="flex items-end gap-1.5 h-9 pt-1">
        {bars.map((bar) => (
          <div
            key={bar.idx}
            className={`flex-1 rounded-t-xs border border-encre-noire/30 transition-colors ${
              bar.isDone ? 'bg-[var(--color-cordel-vert)]' : 'bg-encre-noire/15'
            }`}
            style={{ height: `${bar.heightPct}%` }}
          />
        ))}
      </div>
      <span className="text-[10.5px] font-black text-encre-noire/85 truncate">
        {rangeLabel || `${startBpm} ➔ ${targetBpm} BPM`}
      </span>
    </div>
  );
}

/**
 * Schéma gravé minimaliste Cantador : Puxador ⇄ Chœur + onde vocale.
 */
export function CantadorMiniPreview({ voicesLabel = '', subtitleLabel = '' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 text-encre-noire/85">
      <span className="text-[10.5px] font-black uppercase tracking-wider text-cordel-wood">
        {voicesLabel}
      </span>
      <svg
        viewBox="0 0 160 22"
        className="w-full h-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <path
          d="M4 11 Q 14 3, 24 11 T 44 11 T 64 11 T 84 11 T 104 11 T 124 11 T 144 11 T 156 11"
          opacity="0.45"
        />
        <path
          d="M22 11 Q 32 1, 42 11 T 62 11 T 82 11 T 102 11 T 122 11 T 138 11"
          strokeWidth="2.1"
        />
      </svg>
      <span className="text-[10px] font-bold text-encre-noire/70 truncate max-w-full">
        {subtitleLabel}
      </span>
    </div>
  );
}

/**
 * Repère visuel Dançador : nom de la chorégraphie liée + tracé gravé de mouvement.
 */
export function DancadorMiniPreview({ choreoName = '', subtitleLabel = '' }) {
  return (
    <div className="flex flex-col justify-center gap-1.5 text-encre-noire/85">
      <div className="flex items-center gap-2 min-w-0">
        <svg
          viewBox="0 0 28 28"
          className="w-6 h-6 shrink-0 text-cordel-wood"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="14" cy="5.5" r="2.5" fill="currentColor" />
          <path d="M7 12.5 Q14 9 21 12" />
          <path d="M14 10 L13 18 L8.5 24" />
          <path d="M13 18 L18.5 23.5" />
        </svg>
        <span className="text-xs font-black text-encre-noire leading-tight line-clamp-2">
          {choreoName}
        </span>
      </div>
      <span className="text-[10px] font-bold text-encre-noire/70 truncate">
        {subtitleLabel}
      </span>
    </div>
  );
}
