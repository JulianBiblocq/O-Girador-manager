/**
 * Helpers Cloud Functions HTTP (v2) pour le sitemap XML et le fichier robots.txt dynamiques
 * (extraits de `functions/index.js` dans le cadre du protocole anti-monolithe).
 * Étanchéité SEO stricte : Organizador et hôtes non-Mostrador retournent `Disallow: /`
 * et un sitemap vide avec `X-Robots-Tag: noindex, nofollow`.
 */

const { onRequest } = require("firebase-functions/v2/https");
const {
  escapeHtmlMeta,
  resolveIncomingHost,
  normalizeDomainHost,
  isInternalPlatformHost,
  isMostradorPublicHost
} = require("../seoDynamicHelper");

/** Fabrique la Cloud Function HTTP `serveSitemap`. */
function createServeSitemap() {
  return onRequest(async (req, res) => {
    const rawHost = resolveIncomingHost(req);
    const cleanHost = normalizeDomainHost(rawHost);
    const isPublicMostrador = isMostradorPublicHost(rawHost);

    res.set("Content-Type", "text/xml; charset=utf-8");
    res.set("Vary", "Host, X-Forwarded-Host, x-fh-requested-host");
    res.set("Cache-Control", "public, max-age=3600, s-maxage=86400");

    if (!isPublicMostrador) {
      res.set("X-Robots-Tag", "noindex, nofollow");
      return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`);
    }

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

    return res.status(200).send(xml);
  });
}

/** Fabrique la Cloud Function HTTP `serveRobotsTxt`. */
function createServeRobotsTxt() {
  return onRequest(async (req, res) => {
    const rawHost = resolveIncomingHost(req);
    const cleanHost = normalizeDomainHost(rawHost);
    const isPublicMostrador = isMostradorPublicHost(rawHost);

    res.set("Content-Type", "text/plain; charset=utf-8");
    res.set("Vary", "Host, X-Forwarded-Host, x-fh-requested-host");
    res.set("Cache-Control", "public, max-age=3600, s-maxage=86400");

    if (!isPublicMostrador) {
      res.set("X-Robots-Tag", "noindex, nofollow");
      return res.status(200).send("User-agent: *\nDisallow: /\n");
    }

    const effectiveHost = (!isInternalPlatformHost(cleanHost) && cleanHost)
      ? cleanHost
      : (rawHost || "mostrador.o-girador.com");

    const txt = `User-agent: *
Allow: /
Disallow: /app
Disallow: /setup
Disallow: /login

Sitemap: https://${effectiveHost}/sitemap.xml
`;

    return res.status(200).send(txt);
  });
}

module.exports = {
  createServeSitemap,
  createServeRobotsTxt
};
