/**
 * Utilitaires de mode capture automatisé (`?capture=1`) et vignettes SVG locales
 * garantissant 0 requête externe (Google Fonts, YouTube thumbnails) en Mode Démo / Capture.
 */

/** Retourne vrai lorsque l'URL contient `?capture=1`. */
export function isCaptureMode() {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search || '').get('capture') === '1';
  } catch {
    return false;
  }
}

/** Génère une vignette SVG Cordel autonome en data-URI pour remplacer les miniatures externes. */
export function getDemoVideoPosterDataUri(label = 'O Girador') {
  const safeLabel = String(label || 'O Girador')
    .slice(0, 42)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">',
    '<rect width="640" height="360" fill="#181716"/>',
    '<rect x="14" y="14" width="612" height="332" rx="10" fill="#2d261f" stroke="#c05621" stroke-width="4" stroke-dasharray="10 6"/>',
    '<circle cx="320" cy="158" r="46" fill="#c05621" stroke="#f4ecd8" stroke-width="4"/>',
    '<polygon points="306,136 306,180 346,158" fill="#f4ecd8"/>',
    `<text x="320" y="252" text-anchor="middle" font-family="Georgia,serif" font-size="22" font-weight="bold" fill="#f4ecd8">${safeLabel}</text>`,
    '<text x="320" y="284" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="bold" fill="#f4ecd8" opacity="0.72">APERCU VIDEO HORS-LIGNE</text>',
    '</svg>'
  ].join('');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
