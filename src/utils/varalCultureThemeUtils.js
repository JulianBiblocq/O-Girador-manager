/**
 * Utilitaires purs (zéro JSX) de résolution et filtrage thématique du Varal Culture (<= 145 lignes utiles).
 * Partagé entre les composants React, les services Firestore et les tests unitaires Node.
 */

/**
 * Normalise une chaîne thématique en retirant les diacritiques et en remplaçant
 * toute séquence non-alphanumérique (`&`, `_`, `-`, ponctuation) par un espace simple.
 */
export function normalizeCultureToken(str = '') {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Vérifie si une catégorie ou un thème correspond à « Nations et Mestres ».
 */
export function isNationsMestresCategory(rawCat = '', rawTheme = '') {
  const combined = `${normalizeCultureToken(rawCat)} ${normalizeCultureToken(rawTheme)}`.trim();
  if (!combined) return false;
  return (
    combined.includes('nations mestres') ||
    combined.includes('nations') ||
    combined.includes('nation') ||
    combined.includes('nacoes') ||
    combined.includes('nacao') ||
    combined.includes('mestres') ||
    combined.includes('mestre')
  );
}

/**
 * Associe un texte libre normalisé à une clé thématique canonique, ou retourne `null` si indéterminé.
 */
function matchCultureTokenToKey(rawValue = '') {
  const norm = normalizeCultureToken(rawValue);
  if (!norm) return null;
  if (isNationsMestresCategory(norm, '')) return 'nations_mestres';
  if (norm.includes('orix') || norm.includes('spirit') || norm.includes('espiritual')) return 'orixas';
  if (
    norm.includes('cuisine') ||
    norm.includes('cozinh') ||
    norm.includes('recette') ||
    norm.includes('receit') ||
    norm.includes('gastronomi')
  ) {
    return 'cuisine';
  }
  if (norm.includes('musique') || norm.includes('musica') || norm.includes('danse') || norm.includes('danca')) {
    return 'musique';
  }
  if (
    norm.includes('cour') ||
    norm.includes('corte real') ||
    norm.includes('personnage') ||
    norm.includes('cortege') ||
    norm.includes('cortejo') ||
    norm.includes('tradition')
  ) {
    return 'cortejo';
  }
  if (
    norm.includes('territoire') ||
    norm.includes('territor') ||
    norm.includes('geograph') ||
    norm.includes('geograf') ||
    norm.includes('lieu')
  ) {
    return 'territoire';
  }
  if (
    norm.includes('histoire') ||
    norm.includes('historia') ||
    norm.includes('origine') ||
    norm.includes('folklore') ||
    norm.includes('folclore')
  ) {
    return 'histoire';
  }
  return null;
}

/**
 * Résout l'identifiant technique `themeCulture` à partir d'une catégorie de fiche.
 * Les anciennes fiches « Folklore » retombent proprement sur `'histoire'`.
 */
export function resolveCultureThemeKey(rawCat = '') {
  return matchCultureTokenToKey(rawCat) || 'histoire';
}

/**
 * Résout le thème culturel canonique d'un document en donnant la priorité stricte
 * à `categorieFiche`, puis `sousCategorieFiche`, puis `nacao`, et enfin `themeCulture`.
 * Une fiche avec `categorieFiche: "Nations & Mestres"` remonte toujours sous `'nations_mestres'`,
 * même si `themeCulture` porte une ancienne valeur (`'histoire'`, `'cortejo'`, `'musique'`).
 */
export function resolveCultureTheme(doc = {}) {
  if (!doc || typeof doc !== 'object') return 'histoire';
  const prioritizedFields = [
    doc.categorieFiche,
    doc.sousCategorieFiche,
    doc.nacao,
    doc.themeCulture,
    doc.theme
  ];
  for (const field of prioritizedFields) {
    const matched = matchCultureTokenToKey(field);
    if (matched) return matched;
  }
  return 'histoire';
}

/**
 * Filtre les fiches de la corde Culture selon le thème sélectionné.
 * Donne priorité à `categorieFiche` puis teste l'union (`categorieFiche`, `sousCategorieFiche`,
 * `nacao`, `themeCulture`) afin qu'aucune fiche légitime ne soit masquée par un champ hérité.
 */
export function filterCultureDocsByTheme(docList = [], cultureFilter = 'all') {
  if (!cultureFilter || cultureFilter === 'all') return docList;
  const filterNorm = normalizeCultureToken(cultureFilter);
  const canonicalFilter = matchCultureTokenToKey(filterNorm) || filterNorm;

  return docList.filter((d) => {
    if (!d || typeof d !== 'object') return false;
    const hasCultureFields = Boolean(d.categorieFiche || d.sousCategorieFiche || d.nacao || d.themeCulture);
    if (d.type && d.type !== 'culture_fiche' && d.type !== 'culture' && !hasCultureFields) {
      return false;
    }

    const resolvedTheme = resolveCultureTheme(d);
    if (resolvedTheme === canonicalFilter) return true;

    const unionToken = normalizeCultureToken(
      `${d.categorieFiche || ''} ${d.sousCategorieFiche || ''} ${d.nacao || ''} ${d.themeCulture || ''}`
    );
    if (canonicalFilter === 'nations_mestres') {
      return isNationsMestresCategory(unionToken, '');
    }
    return unionToken === filterNorm;
  });
}
