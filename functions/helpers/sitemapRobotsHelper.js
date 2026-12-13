/**
 * Helpers Cloud Functions HTTP (v2) pour le sitemap XML et le fichier robots.txt dynamiques
 * (extraits de `functions/index.js` dans le cadre du protocole anti-monolithe).
 */

const { onRequest } = require("firebase-functions/v2/https");
const {
  escapeHtmlMeta,
  resolveIncomingHost,
  normalizeDomainHost,
  isInternalPlatformHost
} = require("../seoDynamicHelper");

/** Fabrique la Cloud Function HTTP `serveSitemap`. */
function createServeSitemap() {
  return onRequest(async (req, res) => {
    const rawHost = resolveIncomingHost(req);
    const cleanHost = normalizeDomainHost(rawHost);
    const effectiveHost = (!isInternalPlatformHost(cleanHost) && cleanHost)
      ? cleanHost
      : (rawHost || "mostrador.o-girador.com");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
   <url>
      <loc>https://${escapeHtmlMeta(effectiveHost)}/</loc>
      <lastmod>${new Date().toISOString().split("T")[0]}</lastmod>
      <changefreq>weekly</changefreq>
      <priority>1.0</priority>
   </url>
</urlset>`;

    res.set("Content-Type", "text/xml; charset=utf-8");
    res.set("Vary", "Host, X-Forwarded-Host, x-fh-requested-host");
    res.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
    res.status(200).send(xml);
  });
}

/** Fabrique la Cloud Function HTTP `serveRobotsTxt`. */
function createServeRobotsTxt() {
  return onRequest(async (req, res) => {
    const rawHost = resolveIncomingHost(req);
    const cleanHost = normalizeDomainHost(rawHost);
    const effectiveHost = (!isInternalPlatformHost(cleanHost) && cleanHost)
      ? cleanHost
      : (rawHost || "mostrador.o-girador.com");

    const txt = `User-agent: *
Allow: /

Sitemap: https://${effectiveHost}/sitemap.xml`;

    res.set("Content-Type", "text/plain; charset=utf-8");
    res.set("Vary", "Host, X-Forwarded-Host, x-fh-requested-host");
    res.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
    res.status(200).send(txt);
  });
}

module.exports = {
  createServeSitemap,
  createServeRobotsTxt
};
