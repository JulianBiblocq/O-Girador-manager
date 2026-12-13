/**
 * Utilitaires purs de filtrage et d'affichage thématique pour `CultureFichesTable.jsx` (<= 145 lignes utiles).
 * Permet de maintenir `CultureFichesTable.jsx` largement sous le plafond standard de 220 lignes utiles.
 */

const DEFAULT_THEME_KEYWORDS = [
  'orix',
  'spirit',
  'musique',
  'naç',
  'nacao',
  'baque',
  'histoir',
  'cortège',
  'cortejo',
  'cuisin',
  'recette',
  'territoire',
  'territór',
  'cour royale',
  'corte real'
];

/**
 * Prédicat tolérant de détection du thème d'une fiche culturelle.
 * Recherche insensible à la casse dans theme, categorieFiche, nacao, selo, titre et description.
 *
 * @param {Object} fiche - Document culturel du Varal
 * @param {string} filterId - Identifiant de thème actif ('all' ou clé de filtre)
 * @returns {boolean} true si la fiche correspond au thème filtré
 */
export function matchesCultureTheme(fiche, filterId) {
  if (!filterId || filterId === 'all') return true;

  const corpus = `${fiche.theme || ''} ${fiche.themeCulture || ''} ${fiche.categorieFiche || ''} ${fiche.nacao || ''} ${fiche.selo || ''} ${fiche.titre || ''} ${fiche.description || ''}`.toLowerCase();

  switch (filterId) {
    case 'orixas':
      return corpus.includes('orix') || corpus.includes('spirit') || corpus.includes('candombl') || corpus.includes('divin') || corpus.includes('entité') || corpus.includes('entidade');
    case 'musique':
      return corpus.includes('musique') || corpus.includes('música') || corpus.includes('naç') || corpus.includes('nacao') || corpus.includes('baque') || corpus.includes('rythme') || corpus.includes('toada');
    case 'histoire':
      return corpus.includes('histoire') || corpus.includes('história') || corpus.includes('cortège') || corpus.includes('cortejo') || corpus.includes('origine') || corpus.includes('roi') || corpus.includes('reine') || corpus.includes('dame');
    case 'cuisine':
      return corpus.includes('cuisin') || corpus.includes('cozinh') || corpus.includes('recette') || corpus.includes('receit') || corpus.includes('gastronom') || corpus.includes('plat') || corpus.includes('aliment');
    case 'territoire':
      return corpus.includes('territoire') || corpus.includes('territór') || corpus.includes('nordeste') || corpus.includes('recife') || corpus.includes('olinda') || corpus.includes('pernambuco') || corpus.includes('géograph') || corpus.includes('geograf');
    case 'cour_royale':
      return corpus.includes('cour royale') || corpus.includes('corte real') || corpus.includes('roi') || corpus.includes('reine') || corpus.includes('rainha') || corpus.includes('rei') || corpus.includes('dama');
    default:
      return corpus.includes(filterId.toLowerCase());
  }
}

/**
 * Traduit ou normalise le libellé d'un thème culturel affiché dans le badge tampon.
 *
 * @param {string} rawTheme - Thème brut issu de Firestore
 * @param {Function} t - Fonction de traduction FR | PT-BR
 * @returns {string} Libellé traduit prêt à l'affichage
 */
export function getThemeBadgeLabel(rawTheme, t) {
  if (!rawTheme) return t('documents.catHistoireCortege');
  const lower = rawTheme.toLowerCase();
  if (lower.includes('orix') || lower.includes('spirit') || lower.includes('candombl')) {
    return t('documents.catOrixasSpiritualite');
  }
  if (lower.includes('musique') || lower.includes('música') || lower.includes('naç') || lower.includes('nacao') || lower.includes('baque') || lower.includes('toada')) {
    return t('documents.catMusiqueNacoes');
  }
  if (lower.includes('cour royale') || lower.includes('corte real') || lower.includes('roi') || lower.includes('reine') || lower.includes('rainha')) {
    return t('documents.catCourRoyale');
  }
  if (lower.includes('histoire') || lower.includes('história') || lower.includes('cortège') || lower.includes('cortejo')) {
    return t('documents.catHistoireCortege');
  }
  if (lower.includes('cuisin') || lower.includes('cozinh') || lower.includes('recette') || lower.includes('receit') || lower.includes('gastronom')) {
    return t('documents.catCuisineRecettes');
  }
  if (lower.includes('territoire') || lower.includes('territór') || lower.includes('geograph') || lower.includes('geograf')) {
    return t('documents.catTerritoire');
  }
  return rawTheme;
}

/**
 * Extrait dynamiquement les thèmes personnalisés présents dans les fiches culturelles
 * qui ne sont pas déjà couverts par les filtres standards.
 *
 * @param {Array<Object>} fiches - Liste des fiches culturelles
 * @returns {Array<string>} Liste dédoublonnée des thèmes personnalisés
 */
export function extractCustomCultureThemes(fiches = []) {
  const customSet = new Set();

  (fiches || []).forEach((fiche) => {
    const candidates = [fiche.theme, fiche.themeCulture, fiche.categorieFiche, fiche.selo];
    candidates.forEach((val) => {
      if (typeof val === 'string' && val.trim().length > 2) {
        const clean = val.trim();
        const lower = clean.toLowerCase();
        const isCovered = DEFAULT_THEME_KEYWORDS.some((kw) => lower.includes(kw));
        if (!isCovered) {
          customSet.add(clean);
        }
      }
    });
  });

  return Array.from(customSet);
}
