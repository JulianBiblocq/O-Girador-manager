/**
 * Décodeur MIME pur (navigateur & Node) pour l'analyse locale d'archives `.mbox` :
 * dépliage RFC 5322, décodage RFC 2047 / RFC 2231, quoted-printable, base64,
 * et ré-export des utilitaires textuels depuis `mboxTextUtils.js`.
 */

import {
  htmlToPlainText,
  extractEmailAddressesFromDecoded,
  stripQuotedReplies
} from './mboxTextUtils.js';

export { htmlToPlainText, stripQuotedReplies };

const CHARSET_MAP = {
  utf8: 'utf-8',
  latin1: 'iso-8859-1',
  iso_8859_1: 'iso-8859-1',
  iso88591: 'iso-8859-1',
  cp1252: 'windows-1252',
  ascii: 'utf-8',
  us_ascii: 'utf-8'
};

/** Déplie les en-têtes RFC 5322 multilignes en lignes uniques. */
export function unfoldHeaders(rawHeaderBlock = '') {
  return String(rawHeaderBlock || '').replace(/\r\n/g, '\n').replace(/\n[ \t]+/g, ' ');
}

/** Parse un bloc d'en-têtes en objet à clés minuscules (concatène `to`/`cc` répétés). */
export function parseHeaders(rawHeaderBlock = '') {
  const headers = {};
  for (const line of unfoldHeaders(rawHeaderBlock).split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();
    if (!headers[key]) headers[key] = val;
    else if (key === 'to' || key === 'cc') headers[key] = `${headers[key]}, ${val}`;
  }
  return headers;
}

/** Décode un tableau d'octets selon le charset déclaré avec repli sûr vers UTF-8. */
export function decodeBytesWithCharset(bytes, charset = 'utf-8') {
  const raw = String(charset || 'utf-8').trim().toLowerCase().replace(/^["']|["']$/g, '');
  const normalized = CHARSET_MAP[raw.replace(/-/g, '_')] || raw || 'utf-8';
  try {
    return new TextDecoder(normalized, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

/** Décode une chaîne `quoted-printable` en octets bruts (`Uint8Array`). */
export function decodeQuotedPrintableBytes(input = '', isHeaderQ = false) {
  const prepared = isHeaderQ
    ? String(input || '').replace(/_/g, ' ')
    : String(input || '').replace(/=\r?\n/g, '');
  const out = [];
  for (let i = 0; i < prepared.length; i++) {
    const ch = prepared[i];
    if (ch === '=' && /^[0-9a-fA-F]{2}$/.test(prepared.slice(i + 1, i + 3))) {
      out.push(parseInt(prepared.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      out.push(ch.charCodeAt(0) & 0xff);
    }
  }
  return new Uint8Array(out);
}

/** Décode une chaîne Base64 en octets bruts (`Uint8Array`). */
export function decodeBase64Bytes(input = '') {
  const clean = String(input || '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (!clean) return new Uint8Array(0);
  const padded = clean.length % 4 === 0 ? clean : clean + '='.repeat(4 - (clean.length % 4));
  try {
    return Uint8Array.from(globalThis.atob(padded), (c) => c.charCodeAt(0));
  } catch {
    return new Uint8Array(0);
  }
}

/** Décode les mots encodés RFC 2047 (`=?UTF-8?Q?...?=`, `=?ISO-8859-1?B?...?=`). */
export function decodeRfc2047(raw = '') {
  const joined = String(raw || '').replace(/(\?=)\s+(=\?)/g, '$1$2');
  return joined.replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (_, charset, enc, data) => (
    decodeBytesWithCharset(
      enc.toLowerCase() === 'b' ? decodeBase64Bytes(data) : decodeQuotedPrintableBytes(data, true),
      charset
    )
  ));
}

/** Décode un paramètre MIME RFC 2231 (`UTF-8''Contrat%202024.pdf`) ou RFC 2047. */
export function decodeRfc2231Param(raw = '') {
  const cleaned = String(raw || '').trim().replace(/^["']|["']$/g, '');
  const extMatch = cleaned.match(/^([^']*)'[^']*'(.*)$/);
  if (!extMatch) return decodeRfc2047(cleaned);
  const pct = extMatch[2];
  const bytes = [];
  for (let i = 0; i < pct.length; i++) {
    if (pct[i] === '%' && /^[0-9a-fA-F]{2}$/.test(pct.slice(i + 1, i + 3))) {
      bytes.push(parseInt(pct.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(pct.charCodeAt(i) & 0xff);
    }
  }
  return decodeBytesWithCharset(new Uint8Array(bytes), extMatch[1] || 'utf-8');
}

/** Décode le corps textuel d'une partie MIME selon `Content-Transfer-Encoding` et `charset`. */
export function decodeTextPart(rawBody = '', transferEncoding = '', charset = 'utf-8', { rawBytesMode = false } = {}) {
  const enc = String(transferEncoding || '').trim().toLowerCase();
  if (enc === 'quoted-printable') return decodeBytesWithCharset(decodeQuotedPrintableBytes(rawBody, false), charset);
  if (enc === 'base64') return decodeBytesWithCharset(decodeBase64Bytes(rawBody), charset);
  if (rawBytesMode && typeof rawBody === 'string' && /[\x80-\xff]/.test(rawBody) && !/[^\x00-\xff]/.test(rawBody)) {
    return decodeBytesWithCharset(Uint8Array.from(rawBody, (c) => c.charCodeAt(0)), charset);
  }
  return String(rawBody || '');
}

/** Extrait et dédoublonne les adresses e-mail `{ name, email, domain }` d'un en-tête. */
export function extractEmailAddresses(headerValue = '') {
  return extractEmailAddressesFromDecoded(decodeRfc2047(headerValue));
}
