import React from 'react';

/**
 * Icône SVG Cordel 3x3 représentant le « Gaufrier » applicatif
 * dans un style gravure sur bois / xilogravure.
 * Extrait de `EcosystemAppLauncher.jsx` (protocole anti-monolithe — Lot 9.1).
 */
export function CordelGridIcon({ size = 16, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="3" width="4.5" height="4.5" rx="1" />
      <rect x="16.5" y="3" width="4.5" height="4.5" rx="1" />
      <rect x="3" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="16.5" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="3" y="16.5" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="16.5" width="4.5" height="4.5" rx="1" />
      <rect x="16.5" y="16.5" width="4.5" height="4.5" rx="1" />
    </svg>
  );
}

/** Calcule le style fixe clampé du popover Écosystème dans le viewport courant. */
export function computeEcosystemPopoverStyle(rect, screenWidth, screenHeight) {
  const targetWidth = Math.min(300, Math.max(260, screenWidth - 16));
  const minLeft = 8;
  const maxLeft = Math.max(8, screenWidth - targetWidth - 8);
  const left = Math.max(minLeft, Math.min(rect.right - targetWidth, maxLeft));

  const spaceBelow = screenHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  let top;
  let maxHeight;

  if (spaceBelow < 220 && spaceAbove > spaceBelow) {
    maxHeight = Math.min(440, spaceAbove);
    top = Math.max(8, rect.top - maxHeight - 6);
  } else {
    top = rect.bottom + 8;
    maxHeight = Math.min(460, spaceBelow);
  }

  return {
    position: 'fixed',
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    width: `${Math.round(targetWidth)}px`,
    maxHeight: `${Math.round(maxHeight)}px`
  };
}
