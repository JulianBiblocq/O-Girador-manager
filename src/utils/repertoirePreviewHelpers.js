// Fonctions pures d'extraction de micro-aperçus en mémoire vive pour les cartes du pupitre Répertoire.
import { normalizeToLineArray, parseLineSegments } from './songCardLyricsUtils.js';
export { extractTablaturePreview, extractBaquePreview } from './repertoirePercussionPreviewHelpers.js';

const RAW_SIGNAL_ID_RE = /^[a-zA-Z0-9_-]{16,}$/;

/**
 * Extrait un texte brut propre depuis une chaîne HTML ou un objet bilingue { fr, pt }.
 */
function toPlainText(value) {
  if (!value) return '';
  if (typeof value === 'object') {
    return toPlainText(value.fr || value.pt || value.text || value.texte || value.description || '');
  }
  return String(value)
    .replace(/<\/?(?:p|div|br|li|h[1-6])\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Retourne le titre d'affichage résolu d'un morceau (évite les lignes vides si titre absent en base).
 */
export function extractPieceDisplayTitle(piece, untitledLabel = '') {
  const candidates = [piece?.titre, piece?.preset?.titre, piece?.preset?.name, piece?.activeToada?.titre];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return untitledLabel;
}

/**
 * Extrait les 2 à 3 premiers vers propres d'une Toada ainsi que son contexte rythme / nação.
 */
export function extractLyricsPreview(piece) {
  const toada = piece?.activeToada || null;
  const raw = toada?.parolesOriginales || toada?.paroles || toada?.texte || '';
  const lines = [];

  for (const rawLine of normalizeToLineArray(raw)) {
    if (lines.length >= 3) break;
    const clean = parseLineSegments(rawLine)
      .map((seg) => seg.text)
      .join('')
      .replace(/\*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean) lines.push(clean);
  }

  return {
    lines,
    hasAudio: Boolean(piece?.activeAudioUrl),
    rythme: String(toada?.rythme || '').trim(),
    nacao: String(toada?.nacao || '').trim()
  };
}

/**
 * Résout jusqu'à 3 signaux du Mestre (vignette + nom court) et le compteur restant +N.
 */
export function extractSignalsPreview(piece, signalsCatalog = []) {
  const catalog = Array.isArray(signalsCatalog) ? signalsCatalog : [];
  const hasManual = Array.isArray(piece?.sinaisDoMestre) && piece.sinaisDoMestre.length > 0;
  const rawSinais = hasManual
    ? piece.sinaisDoMestre
    : (Array.isArray(piece?.activeSinaisDoMestre) ? piece.activeSinaisDoMestre : []);
  const entries = rawSinais.length > 0 ? rawSinais : (Array.isArray(piece?.signalIds) ? piece.signalIds : []);
  const seen = new Set();
  const resolved = [];

  for (let idx = 0; idx < entries.length; idx++) {
    const item = entries[idx];
    const isObj = typeof item === 'object' && item !== null;
    const sid = isObj ? (item.signalId || item.id) : String(item);
    const match = catalog.find((sig) =>
      (sid && sig.id === sid) ||
      (isObj && item.name && sig.name?.toLowerCase() === item.name.toLowerCase()) ||
      (isObj && item.nom && sig.nom?.toLowerCase() === item.nom.toLowerCase())
    );
    const name = String(match?.name || match?.nom || (isObj ? (item.name || item.nom) : '') || '').trim();
    if (!name || RAW_SIGNAL_ID_RE.test(name) || name.toLowerCase().startsWith('signe ')) continue;
    const normKey = name.toLowerCase();
    if (seen.has(normKey)) continue;
    seen.add(normKey);
    resolved.push({
      id: match?.id || sid || `sig_${idx}`,
      name,
      imageUrl: match?.imageUrl || (isObj ? item.imageUrl : null) || null
    });
  }

  return {
    items: resolved.slice(0, 3),
    remainingCount: Math.max(0, resolved.length - 3),
    totalCount: resolved.length,
    rawCount: entries.length
  };
}

/**
 * Extrait le titre, un court extrait (ou la catégorie) et le nombre total de fiches culturelles liées.
 */
export function extractCulturePreview(piece) {
  const docs = Array.isArray(piece?.activeCultureDocs) && piece.activeCultureDocs.length > 0
    ? piece.activeCultureDocs
    : (piece?.activeCultureDoc ? [piece.activeCultureDoc] : []);
  const first = docs[0] || null;
  const chapter = Array.isArray(first?.chapitres) ? first.chapitres[0] : null;
  const chapterText = chapter ? (chapter.texte || chapter.contenu || chapter.sousTitre) : '';
  const rawBody =
    first?.resume || first?.texte || first?.contenuTexte || first?.contenu ||
    first?.description || first?.histoire || chapterText || piece?.activeHistoire;
  const category = String(first?.categorieFiche || first?.themeCulture || first?.categorie || first?.epoque || '').trim();
  const fallbackIds = Array.isArray(piece?.cultureDocIds) ? piece.cultureDocIds.length : (piece?.cultureDocId ? 1 : 0);

  return {
    title: String(first?.titre || first?.name || '').trim(),
    excerpt: toPlainText(rawBody),
    category,
    totalCount: docs.length || fallbackIds
  };
}
