/**
 * Helper de garde-fou 404 et de résolution des hôtes Firebase Hosting
 * pour la Cloud Function HTTP `serveDynamicApp` (`Organizador` et `Mostrador`).
 */

const STATIC_ASSET_EXTENSION_RE =
  /\.(?:js|mjs|cjs|css|map|png|jpe?g|webp|gif|svg|ico|avif|woff2?|ttf|otf|eot|wav|mp3|ogg|m4a|mp4|webm|pdf|txt|xml|wasm|webmanifest|json)$/i;

const DYNAMIC_MANIFEST_PATHS = new Set([
  "/manifest.webmanifest",
  "/api/manifest.webmanifest"
]);

/**
 * Détermine si le chemin demandé correspond à un fichier statique absent
 * (qui ne doit jamais retomber sur un `200 text/html` avec en-tête `immutable`).
 */
function isMissingStaticAssetPath(urlPath = "") {
  const cleanPath = String(urlPath || "").split(/[?#]/)[0].trim().toLowerCase();
  if (!cleanPath || DYNAMIC_MANIFEST_PATHS.has(cleanPath)) {
    return false;
  }
  if (cleanPath === "/assets" || cleanPath.startsWith("/assets/")) {
    return true;
  }
  return STATIC_ASSET_EXTENSION_RE.test(cleanPath);
}

/**
 * Ordonne les sites Firebase Hosting sources pour charger `app.html`
 * en priorité depuis le véritable site qui sert le domaine entrant.
 */
function resolveHostingCandidates({ cleanHost = "", isCustomDomain = false } = {}) {
  const host = String(cleanHost || "").trim().toLowerCase();

  if (
    host === "o-girador-organizador.web.app" ||
    host === "o-girador-organizador.firebaseapp.com"
  ) {
    return ["o-girador-organizador.web.app", "o-girador-7828c.web.app"];
  }

  if (
    host === "o-girador-mostrador.web.app" ||
    host === "o-girador-mostrador.firebaseapp.com"
  ) {
    return [
      "o-girador-mostrador.web.app",
      "o-girador-7828c.web.app",
      "o-girador-organizador.web.app"
    ];
  }

  if (
    isCustomDomain ||
    host === "mostrador.o-girador.com" ||
    (host.includes("mostrador") && !host.includes("organizador"))
  ) {
    return [
      "o-girador-7828c.web.app",
      "o-girador-mostrador.web.app",
      "o-girador-organizador.web.app"
    ];
  }

  return ["o-girador-7828c.web.app", "o-girador-organizador.web.app"];
}

/**
 * Envoie immédiatement un `404 Not Found` non cachable si la requête vise un asset absent.
 * Retourne `true` si la réponse a déjà été terminée, `false` sinon.
 */
function replyIfMissingStaticAsset(req, res) {
  if (!isMissingStaticAssetPath(req?.path || "/")) {
    return false;
  }
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Content-Type", "text/plain; charset=utf-8");
  res.status(404).send("Not Found");
  return true;
}

module.exports = {
  isMissingStaticAssetPath,
  replyIfMissingStaticAsset,
  resolveHostingCandidates
};
