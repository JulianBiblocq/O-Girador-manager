/**
 * Calcul géométrique strictement borné au viewport pour le parcours guidé (`PoleTourOverlay`).
 * Ré-exporte les utilitaires DOM depuis `poleTourDomUtils.js`.
 */

export {
  findPoleTourTargetElement,
  measureVisibleTargetRect,
  waitForTargetElement
} from './poleTourDomUtils.js';

export const TOUR_SPOTLIGHT_PADDING = 6;

/**
 * Lit la hauteur cumulée des bannières fixes supérieures (démo / simulation).
 */
export function readFixedBannersHeight() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const styles = window.getComputedStyle(document.documentElement);
  const demoHeight = parseFloat(styles.getPropertyValue('--og-demo-banner-h')) || 0;
  const simHeight = parseFloat(styles.getPropertyValue('--og-sim-banner-h')) || 0;
  return Math.max(0, demoHeight) + Math.max(0, simHeight);
}

/**
 * Calcule le halo découpé (spotlight) et le placement en pixels strictement borné au viewport.
 */
export function computePoleTourLayout({
  targetFound,
  targetRect,
  cardSize = null,
  viewport = null,
  fixedBannerHeight = null,
  padding = TOUR_SPOTLIGHT_PADDING
}) {
  const viewportW = viewport?.width ?? (typeof window !== 'undefined' ? window.innerWidth : 1024);
  const viewportH = viewport?.height ?? (typeof window !== 'undefined' ? window.innerHeight : 768);
  const bannerH = typeof fixedBannerHeight === 'number'
    ? Math.max(0, fixedBannerHeight)
    : readFixedBannersHeight();
  const margin = 16;
  const gap = 14;

  const isTargeted = Boolean(targetFound && targetRect);
  const popoverWidth = Math.max(240, Math.min(isTargeted ? 390 : 420, viewportW - margin * 2));
  const cardWidth = cardSize?.width > 0
    ? Math.min(cardSize.width, Math.max(240, viewportW - margin * 2))
    : popoverWidth;
  const cardHeight = cardSize?.height > 0
    ? Math.min(cardSize.height, Math.max(120, viewportH - margin * 2))
    : 280;

  const minTop = margin + bannerH;
  const maxTop = Math.max(minTop, viewportH - cardHeight - margin);
  const maxLeft = Math.max(margin, viewportW - cardWidth - margin);

  if (!isTargeted) {
    const centeredTop = minTop + Math.max(0, (viewportH - minTop - margin - cardHeight) / 2);
    const top = Math.round(Math.max(minTop, Math.min(centeredTop, maxTop)));
    const left = Math.round(Math.max(margin, Math.min((viewportW - cardWidth) / 2, maxLeft)));
    return {
      spotlightStyle: null,
      placementClass: 'popover-centered',
      popoverStyle: {
        position: 'fixed',
        top: `${top}px`,
        left: `${left}px`,
        width: `${popoverWidth}px`,
        zIndex: 9999
      }
    };
  }

  const targetLeft = typeof targetRect.left === 'number' ? targetRect.left : 0;
  const targetWidth = typeof targetRect.width === 'number' ? targetRect.width : viewportW;
  const targetHeight = typeof targetRect.height === 'number'
    ? targetRect.height
    : Math.max(0, targetRect.bottom - targetRect.top);

  const spotlightStyle = {
    position: 'fixed',
    top: `${targetRect.top - padding}px`,
    left: `${targetLeft - padding}px`,
    width: `${targetWidth + padding * 2}px`,
    height: `${targetHeight + padding * 2}px`,
    borderRadius: '8px',
    boxShadow: '0 0 0 9999px color-mix(in srgb, var(--color-encre-noire, #181716) 74%, transparent)',
    border: '2px dashed var(--color-cordel-ocre)',
    pointerEvents: 'none',
    zIndex: 9998,
    transition: 'top 0.22s ease-out, left 0.22s ease-out, width 0.22s ease-out, height 0.22s ease-out'
  };

  const belowTop = targetRect.bottom + gap;
  const aboveTop = targetRect.top - cardHeight - gap;
  let placementClass = 'popover-inset';
  let rawTop = minTop + 12;

  if (belowTop >= minTop && belowTop + cardHeight <= viewportH - margin) {
    placementClass = 'popover-below';
    rawTop = belowTop;
  } else if (aboveTop >= minTop && aboveTop + cardHeight <= viewportH - margin) {
    placementClass = 'popover-above';
    rawTop = aboveTop;
  }

  const top = Math.round(Math.max(minTop, Math.min(rawTop, maxTop)));
  const idealLeft = targetLeft + targetWidth / 2 - cardWidth / 2;
  const left = Math.round(Math.max(margin, Math.min(idealLeft, maxLeft)));

  return {
    spotlightStyle,
    placementClass,
    popoverStyle: {
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      width: `${popoverWidth}px`,
      zIndex: 9999
    }
  };
}
