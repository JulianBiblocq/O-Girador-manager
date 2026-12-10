/**
 * Dictionnaire Pédagogique Multi-Applications (FR ⇄ PT-BR) (< 115 lignes).
 * Alimente exclusivement « Portugais & Paroles » depuis :
 * 1) le lexique des Toadas du groupe, 2) le lexique des fiches Culture, 3) pedagogicalCoreDictionary.js.
 * Aucune aspiration automatique des textes d'interface fr.js / pt.js par défaut.
 */

import { fr } from '../locales/fr.js';
import { pt } from '../locales/pt.js';
import { CORE_PEDAGOGICAL_ENTRIES } from './pedagogicalCoreDictionary.js';
import { sanitizeQuizText, isValidTranslationPair, normalizeNoAccent } from './quizTextValidator.js';
import { parseLexiqueString } from './quiz/quizSheetGenerator.js';

export const CATEGORY_LABELS = {
  chant: 'Vocabulaire Cantador / Chant',
  rythme: 'Vocabulaire Sequenciador / Rythme',
  danse: 'Vocabulaire Dançador / Danse',
  roda: 'Vocabulaire Vie de Troupe & Roda',
  culture: 'Vocabulaire Culture & Toadas'
};

export const ECOSYSTEM_LEXICON = CORE_PEDAGOGICAL_ENTRIES.map(([frTxt, ptTxt, category, pronunciation], idx) => ({
  key: `eco_${category}_${idx}`,
  fr: sanitizeQuizText(frTxt),
  pt: sanitizeQuizText(ptTxt),
  category,
  namespace: category,
  categoryLabel: CATEGORY_LABELS[category] || CATEGORY_LABELS.culture,
  pronunciation
}));

export const MUSICAL_I18N_NAMESPACES = ['repertoire', 'pedagogy', 'sequencer', 'vocal', 'dance', 'instruments', 'agenda'];

/** Génère le découpage syllabique ou la prononciation phonétique d'une expression portugaise. */
export const formatPortugueseSyllables = (ptText, explicitPronunciation = '') => {
  if (explicitPronunciation) return `[${explicitPronunciation}]`;
  const clean = sanitizeQuizText(ptText).toLowerCase();
  if (!clean) return '';
  return `[${clean.split(/\s+/).map((w) => w.replace(/([aeiouáéíóúâêôãõ]+[^aeiouáéíóúâêôãõ\s]?)(?=[bcdfghjklmnpqrstvwxyzç])/gi, '$1-')).join(' · ')}]`;
};

/** Cherche si un mot portugais apparaît dans une Toada du groupe et retourne son titre et le vers. */
export const findToadaVerseMatch = (termPt, songs = []) => {
  if (!termPt || !Array.isArray(songs) || songs.length === 0) return null;
  const words = normalizeNoAccent(termPt).split(/\s+/).filter((w) => w.length >= 3);
  if (words.length === 0) return null;
  for (const song of songs) {
    const title = sanitizeQuizText(song?.titre || song?.title || '');
    const lines = String(song?.paroles || song?.parolesOriginales || '').replace(/<[^>]+>/g, '\n').split('\n').map((l) => sanitizeQuizText(l)).filter((l) => l.length >= 5);
    for (const line of lines) {
      const normLine = normalizeNoAccent(line);
      if (words.some((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'u').test(normLine))) return { songTitle: title || 'Toada du groupe', verse: line };
    }
  }
  return null;
};

/**
 * Construit le corpus bilingue pédagogique (Toadas du groupe + Fiches Culture + Dictionnaire curé).
 * Les clés UI fr.js / pt.js sont désactivées par défaut (includeUiLocales = false).
 */
export const buildPedagogicalLexiconPool = ({
  songs = [],
  sheets = [],
  includeUiLocales = false,
  includeI18n = false,
  maxWords = 4
} = {}) => {
  const pool = [...ECOSYSTEM_LEXICON];
  const seen = new Set(pool.map((p) => `${normalizeNoAccent(p.fr)}||${normalizeNoAccent(p.pt)}`));

  const pushPair = (frVal, ptVal, category, key, extra = {}) => {
    if (!isValidTranslationPair(frVal, ptVal, maxWords)) return;
    const cleanFr = sanitizeQuizText(frVal);
    const cleanPt = sanitizeQuizText(ptVal);
    if (/[:?!/]/.test(cleanFr) || /[:?!/]/.test(cleanPt)) return;
    const sig = `${normalizeNoAccent(cleanFr)}||${normalizeNoAccent(cleanPt)}`;
    if (seen.has(sig)) return;
    seen.add(sig);
    pool.push({
      key, fr: cleanFr, pt: cleanPt, category, namespace: category,
      categoryLabel: CATEGORY_LABELS[category] || CATEGORY_LABELS.culture,
      pronunciation: extra.pronunciation || '', songTitle: extra.songTitle || null, verse: extra.verse || null
    });
  };

  [...(Array.isArray(songs) ? songs : []), ...(Array.isArray(sheets) ? sheets : [])].forEach((doc, dIdx) => {
    const list = typeof doc?.notesLexique === 'string'
      ? parseLexiqueString(doc.notesLexique)
      : (Array.isArray(doc?.notesLexique) ? doc.notesLexique : (Array.isArray(doc?.lexique) ? doc.lexique : []));
    list.forEach((it, iIdx) => pushPair(it?.explication || it?.fr, it?.mot || it?.pt, doc?.type === 'song' ? 'chant' : 'culture', `doc_${dIdx}_${iIdx}`, {
      songTitle: doc?.type === 'song' ? sanitizeQuizText(doc?.titre || '') : null
    }));
  });

  if (includeUiLocales || includeI18n) {
    const mapNs = { vocal: 'chant', sequencer: 'rythme', instruments: 'rythme', dance: 'danse', repertoire: 'rythme', pedagogy: 'culture', agenda: 'roda' };
    const skipKey = /^(?:btn|tooltip|placeholder|error|confirm|cancel|delete|remove|edit|save|close|back|search|filter|loading|empty|tab(?=[A-Z0-9_]|$)|col(?=[A-Z])|no[A-Z]|is[A-Z]|has[A-Z]|title$|subtitle$|header$|label$|badge$)|(?:Title|Subtitle|Header|Label|Badge|Col)(?:[A-Z0-9_]|$)/;
    const walk = (fObj, pObj, ns, pStr) => {
      if (!fObj || !pObj || typeof fObj !== 'object' || typeof pObj !== 'object') return;
      for (const k of Object.keys(fObj)) {
        if (skipKey.test(k)) continue;
        if (typeof fObj[k] === 'string' && typeof pObj[k] === 'string') pushPair(fObj[k], pObj[k], mapNs[ns] || 'culture', `${ns}.${pStr}${k}`);
        else if (typeof fObj[k] === 'object' && !Array.isArray(fObj[k])) walk(fObj[k], pObj[k], ns, `${pStr}${k}.`);
      }
    };
    MUSICAL_I18N_NAMESPACES.forEach((ns) => walk(fr[ns], pt[ns], ns, ''));
  }

  return pool;
};
