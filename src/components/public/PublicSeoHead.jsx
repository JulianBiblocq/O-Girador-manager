import { useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import { isCustomDomainHost } from '../../utils/tenantUtils';
import { isLockedVitrineHost } from '../../utils/vitrineLockUtils';
import { resolveVitrineUniversePresets } from '../../utils/vitrineUniverseDefaults';

/**
 * Supprime un nœud DOM uniquement s'il est encore rattaché à un parent valide.
 */
function safeDetachNode(el) {
  if (el && el.parentNode) {
    el.parentNode.removeChild(el);
  }
}

/**
 * Synchronise une balise `<meta>` unique dans `document.head` de façon idempotente
 * sans collision DOM avec `react-helmet-async` lors des transitions de montage.
 */
function upsertSingleMetaTag(attrKey, attrVal, content) {
  if (typeof document === 'undefined' || !document.head || content === undefined || content === null) return;
  const selector = `meta[${attrKey}="${attrVal}"]`;
  const existing = Array.from(document.head.querySelectorAll(selector));
  if (existing.length === 0) {
    const meta = document.createElement('meta');
    meta.setAttribute(attrKey, attrVal);
    meta.setAttribute('content', String(content));
    document.head.appendChild(meta);
    return;
  }
  existing[0].setAttribute('content', String(content));
  existing.slice(1).forEach(safeDetachNode);
}

/**
 * Synchronise la balise `<link rel="canonical">` unique dans `document.head`.
 */
function upsertCanonicalLink(href) {
  if (typeof document === 'undefined' || !document.head || !href) return;
  const existing = Array.from(document.head.querySelectorAll('link[rel="canonical"]'));
  if (existing.length === 0) {
    const link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    link.setAttribute('href', href);
    document.head.appendChild(link);
    return;
  }
  existing[0].setAttribute('href', href);
  existing.slice(1).forEach(safeDetachNode);
}

/**
 * Calcule l'URL canonique publique alignée sur `serveDynamicApp` (sans `www.` sur domaine dédié).
 */
function resolveClientCanonicalUrl() {
  if (typeof window === 'undefined') return '';
  const rawHost = (window.location.hostname || '').trim().toLowerCase();
  if (!rawHost) return '';
  const cleanHost = rawHost.replace(/^www\./, '');
  const path = window.location.pathname || '/';
  if (isCustomDomainHost(cleanHost)) {
    const normPath = (!path || path === '/' || path === '/vitrine' || path === '/mostrador') ? '/' : path;
    return `https://${cleanHost}${normPath}`;
  }
  return `${window.location.protocol}//${rawHost}${path}`;
}

/**
 * Synchronisation SEO côté client (dédoublonnage `<head>` sûr) pour la Vitrine (`Mostrador`).
 * Respecte l'univers culturel (`universeId`), `hasAssociationDanceSection` et la locale active (`FR` | `PT-BR`).
 */
export default function PublicSeoHead({ publicTheme = {}, associationName = '', branding = {} }) {
  const { t, locale } = useTranslation();
  const isPt = String(locale || 'fr').toLowerCase().startsWith('pt');
  const htmlLang = isPt ? 'pt-BR' : 'fr';
  const ogLocale = isPt ? 'pt_BR' : 'fr_FR';
  const universePresets = resolveVitrineUniversePresets(publicTheme, locale);

  const cleanName = (associationName || publicTheme?.associationName || '').trim();
  const displayTitle = publicTheme?.seoTitle?.trim()
    || (cleanName ? t('vitrine.public.seoDefaultTitleWithName', { name: cleanName }) : 'O Girador');
  const displayDescription = publicTheme?.seoDescription?.trim()
    || publicTheme?.publicCatchphrase?.trim()
    || (cleanName
      ? t('vitrine.public.seoDefaultDescWithName', { name: cleanName })
      : t('vitrine.public.seoDefaultDescGeneric'));

  const userKeywords = publicTheme?.seoKeywords ? publicTheme.seoKeywords.trim() : '';
  const finalKeywords = userKeywords
    ? `${userKeywords}, ${universePresets.seoKeywords}`
    : universePresets.seoKeywords;
  const ogImage = publicTheme?.publicHeroImage || branding?.logoUrl || publicTheme?.logoUrl || branding?.combinedLogoUrl || '/og-girador-frame.png';
  const faviconUrl = branding?.logoUrl || publicTheme?.logoUrl || publicTheme?.branding?.logoUrl || '';
  const canonicalUrl = resolveClientCanonicalUrl();
  const siteName = cleanName || 'O Girador';

  useEffect(() => {
    if (typeof document === 'undefined' || !document.head) return;
    document.documentElement.lang = htmlLang;
    document.title = displayTitle;
    upsertSingleMetaTag('name', 'title', displayTitle);
    upsertSingleMetaTag('name', 'description', displayDescription);
    upsertSingleMetaTag('name', 'keywords', finalKeywords);
    upsertSingleMetaTag('name', 'generator', 'O Girador');
    upsertSingleMetaTag('name', 'author', 'O Girador');
    const robotsDirective = (typeof window !== 'undefined' && isLockedVitrineHost(window.location.hostname))
      ? 'index, follow'
      : 'noindex, nofollow';
    upsertSingleMetaTag('name', 'robots', robotsDirective);
    upsertSingleMetaTag('property', 'og:type', 'website');
    upsertSingleMetaTag('property', 'og:locale', ogLocale);
    upsertSingleMetaTag('property', 'og:site_name', siteName);
    upsertSingleMetaTag('property', 'og:title', displayTitle);
    upsertSingleMetaTag('property', 'og:description', displayDescription);
    upsertSingleMetaTag('property', 'og:image', ogImage);
    upsertSingleMetaTag('property', 'og:image:secure_url', ogImage);
    upsertSingleMetaTag('property', 'og:image:alt', displayTitle);
    upsertSingleMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertSingleMetaTag('name', 'twitter:title', displayTitle);
    upsertSingleMetaTag('name', 'twitter:description', displayDescription);
    upsertSingleMetaTag('name', 'twitter:image', ogImage);
    if (canonicalUrl) {
      upsertCanonicalLink(canonicalUrl);
      upsertSingleMetaTag('property', 'og:url', canonicalUrl);
      upsertSingleMetaTag('name', 'twitter:url', canonicalUrl);
    }
    if (faviconUrl) {
      const fav = document.getElementById('favicon') || document.querySelector('link[rel="icon"]');
      if (fav) fav.setAttribute('href', faviconUrl);
      const apple = document.querySelector('link[rel="apple-touch-icon"]');
      if (apple) apple.setAttribute('href', faviconUrl);
    }
  }, [displayTitle, displayDescription, finalKeywords, ogImage, faviconUrl, siteName, canonicalUrl, htmlLang, ogLocale]);

  return null;
}
