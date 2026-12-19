/**
 * Lecteur `.mbox` local en streaming par tranches de 2 Mo (`Blob.slice`).
 * Extrait les métadonnées, le texte propre (plafonné à 6 000 caractères) et les noms
 * de pièces jointes sans jamais décoder le corps Base64 des binaires.
 */

import {
  parseHeaders,
  decodeRfc2047,
  decodeRfc2231Param,
  decodeTextPart,
  htmlToPlainText,
  extractEmailAddresses,
  stripQuotedReplies
} from './mboxMimeDecoder.js';

export const MBOX_CHUNK_SIZE = 2 * 1024 * 1024;
export const MAX_MESSAGE_TEXT_CHARS = 6000;
const MAX_MULTIPART_DEPTH = 4;
const MBOX_FROM_LINE_RE = /^From \S+ .*\d{4}/;
const BINARY_TYPE_RE = /^(?:application\/(?:pdf|octet-stream|zip|x-zip|msword|vnd\.|x-rar|x-7z)|image\/|audio\/|video\/)/i;

function extractParam(headerVal = '', paramName = '') {
  const re = new RegExp(`(?:;|^)\\s*${paramName}(\\*)?\\s*=\\s*(?:"([^"]*)"|([^;\\s]+))`, 'i');
  const match = String(headerVal || '').match(re);
  if (!match) return '';
  const raw = match[2] !== undefined ? match[2] : match[3];
  return match[1] ? decodeRfc2231Param(raw) : decodeRfc2047(raw);
}

function splitHeaderAndBody(rawEntity = '') {
  const normalized = String(rawEntity || '').replace(/\r\n/g, '\n');
  const sepIdx = normalized.indexOf('\n\n');
  return sepIdx < 0
    ? { headerText: normalized, bodyText: '' }
    : { headerText: normalized.slice(0, sepIdx), bodyText: normalized.slice(sepIdx + 2) };
}

function isBinaryOrAttachment(mimeType, contentDisp = '', fileName = '') {
  if (BINARY_TYPE_RE.test(mimeType)) return true;
  if (String(contentDisp || '').toLowerCase().startsWith('attachment') && mimeType !== 'text/plain') return true;
  return Boolean(fileName && mimeType !== 'text/plain' && mimeType !== 'text/html');
}

function walkMimePart(rawEntity, acc, depth, rawBytesMode) {
  if (depth > MAX_MULTIPART_DEPTH) return;
  const { headerText, bodyText } = splitHeaderAndBody(rawEntity);
  const headers = parseHeaders(headerText);
  const contentType = headers['content-type'] || 'text/plain; charset=utf-8';
  const mimeType = contentType.split(';')[0].trim().toLowerCase() || 'text/plain';
  const contentDisp = headers['content-disposition'] || '';
  const fileName = (extractParam(contentDisp, 'filename') || extractParam(contentType, 'name')).trim();

  if (mimeType.startsWith('multipart/')) {
    const boundary = extractParam(contentType, 'boundary');
    if (!boundary) return;
    const chunks = bodyText.split(`--${boundary}`);
    for (let i = 1; i < chunks.length && !chunks[i].startsWith('--'); i++) {
      walkMimePart(chunks[i].replace(/^\n/, '').replace(/\n$/, ''), acc, depth + 1, rawBytesMode);
    }
    return;
  }

  if (fileName) acc.attachments.push(fileName);
  // Optimisation mémoire stricte : ne jamais décoder les corps Base64 binaires.
  if (isBinaryOrAttachment(mimeType, contentDisp, fileName)) return;

  const charset = extractParam(contentType, 'charset') || 'utf-8';
  const transferEnc = headers['content-transfer-encoding'] || '';
  if (mimeType === 'text/plain' && acc.plainText.length < MAX_MESSAGE_TEXT_CHARS) {
    const decoded = decodeTextPart(bodyText, transferEnc, charset, { rawBytesMode });
    if (decoded.trim()) acc.plainText += `${acc.plainText ? '\n' : ''}${decoded}`;
  } else if (mimeType === 'text/html' && acc.htmlText.length < MAX_MESSAGE_TEXT_CHARS * 2) {
    const decoded = decodeTextPart(bodyText, transferEnc, charset, { rawBytesMode });
    if (decoded.trim()) acc.htmlText += `${acc.htmlText ? '\n' : ''}${decoded}`;
  }
}

