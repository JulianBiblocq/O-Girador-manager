/**
 * Utilitaires purs d'initialisation de champs pour `DocumentUploadForm` :
 * normalisation de listes de tags et conversion des paroles structurées en HTML.
 */

import { resolveDefaultVaralCategory } from './documentCategories';

/** Résout la catégorie (corde) initiale d'un document Varal. */
export function resolveInitialDocumentCategory(varalCategories, targetCategory, documentToEdit, initialSharedData) {
  if (targetCategory) {
    const matchById = varalCategories.find((c) => c.id === targetCategory);
    if (matchById) return matchById.id;
    const matchByName = varalCategories.find((c) => c.nom === targetCategory);
    if (matchByName) return matchByName.id;
    return targetCategory;
  }
  if (!documentToEdit) {
    if (initialSharedData?.file) {
      const pdfCat = varalCategories.find((c) => c.id === 'Administratif' || c.id === 'ComptesRendus');
      if (pdfCat) return pdfCat.id;
    }
    if (initialSharedData?.externalUrl) {
      const vidCat = varalCategories.find((c) => c.id === 'TutorielsVideo' || c.id === 'PhotosPrestations');
      if (vidCat) return vidCat.id;
    }
    return resolveDefaultVaralCategory(varalCategories, 'Toadas');
  }
  const match = (documentToEdit.categoryId && varalCategories.find((c) => c.id === documentToEdit.categoryId))
    || (documentToEdit.categorie && varalCategories.find((c) => c.nom === documentToEdit.categorie))
    || (documentToEdit.categorie && varalCategories.find((c) => c.id === documentToEdit.categorie));
  return match ? match.id : (documentToEdit.categoryId || documentToEdit.categorie || resolveDefaultVaralCategory(varalCategories, 'Toadas'));
}

/** Résout le titre initial d'un document Varal (édition ou fichier partagé). */
export function resolveInitialDocumentTitle(documentToEdit, initialSharedData) {
  if (documentToEdit) return documentToEdit.titre || '';
  if (initialSharedData?.title) return initialSharedData.title;
  if (initialSharedData?.file?.name) return initialSharedData.file.name.replace(/\.[^/.]+$/, '');
  return '';
}

/** Extrait le nom d'un fichier sans son extension pour pré-remplir le titre. */
export function extractFileBaseTitle(fileName = '') {
  const idx = fileName.lastIndexOf('.');
  return idx > 0 ? fileName.substring(0, idx) : fileName;
}

/** Normalise une valeur texte ou tableau en liste de tags non vides. */
export function parseDocumentTagsList(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === 'string') {
    return val.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/** Convertit un tableau structuré ou texte brut de paroles en paragraphes HTML. */
export function normalizeDocumentLyricsToHtml(lyrics) {
  if (!lyrics) return '';
  if (typeof lyrics === 'string') return lyrics;
  if (Array.isArray(lyrics)) {
    return lyrics.map((block) => {
      if (typeof block === 'string') return `<p>${block}</p>`;
      if (block?.isMixed && Array.isArray(block.segments)) {
        return `<p>${block.segments.map((seg) => (seg.isBold ? `<strong>${seg.text}</strong>` : seg.text)).join('')}</p>`;
      }
      const parts = [];
      if (block?.puxador) parts.push(`<strong>${block.puxador}</strong>`);
      if (block?.coro) parts.push(`${block.coro}`);
      if (block?.choeur) parts.push(`${block.choeur}`);
      return `<p>${parts.join(' ')}</p>`;
    }).join('');
  }
  return '';
}
