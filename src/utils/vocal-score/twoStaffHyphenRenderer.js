/**
 * twoStaffHyphenRenderer.js
 * Estimation métrique de largeur visuelle des syllabes et gravure SVG des tirets choraux (`-`)
 * sur toute une ligne (intra-mesure, inter-mesure sans mordre la barre centrale, fin de ligne).
 */

export const DEFAULT_LYRIC_FONT_SIZE = 8.6;
export const MIN_HYPHEN_GAP = 12;
export const MIN_WORD_GAP = 10;

const NARROW_CHAR_RE = /[ilIjtfr'.,;:!|]/;
const WIDE_CHAR_RE = /[mwMWGOQCDR]/;

export function estimateLyricTextWidth(text = '', fontSize = DEFAULT_LYRIC_FONT_SIZE) {
  const s = String(text || '');
  if (!s) return 0;
  let units = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === ' ') units += 0.3;
    else if (NARROW_CHAR_RE.test(ch)) units += 0.36;
    else if (WIDE_CHAR_RE.test(ch)) units += 0.8;
    else if (ch >= 'A' && ch <= 'Z') units += 0.68;
    else units += 0.58;
  }
  return Math.max(fontSize * 0.6, units * fontSize * 1.08);
}

/**
 * Dessine les tirets choraux `-` sur toute une ligne (système) pour une portée donnée :
 * centrés entre la fin visuelle de la syllabe `i` et le début visuel de `i+1` (y compris à travers
 * la barre centrale sans mordre dessus), plus tiret de fin de ligne avant saut de système.
 */
export function renderSystemChoralHyphensSvg(placedLyrics = [], lyricY = 0, fontSize = DEFAULT_LYRIC_FONT_SIZE) {
  let out = '';
  for (let i = 0; i < placedLyrics.length; i++) {
    const cur = placedLyrics[i];
    if (cur.syllabic !== 'begin' && cur.syllabic !== 'middle') continue;
    const leftEdge = cur.x + cur.textWidth / 2;
    const next = placedLyrics[i + 1];
    if (next && (next.syllabic === 'middle' || next.syllabic === 'end')) {
      const rightEdge = next.x - next.textWidth / 2;
      let midX = (leftEdge + rightEdge) / 2;
      if (cur.measureIdx !== next.measureIdx) {
        const barX = cur.rightBarX;
        if (Math.abs(midX - barX) < 5.5) {
          const leftRoom = barX - leftEdge;
          const rightRoom = rightEdge - barX;
          midX = leftRoom >= rightRoom
            ? Math.max(leftEdge + 3.5, (leftEdge + barX - 2) / 2)
            : Math.min(rightEdge - 3.5, (barX + 2 + rightEdge) / 2);
        }
      }
      out += `<text x="${midX.toFixed(1)}" y="${lyricY}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fontSize}" font-weight="700" fill="#000" data-choral-hyphen="mid">-</text>`;
    } else {
      const barX = cur.rightBarX;
      const eolX = Math.min(barX - 4.5, Math.max(leftEdge + 5, (leftEdge + barX - 2) / 2));
      out += `<text x="${eolX.toFixed(1)}" y="${lyricY}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fontSize}" font-weight="700" fill="#000" data-choral-hyphen="eol">-</text>`;
    }
  }
  return out;
}
