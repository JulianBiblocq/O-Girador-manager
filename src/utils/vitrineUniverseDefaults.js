/**
 * Presets multi-univers bilingues (`FR` | `PT-BR`) et formatage monétaire anonyme
 * pour la vitrine publique `Mostrador` (`PublicHome`, `PublicSeoHead`, `PublicRecruitmentSection`).
 * Respecte strictement `hasAssociationDanceSection(assocOrTheme)` et la Règle 0.
 */

import { hasAssociationDanceSection } from './associationSectionsHelper.js';
import { normalizeUniverseId } from '../constants/universeDefaults.js';
import { PRESETS } from '../constants/vitrineUniversePresets.js';
import { formatCurrencyAmount, resolveCurrencyCode } from './treasuryMathUtils.js';

/**
 * Résout les textes de secours multi-univers (`FR` | `PT-BR`) en respectant `hasAssociationDanceSection`.
 */
export function resolveVitrineUniversePresets(assocOrTheme = {}, locale = 'fr') {
  const lang = String(locale || 'fr').toLowerCase().startsWith('pt') ? 'pt' : 'fr';
  const rawUniverse = assocOrTheme?.universeId || assocOrTheme?.universe || '';
  const universeKey = rawUniverse ? normalizeUniverseId(rawUniverse) : 'generic';
  const hasDance = hasAssociationDanceSection(assocOrTheme);
  const pack = (PRESETS[universeKey] || PRESETS.generic)[lang];
  const danceKw = hasDance ? (lang === 'pt' ? ', dança' : ', danse') : '';
  return {
    universeKey,
    hasDance,
    catchphrase: pack.catchphrase,
    description: pack.description,
    vieAssociative: hasDance ? pack.vieWithDance : pack.vieNoDance,
    seoKeywords: `${pack.keywords}${danceKw}`
  };
}

/**
 * Retourne un texte personnalisé saisi par l'association, ou bascule sur la traduction active
 * si la valeur est vide ou identique au texte FR par défaut historique non modifié.
 */
export function resolveVitrineText(customValue, legacyDefaultFr, translatedFallback) {
  const clean = typeof customValue === 'string' ? customValue.trim() : '';
  if (!clean) return translatedFallback;
  if (legacyDefaultFr && clean === legacyDefaultFr.trim()) {
    return translatedFallback;
  }
  return clean;
}

/**
 * Convertit une URL YouTube ou Vimeo classique en URL embed sécurisée pour iframe.
 */
export function getEmbedVideoUrl(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    if (url.includes('youtube.com/watch')) {
      const videoId = new URL(url).searchParams.get('v');
      return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
    }
    if (url.includes('youtu.be/')) {
      const videoId = url.split('youtu.be/')[1]?.split('?')[0];
      return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
    }
    if (url.includes('youtube.com/embed/')) return url;
    if (url.includes('vimeo.com/')) {
      const videoId = url.split('vimeo.com/')[1]?.split('?')[0];
      return videoId ? `https://player.vimeo.com/video/${videoId}` : null;
    }
  } catch {
    console.warn('Format URL vidéo non reconnu :', url);
  }
  return null;
}

/**
 * Formate un tarif de formule publique (numérique ou libellé libre) selon la devise de l'association
 * en mode 100 % anonyme via `formatCurrencyAmount`.
 */
export function resolvePublicFormuleTarifLabel(rawTarif, { currency = 'EUR', locale = 'fr' } = {}) {
  if (rawTarif === null || rawTarif === undefined || rawTarif === '') return '';
  if (typeof rawTarif === 'number' && Number.isFinite(rawTarif)) {
    return formatCurrencyAmount(rawTarif, { currency: resolveCurrencyCode(currency), locale });
  }
  const str = String(rawTarif).trim();
  if (/^\d+(?:[.,]\d{1,2})?$/.test(str)) {
    return formatCurrencyAmount(str, { currency: resolveCurrencyCode(currency), locale });
  }
  return str;
}
