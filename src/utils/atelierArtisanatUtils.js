/**
 * Utilitaires purs de tri et de filtrage des fiches d'artisanat du Varal
 * pour le composant `AtelierArtisanat`.
 */

const ARTISANAT_TITLE_PATTERN = /artisanat|reliure|carnet|cuir|pochoir|accessoire|tampon/i;
const ARTISANAT_INSTRUMENT_PATTERN = /artisanat|reliure|carnet|cuir|pochoir|accessoire/i;

/**
 * Trie les documents par date décroissante (les plus récents en premier).
 *
 * @param {Array<Object>} documents Liste brute des documents Firestore
 * @returns {Array<Object>} Copie triée ante-chronologiquement
 */
export function sortArtisanatDocuments(documents = []) {
  return [...(documents || [])].sort((a, b) => {
    const dateA = new Date(b.updatedAt || b.dateAjout || b.createdAt || 0);
    const dateB = new Date(a.updatedAt || a.dateAjout || a.createdAt || 0);
    return dateA - dateB;
  });
}

/**
 * Filtre les tutoriels relevant de la thématique artisanat, reliure ou accessoires
 * tout en excluant les fiches exclusivement rattachées à la costumerie ou à la lutherie.
 *
 * @param {Array<Object>} documents Documents du groupe
 * @returns {Array<Object>} Fiches d'artisanat retenues
 */
export function filterArtisanatDocuments(documents = []) {
  return (documents || []).filter((d) => {
    const isFabCategory =
      d.categoryId === 'TutosFabrication' ||
      d.categorie === 'TutosFabrication' ||
      d.categorie === 'Tutos Fabrication' ||
      d.type === 'fabrication' ||
      d.typeDoc === 'fabrication';

    const isArtisanatTheme =
      d.thematiqueFabrication === 'artisanat' ||
      d.thematiqueConfection === 'artisanat' ||
      d.thematiqueConfection === 'reliure' ||
      d.thematiqueConfection === 'autre' ||
      d.domaine === 'artisanat' ||
      d.domain === 'artisanat' ||
      d.sousCategorie === 'artisanat' ||
      d.sousCategorie === 'reliure' ||
      ARTISANAT_TITLE_PATTERN.test(d.titre || '') ||
      ARTISANAT_INSTRUMENT_PATTERN.test(d.instrumentConcerne || '');

    const isExplicitOther =
      (d.domaine === 'costumerie' ||
        d.thematiqueFabrication === 'costumerie' ||
        d.domaine === 'lutherie' ||
        d.thematiqueFabrication === 'lutherie') &&
      !isArtisanatTheme;

    if (isExplicitOther) return false;
    return isFabCategory && isArtisanatTheme;
  });
}
