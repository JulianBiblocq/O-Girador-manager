/**
 * Utilitaires purs de filtrage et de libellés pour `LutherieDocumentsTable.jsx`.
 */

const EXCLUDED_CATS = new Set([
  'Toadas',
  'Culture',
  'Administratif',
  'ComptesRendus',
  'PhotosPrestations',
  'Costumerie',
  'PatronsCostumes',
  'TutosCostumes',
]);

const EXCLUDED_TYPES = new Set([
  'song',
  'culture_fiche',
  'reunion',
  'reunion_pv',
  'patron_costume',
]);

/** Filtre strictement les documents appartenant au pôle Lutherie. */
export function filterLutherieDocuments(documents = []) {
  return documents.filter((d) => {
    if (d.domaine === 'costumerie' || d.domain === 'costumerie' || d.theme === 'couture' || d.themeCulture === 'couture') {
      return false;
    }
    if (EXCLUDED_CATS.has(d.categoryId) || EXCLUDED_TYPES.has(d.type) || EXCLUDED_TYPES.has(d.typeDoc)) {
      return false;
    }
    return (
      d.categoryId === 'TutosFabrication' ||
      d.categorie === 'Tutos Fabrication' ||
      d.categorie === 'TutosFabrication' ||
      ['lutherie', 'artisanat'].includes(d.domaine) ||
      ['lutherie', 'artisanat'].includes(d.domain) ||
      d.thematiqueFabrication === 'artisanat' ||
      d.isVirtualAtelier === true ||
      d.isWorkshopVirtual === true ||
      d.type === 'instrument_model' ||
      d.typeDoc === 'instrument_model' ||
      (typeof d.id === 'string' && d.id.startsWith('model_'))
    );
  });
}

/** Calcule les libellés d'affichage d'une ligne de fiche de lutherie. */
export function resolveLutherieRowMeta(docItem, t) {
  const instrumentName = docItem.instrumentName || docItem.instrumentModel || docItem.modele || docItem.titre || 'Instrument';
  const partsCount = typeof docItem.partsCount === 'number'
    ? docItem.partsCount
    : (Array.isArray(docItem.modelData?.parts) ? docItem.modelData.parts.length : (Array.isArray(docItem.parts) ? docItem.parts.length : null));
  const modelType = docItem.familleInstrument || docItem.modelData?.type || docItem.type || docItem.instrument || '';

  let etape = docItem.etape || docItem.chapitre || docItem.partName || docItem.sousTitre || 'Tutoriel complet';
  if (partsCount !== null) {
    const formatKey = partsCount <= 1 ? 'lutherie.piecesCountFormatSingular' : 'lutherie.piecesCountFormat';
    etape = t(formatKey, { count: partsCount, model: modelType });
  } else if (typeof etape === 'string' && etape.includes('pièce')) {
    const match = etape.match(/^(\d+)\s+pièces?\s*•?\s*(.*)$/i);
    if (match) {
      const c = parseInt(match[1], 10);
      const m = match[2]?.trim() || modelType;
      const formatKey = c <= 1 ? 'lutherie.piecesCountFormatSingular' : 'lutherie.piecesCountFormat';
      etape = t(formatKey, { count: c, model: m });
    }
  }
  const auteur = docItem.auteur || docItem.authorName || docItem.createur || t('lutherie.authorWorkshopDefault');
  return { instrumentName, etape, auteur, isVirtual: docItem.isVirtualWorkshopDoc === true };
}
