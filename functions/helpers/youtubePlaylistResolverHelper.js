/**
 * Résolution hybride serveur des playlists YouTube pour `manageCommsStudioVitrine` :
 * - Niveau 1 : API YouTube Data v3 via clé privée de l'association (ou env serveur).
 * - Niveau 2 : Flux public Atom/RSS YouTube (sans clé API, sans quota).
 * Aucune clé API n'est jamais renvoyée au client.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const {
  canManageStudioSettings,
  loadTargetAssociation
} = require("./commsStudioVitrinePolicyHelper");
const {
  clampMaxItems,
  PRIVATE_TITLES,
  decodeXmlEntities,
  parseYoutubeAtomFeedXml
} = require("./youtubePlaylistXmlHelper");

const PLAYLIST_ID_REGEX = /^[a-zA-Z0-9_-]{10,64}$/;
const FETCH_TIMEOUT_MS = 6000;
const UNLISTED_OR_KEY_REASON = "playlist_requires_api_key_or_public";

/** Exécute une requête HTTP avec délai d'expiration strict (`6s`). */
async function fetchWithTimeout(url, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetchImpl(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Niveau 1 : Résolution via l'API YouTube Data v3 (clé privée association ou env). */
async function fetchFromYoutubeApi(playlistId, apiKey, maxItems, fetchImpl) {
  const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=${maxItems}&playlistId=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(apiKey)}`;
  const response = await fetchWithTimeout(url, fetchImpl);
  if (!response.ok) return { ok: false, status: response.status };

  const data = await response.json();
  const seen = new Set();
  const items = [];

  for (const entry of data?.items || []) {
    const snippet = entry?.snippet;
    const videoId = snippet?.resourceId?.videoId;
    const title = typeof snippet?.title === "string" ? snippet.title.trim() : "";
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId) || PRIVATE_TITLES.has(title) || seen.has(videoId)) {
      continue;
    }
    seen.add(videoId);
    items.push({ videoId, title });
    if (items.length >= maxItems) break;
  }

  return { ok: true, items, playlistTitle: "", source: "youtube_api" };
}

/** Niveau 2 : Repli sans clé API via le flux public Atom/RSS YouTube. */
async function fetchFromYoutubeRss(playlistId, maxItems, fetchImpl) {
  const url = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
  const response = await fetchWithTimeout(url, fetchImpl);
  if (!response.ok) return { ok: false, status: response.status };

  const xmlText = await response.text();
  const parsed = parseYoutubeAtomFeedXml(xmlText, maxItems);
  if (parsed.items.length === 0) return { ok: false, status: 404 };

  return { ok: true, items: parsed.items, playlistTitle: parsed.playlistTitle, source: "youtube_rss" };
}

/** Charge la clé API YouTube côté serveur sans jamais la renvoyer au client. */
async function loadServerYoutubeApiKey(db, assocId, assocData) {
  try {
    const credSnap = await db.collection("associations").doc(assocId)
      .collection("private_settings").doc("credentials").get();
    const privateKey = credSnap.exists ? String(credSnap.data()?.youtubeApiKey || "").trim() : "";
    if (privateKey) return privateKey;
  } catch {
    // Repli vers le champ legacy ou la variable d'environnement serveur
  }
  return String(assocData?.youtubeApiKey || process.env.YOUTUBE_API_KEY || "").trim();
}

/** Action callable `resolve_youtube_playlist` protégée par `canManageStudioSettings`. */
async function executeResolveYoutubePlaylist({ db, callerData, payload, fetchImpl = fetch }) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  if (!canManageStudioSettings({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits du Pôle Studio requis.");
  }

  const playlistId = String(payload.playlistId || "").trim();
  if (!PLAYLIST_ID_REGEX.test(playlistId)) {
    throw new HttpsError("invalid-argument", "Identifiant de playlist YouTube invalide.");
  }
  const maxItems = clampMaxItems(payload.maxItems);
  const apiKey = await loadServerYoutubeApiKey(db, assocId, assocData);

  if (apiKey) {
    try {
      const apiRes = await fetchFromYoutubeApi(playlistId, apiKey, maxItems, fetchImpl);
      if (apiRes.ok) return { items: apiRes.items, playlistTitle: apiRes.playlistTitle, source: apiRes.source };
    } catch {
      // Bascule gracieuse vers le flux RSS public sans clé
    }
  }

  try {
    const rssRes = await fetchFromYoutubeRss(playlistId, maxItems, fetchImpl);
    if (rssRes.ok) return { items: rssRes.items, playlistTitle: rssRes.playlistTitle, source: rssRes.source };
  } catch {
    // Traitement unifié ci-dessous si le flux public est inaccessible
  }

  throw new HttpsError(
    "failed-precondition",
    "PLAYLIST_UNLISTED_OR_API_KEY_REQUIRED",
    { reason: UNLISTED_OR_KEY_REASON, hasApiKey: Boolean(apiKey) }
  );
}

module.exports = {
  executeResolveYoutubePlaylist,
  parseYoutubeAtomFeedXml,
  decodeXmlEntities,
  UNLISTED_OR_KEY_REASON
};
