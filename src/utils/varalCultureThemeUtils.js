/**
 * Utilitaires purs (zéro JSX) de résolution et filtrage thématique du Varal Culture (<= 145 lignes utiles).
 * Partagé entre les composants React, les services Firestore et les tests unitaires Node.
 */

/**
 * Normalise une chaîne thématique pour les comparaisons tolérantes aux accents.
 */
export function normalizeCultureToken(str = '') {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Vérifie si une catégorie ou un thème correspond à « Nations et Mestres ».
 */
export function isNationsMestresCategory(rawCat = '', rawTheme = '') {
  const combined = `${normalizeCultureToken(rawCat)} ${normalizeCultureToken(rawTheme)}`;
  return (
    combined.includes('nations_mestres') ||
    combined.includes('nations') ||
    combined.includes('nacoes') ||
    combined.includes('nacao') ||
    combined.includes('mestres') ||
    combined.includes('mestre')
  );
}

/**
 * Résout l'identifiant technique `themeCulture` à partir d'une catégorie de fiche.
 * Les anciennes fiches « Folklore » retombent proprement sur `'histoire'`.
 */
export function resolveCultureThemeKey(rawCat = '') {
  const norm = normalizeCultureToken(rawCat);
  if (isNationsMestresCategory(norm, '')) return 'nations_mestres';
  if (norm.includes('orix') || norm.includes('spirit') || norm.includes('espiritual')) return 'orixas';
  if (norm.includes('cuisine') || norm.includes('cozinh') || norm.includes('recette') || norm.includes('gastronomi')) return 'cuisine';
  if (norm.includes('musique') || norm.includes('musica') || norm.includes('danse') || norm.includes('danca')) return 'musique';
  if (norm.includes('cour') || norm.includes('corte real') || norm.includes('cortege') || norm.includes('cortejo') || norm.includes('tradition')) return 'cortejo';
  if (norm.includes('territoire') || norm.includes('territor') || norm.includes('geograph')) return 'territoire';
  return 'histoire';
}

/**
 * Filtre les fiches de la corde Culture selon le thème sélectionné.
 * Les fiches legacy « Folklore » retombent automatiquement dans « Histoire ».
 */
export function filterCultureDocsByTheme(docList = [], cultureFilter = 'all') {
  if (!cultureFilter || cultureFilter === 'all') return docList;
  const filterCat = normalizeCultureToken(cultureFilter);
  return docList.filter((d) => {
    if (d.type !== 'culture_fiche') return false;
    const dCat = normalizeCultureToken(d.categorieFiche || '');
    const dTheme = normalizeCultureToken(d.themeCulture || '');
    if (filterCat === 'nations_mestres') return isNationsMestresCategory(dCat, dTheme);
    if (filterCat === 'cuisine') {
      return dCat.includes('cuisine') || dTheme.includes('cuisine') || dCat.includes('cozinh') || dCat.includes('recette') || dCat.includes('receit') || dTheme.includes('gastronomi');
    }
    if (filterCat === 'cortege' || filterCat === 'cortejo') {
      return dCat.includes('cour') || dCat.includes('corte real') || dCat.includes('personnage') || dCat.includes('cortege') || dTheme.includes('cortejo') || dTheme.includes('cortege');
    }
    if (filterCat === 'orixas') {
      return dCat.includes('orix') || dCat.includes('spirit') || dCat.includes('espiritual') || dTheme.includes('orixa') || dTheme.includes('spirit');
    }
    if (filterCat === 'histoire') {
      return dCat.includes('histoire') || dCat.includes('historia') || dCat.includes('origine') || dTheme.includes('histoire') || dCat.includes('folklore') || dTheme.includes('folklore');
    }
    if (filterCat === 'musique') {
      return dCat.includes('musique') || dCat.includes('musica') || dTheme.includes('musique') || dTheme.includes('musica') || dCat.includes('danse') || dCat.includes('danca');
    }
    if (filterCat === 'territoire') {
      return dCat.includes('territoire') || dCat.includes('territor') || dTheme.includes('territoire') || dCat.includes('geograph') || dCat.includes('geograf') || dCat.includes('lieu');
    }
    return dCat === filterCat || dTheme === filterCat;
  });
}