/** Parse un message MBOX brut en objet léger prêt pour le filtrage Diffusion. */
export function parseRawMboxMessage(rawMessage = '', { rawBytesMode = false } = {}) {
  const cleaned = String(rawMessage || '')
    .replace(/\r\n/g, '\n')
    .replace(/^From [^\n]*\n/, '')
    .replace(/^>From /gm, 'From ');
  const headers = parseHeaders(splitHeaderAndBody(cleaned).headerText);
  const acc = { plainText: '', htmlText: '', attachments: [] };
  walkMimePart(cleaned, acc, 0, rawBytesMode);

  const rawText = acc.plainText.trim() ? acc.plainText : htmlToPlainText(acc.htmlText);
  const parsedMs = Date.parse(String(headers.date || '').trim());
  const dateIso = Number.isFinite(parsedMs) ? new Date(parsedMs).toISOString().slice(0, 10) : '';

  return {
    id: (headers['message-id'] || '').replace(/[<>]/g, '').trim(),
    dateIso,
    dateMs: Number.isFinite(parsedMs) ? parsedMs : 0,
    year: dateIso ? dateIso.slice(0, 4) : '',
    subject: decodeRfc2047(headers.subject || '').trim(),
    from: extractEmailAddresses(headers.from || ''),
    to: extractEmailAddresses(headers.to || ''),
    cc: extractEmailAddresses(headers.cc || ''),
    replyTo: extractEmailAddresses(headers['reply-to'] || ''),
    listUnsubscribe: headers['list-unsubscribe'] || '',
    autoSubmitted: headers['auto-submitted'] || '',
    bodyText: stripQuotedReplies(rawText).slice(0, MAX_MESSAGE_TEXT_CHARS),
    attachments: [...new Set(acc.attachments.filter(Boolean))]
  };
}

function createMessageSplitter(emitRaw) {
  let pendingLine = '';
  let current = [];
  const flush = () => {
    if (!current.length) return;
    const raw = current.join('');
    current = [];
    if (raw.trim()) emitRaw(raw);
  };
  return {
    push(text) {
      const lines = (pendingLine + text.replace(/\r\n/g, '\n')).split('\n');
      pendingLine = lines.pop() ?? '';
      for (const line of lines) {
        if (MBOX_FROM_LINE_RE.test(line)) flush();
        current.push(`${line}\n`);
      }
    },
    finish() {
      if (pendingLine) current.push(pendingLine);
      pendingLine = '';
      flush();
    }
  };
}

/** Lit une ou plusieurs sources `.mbox` par tranches de 2 Mo avec progression et annulation. */
export async function readMboxSources(sources, { onMessage, onProgress, signal } = {}) {
  const list = (Array.isArray(sources) ? sources : [sources]).filter(Boolean);
  const decoder = new TextDecoder('iso-8859-1');
  const collected = [];
  const totalBytes = list.reduce((sum, s) => sum + (typeof s === 'string' ? s.length : (s.byteLength ?? s.size ?? 0)), 0);
  let bytesRead = 0;
  let messagesScanned = 0;

  for (const src of list) {
    if (signal?.aborted) break;
    const isString = typeof src === 'string';
    const splitter = createMessageSplitter((rawMsg) => {
      if (signal?.aborted) return;
      const parsed = parseRawMboxMessage(rawMsg, { rawBytesMode: !isString });
      messagesScanned += 1;
      if (onMessage) onMessage(parsed);
      else collected.push(parsed);
    });
    if (isString || src instanceof Uint8Array) {
      splitter.push(isString ? src : decoder.decode(src));
      bytesRead += isString ? src.length : src.byteLength;
      if (onProgress) onProgress({ bytesRead, totalBytes, messagesScanned });
    } else if (typeof src.slice === 'function') {
      const fileSize = Number(src.size) || 0;
      for (let offset = 0; offset < fileSize && !signal?.aborted; offset += MBOX_CHUNK_SIZE) {
        const end = Math.min(offset + MBOX_CHUNK_SIZE, fileSize);
        splitter.push(decoder.decode(await src.slice(offset, end).arrayBuffer()));
        bytesRead += end - offset;
        if (onProgress) onProgress({ bytesRead, totalBytes, messagesScanned });
      }
    }
    if (!signal?.aborted) splitter.finish();
  }
  if (onProgress) onProgress({ bytesRead, totalBytes, messagesScanned });
  return { messagesScanned, bytesRead, totalBytes, messages: collected };
}
