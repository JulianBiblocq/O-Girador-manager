/**
 * Service client pour le partage communautaire des fiches Lutherie `/documents`
 * (`TutosFabrication`, `type === 'fabrication'`) vers la bibliothèque O Girador.
 */

import { callManageLogisticsLutherie } from './logisticsLutherieService.js';

export const PRIVATE_STOCK_FORBIDDEN_KEYS = Object.freeze([
  'quantiteStock',
  'seuilCritique',
  'fournisseur',
  'prixAchat',
  'coutInterne',
  'budgetInterne',
  'localStockage',
  'numeroSerie',
  'assignedTo',
  'pendingMovement',
  'mouvements',
  'caution',
  'coutAchatUnitaire',
  'stockInterne',
]);

const ALLOWED_PUBLIC_KEYS = Object.freeze([
  'titre',
  'instrumentConcerne',
  'thematiqueFabrication',
  'domaine',
  'materielRequis',
  'outilsNecessaires',
  'contenuFabrication',
  'etapesFabrication',
  'notesLexique',
  'visuelAnimeUrl',
  'patronUrl',
  'difficulte',
  'temps',
  'anecdote',
  'universeId',
  'categoryId',
  'type',
]);

/** Vérifie qu'une fiche est éligible à la bibliothèque communautaire Lutherie. */
export function isPublishableLutherieDoc(docData) {
  if (!docData || typeof docData !== 'object') return false;
  if (docData.isVirtualWorkshopDoc === true || docData.isVirtualAtelier === true) return false;
  const typeVal = String(docData.type || docData.typeDoc || '').toLowerCase();
  const catVal = String(docData.categorie || '').toLowerCase();
  const domVal = String(docData.domaine || docData.domain || '').toLowerCase();
  const themeVal = String(docData.theme || docData.themeCulture || '').toLowerCase();
  if (typeVal === 'report' || catVal === 'comptesrendus') return false;
  if (domVal === 'costumerie' || themeVal === 'couture' || typeVal === 'patron_costume') return false;
  return (
    docData.categoryId === 'TutosFabrication' ||
    docData.categorie === 'TutosFabrication' ||
    docData.categorie === 'Tutos Fabrication' ||
    typeVal === 'fabrication'
  );
}

/** Extrait exclusivement les champs pédagogiques destinés à la lecture publique. */
export function sanitizeLutheriePublicPayload(docData) {
  const safe = {};
  if (!docData || typeof docData !== 'object') return safe;
  for (const key of ALLOWED_PUBLIC_KEYS) {
    if (docData[key] !== undefined) safe[key] = docData[key];
  }
  return safe;
}

/** Bascule une fiche `/documents` (`TutosFabrication`) dans la bibliothèque publique O Girador. */
export function toggleLutherieDocumentPublic({ groupId, docId }, invoker) {
  return callManageLogisticsLutherie(
    { action: 'toggle_lutherie_doc_public', groupId, docId },
    invoker
  );
}
