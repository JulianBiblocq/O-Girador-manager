/**
 * Parseur Atom/RSS XML sans clé API pour les flux publics de playlists YouTube
 * (`https://www.youtube.com/feeds/videos.xml?playlist_id=...`).
 */

const MIN_ITEMS = 1;
const MAX_ITEMS = 24;
const DEFAULT_ITEMS = 12;
const PRIVATE_TITLES = new Set(["Private video", "Deleted video"]);

const XML_ENTITIES = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">"
};

/** Borne strictement `maxItems` entre 1 et 24 (défaut 12). */
function clampMaxItems(rawValue) {
  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_ITEMS;
  return Math.min(MAX_ITEMS, Math.max(MIN_ITEMS, parsed));
}

/** Décode les entités XML nommées et numériques en une seule passe (évite le double décodage). */
function decodeXmlEntities(text) {
  if (typeof text !== "string" || !text) return "";
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity) => {
    if (entity.startsWith("#x")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return Object.prototype.hasOwnProperty.call(XML_ENTITIES, entity) ? XML_ENTITIES[entity] : match;
  });
}

/** Parse un flux public Atom/RSS YouTube (`feeds/videos.xml`) sans clé API. */
function parseYoutubeAtomFeedXml(xmlText, maxItems = DEFAULT_ITEMS) {
  if (typeof xmlText !== "string" || !xmlText) {
    return { items: [], playlistTitle: "" };
  }
  const limit = clampMaxItems(maxItems);
  const firstEntryIdx = xmlText.indexOf("<entry");
  const headerSlice = firstEntryIdx >= 0 ? xmlText.slice(0, firstEntryIdx) : xmlText;
  const feedTitleMatch = headerSlice.match(/<title[^>]*>([\s\S]*?)<\/title>/);
  const playlistTitle = feedTitleMatch ? decodeXmlEntities(feedTitleMatch[1]).trim() : "";

  const entryRegex = /<entry\b[^>]*>([\s\S]*?)<\/entry>/g;
  const seen = new Set();
  const items = [];
  let entryMatch;

  while ((entryMatch = entryRegex.exec(xmlText)) !== null && items.length < limit) {
    const block = entryMatch[1];
    const idMatch = block.match(/<yt:videoId>\s*([a-zA-Z0-9_-]{11})\s*<\/yt:videoId>/);
    if (!idMatch) continue;
    const videoId = idMatch[1];
    if (seen.has(videoId)) continue;

    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/);
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]).trim() : "";
    if (PRIVATE_TITLES.has(title)) continue;

    seen.add(videoId);
    items.push({ videoId, title });
  }

  return { items, playlistTitle };
}

module.exports = {
  clampMaxItems,
  PRIVATE_TITLES,
  decodeXmlEntities,
  parseYoutubeAtomFeedXml
};
