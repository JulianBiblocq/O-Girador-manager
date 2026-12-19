/**
 * Helpers textuels purs associés au décodeur MIME `.mbox` :
 * conversion HTML -> texte brut, extraction d'adresses et nettoyage des citations.
 */

const HTML_ENTITIES = Object.fromEntries([
  ['nbsp', ' '], ['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"],
  ['eacute', 'é'], ['egrave', 'è'], ['ecirc', 'ê'], ['agrave', 'à'], ['acirc', 'â'],
  ['ccedil', 'ç'], ['ocirc', 'ô'], ['ucirc', 'û'], ['ugrave', 'ù'], ['atilde', 'ã'],
  ['otilde', 'õ'], ['euro', '€'], ['rsquo', "'"], ['lsquo', "'"], ['ldquo', '"'],
  ['rdquo', '"'], ['ndash', '-'], ['mdash', '-']
]);

const QUOTE_CUT_RES = [
  /^Le\s+.+\s+a\s+[eé]crit\s*:/i,
  /^On\s+.+\s+wrote\s*:/i,
  /^Em\s+.+\s+escreveu\s*:/i,
  /^-{2,}\s*(?:Message d'origine|Original Message|Forwarded message|Message transf[eé]r[eé])/i,
  /^(?:De|From)\s*:\s*.+@.+/i
];

const ADDR_ANGLE_RE = /(?:"?([^"<]*)"?\s*)?<([^<>\s]+@[^<>\s]+)>/g;
const ADDR_BARE_RE = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;

/** Convertit un fragment HTML simple en texte brut lisible sans balises ni scripts. */
export function htmlToPlainText(html = '') {
  return String(html || '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(?:p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&([a-zA-Z]+);/g, (full, name) => HTML_ENTITIES[name.toLowerCase()] ?? full)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Extrait et dédoublonne les adresses e-mail `{ name, email, domain }` d'un en-tête décodé. */
export function extractEmailAddressesFromDecoded(decoded = '') {
  const found = new Map();
  const addEntry = (rawEmail, rawName = '') => {
    const email = rawEmail.trim().toLowerCase();
    const domain = email.split('@')[1] || '';
    if (email && domain && !found.has(email)) {
      found.set(email, { name: rawName.replace(/^["']|["']$/g, '').trim(), email, domain });
    }
  };
  for (const m of String(decoded || '').matchAll(ADDR_ANGLE_RE)) addEntry(m[2], m[1] || '');
  for (const m of String(decoded || '').replace(ADDR_ANGLE_RE, ' ').matchAll(ADDR_BARE_RE)) addEntry(m[1], '');
  return Array.from(found.values());
}

/** Supprime les citations imbriquées afin de ne conserver que le message propre et sa signature. */
export function stripQuotedReplies(text = '') {
  const kept = [];
  for (const line of String(text || '').replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('>')) continue;
    if (kept.length > 0 && QUOTE_CUT_RES.some((re) => re.test(trimmed))) break;
    kept.push(line);
  }
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
