/**
 * Helper de génération HTML minimal bilingue (`FR` | `PT-BR`) pour `serveDynamicApp`
 * (injection `html[lang]` / `og:locale`, aperçu bot d'invitation et HTML SEO de secours).
 */

const { escapeHtmlMeta } = require("../seoDynamicHelper");

/**
 * Injecte `<html lang="...">`, `<meta property="og:locale" content="..." />` et ajuste
 * sélectivement `translate` / `meta[name="google"]` (`allowTranslate = true` sur Mostrador :
 * autorise la traduction navigateur tout en préservant `notranslate` sur Organizador privé).
 */
function applyLocaleToHtml(
  htmlContent,
  localeInfo = { htmlLang: "fr", ogLocale: "fr_FR" },
  { allowTranslate = false } = {}
) {
  const safeLang = escapeHtmlMeta(localeInfo?.htmlLang || "fr");
  const safeOgLocale = escapeHtmlMeta(localeInfo?.ogLocale || "fr_FR");
  let updated = String(htmlContent || "");

  if (/<html\b[^>]*\blang=(?:"[^"]*"|'[^']*')/i.test(updated)) {
    updated = updated.replace(/(<html\b[^>]*\blang=)(?:"[^"]*"|'[^']*')/i, `$1"${safeLang}"`);
  } else {
    updated = updated.replace(/<html\b/i, `<html lang="${safeLang}"`);
  }

  if (allowTranslate) {
    if (/<html\b[^>]*\btranslate=(?:"[^"]*"|'[^']*')/i.test(updated)) {
      updated = updated.replace(/(<html\b[^>]*\btranslate=)(?:"[^"]*"|'[^']*')/i, '$1"yes"');
    } else {
      updated = updated.replace(/<html\b/i, '<html translate="yes"');
    }
    updated = updated.replace(/^\s*<meta\s+name=(?:"google"|'google')\s+content=(?:"notranslate"|'notranslate')\s*\/?>\s*\r?\n?/gim, "");
  }

  const ogLocaleTag = `<meta property="og:locale" content="${safeOgLocale}" />`;
  if (/<meta\s+property=(?:"og:locale"|'og:locale')[^>]*>/i.test(updated)) {
    updated = updated.replace(/<meta\s+property=(?:"og:locale"|'og:locale')[^>]*>/i, ogLocaleTag);
  } else if (/<meta\s+property=(?:"og:type"|'og:type')[^>]*>/i.test(updated)) {
    updated = updated.replace(/(<meta\s+property=(?:"og:type"|'og:type')[^>]*>)/i, `$1\n    ${ogLocaleTag}`);
  } else {
    updated = updated.replace(/<\/head>/i, `    ${ogLocaleTag}\n</head>`);
  }
  return updated;
}

/**
 * Assemble une liste de paires `[attr, key, val]` en balises `<meta>` HTML sûres.
 */
function renderMetaList(entries) {
  return entries.map(([attr, key, val]) => `<meta ${attr}="${key}" content="${val}" />`);
}

/**
 * Construit un document HTML minimal sécurisé avec métadonnées SEO & OpenGraph bilingues.
 */
function buildMinimalSeoDocument({
  lang,
  title,
  desc,
  canonical,
  ogUrl,
  siteName,
  image,
  ogLocale,
  robotsContent = "noindex, nofollow",
  extraHead = [],
  bodyHtml = ""
}) {
  const ogEntries = [
    ["property", "og:type", "website"],
    ["property", "og:locale", ogLocale],
    ["property", "og:site_name", siteName],
    ["property", "og:url", ogUrl],
    ["property", "og:title", title],
    ["property", "og:description", desc],
    ["property", "og:image", image]
  ];
  const headLines = [
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `<meta name="robots" content="${escapeHtmlMeta(robotsContent)}" />`,
    `<title>${title}</title>`,
    `<meta name="description" content="${desc}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    ...renderMetaList(ogEntries),
    ...extraHead
  ];
  return `<!DOCTYPE html>\n<html lang="${lang}">\n<head>\n  ${headLines.join("\n  ")}\n</head>\n${bodyHtml}\n</html>`;
}

/**
 * Génère la page HTML allégée bilingue pour les robots d'aperçu sur les liens d'invitation.
 */
function buildInviteBotHtml({ seoTitle, seoDesc, seoImage, seoUrl, canonicalUrl, targetRedirectUrl, localeInfo }) {
  const title = escapeHtmlMeta(seoTitle);
  const desc = escapeHtmlMeta(seoDesc);
  const image = escapeHtmlMeta(seoImage);
  const openAppLabel = localeInfo?.isPt ? "Acessar o aplicativo" : "Accéder à l'application";
  const extraHead = renderMetaList([
    ["property", "og:image:secure_url", image],
    ["property", "og:image:type", "image/png"],
    ["property", "og:image:width", "512"],
    ["property", "og:image:height", "512"],
    ["property", "og:image:alt", title],
    ["name", "twitter:card", "summary"],
    ["name", "twitter:title", title],
    ["name", "twitter:description", desc],
    ["name", "twitter:image", image]
  ]);
  const bodyHtml = [
    '<body style="font-family:sans-serif;text-align:center;padding:2rem;background:#f4ecd8;color:#181716;">',
    `  <h2>${title}</h2>`,
    `  <p>${desc}</p>`,
    `  <p><a href="${escapeHtmlMeta(targetRedirectUrl)}">${openAppLabel}</a></p>`,
    `  <script>window.location.replace(${JSON.stringify(targetRedirectUrl)});</script>`,
    "</body>"
  ].join("\n");

  return buildMinimalSeoDocument({
    lang: escapeHtmlMeta(localeInfo?.htmlLang || "fr"),
    title,
    desc,
    canonical: escapeHtmlMeta(canonicalUrl),
    ogUrl: escapeHtmlMeta(seoUrl),
    siteName: "O Girador",
    image,
    ogLocale: escapeHtmlMeta(localeInfo?.ogLocale || "fr_FR"),
    robotsContent: "noindex, nofollow",
    extraHead,
    bodyHtml
  });
}

/**
 * Génère le document HTML SEO minimal bilingue de secours si `app.html` est indisponible.
 */
function buildFallbackSeoHtml({ seoTitle, seoDesc, seoImage, canonicalUrl, siteName, manifestHref, localeInfo, robotsContent = "noindex, nofollow" }) {
  const title = escapeHtmlMeta(seoTitle);
  const desc = escapeHtmlMeta(seoDesc);
  const canonical = escapeHtmlMeta(canonicalUrl);
  return buildMinimalSeoDocument({
    lang: escapeHtmlMeta(localeInfo?.htmlLang || "fr"),
    title,
    desc,
    canonical,
    ogUrl: canonical,
    siteName: escapeHtmlMeta(siteName),
    image: escapeHtmlMeta(seoImage),
    ogLocale: escapeHtmlMeta(localeInfo?.ogLocale || "fr_FR"),
    robotsContent,
    extraHead: [`<link id="app-manifest" rel="manifest" href="${escapeHtmlMeta(manifestHref)}" />`],
    bodyHtml: `<body><h1>${title}</h1><p>${desc}</p></body>`
  });
}

module.exports = {
  applyLocaleToHtml,
  buildInviteBotHtml,
  buildFallbackSeoHtml
};
