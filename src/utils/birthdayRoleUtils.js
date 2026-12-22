/**
 * Utilitaire pur de résolution du rôle d'anniversaire genré localisé (FR / PT-BR).
 * Normalise les accents (NFD) afin que « féminin » soit reconnu au même titre que « feminin ».
 */

/** Normalise une chaîne de genre en minuscules sans accents. */
export function normalizeGenderToken(genreStr) {
  return String(genreStr || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Détermine le titre d'anniversaire genré localisé (reine / roi / étoile). */
export function getLocalizedBirthdayRole(genreStr, t) {
  const g = normalizeGenderToken(genreStr);
  if (g === 'femme' || g === 'feminin' || g === 'feminino' || g === 'female' || g === 'f') {
    return `${t('lot9Ui.birthdayArtFem')}${t('lot9Ui.birthdayQueen')}`;
  }
  if (g === 'homme' || g === 'masculin' || g === 'masculino' || g === 'male' || g === 'm') {
    return `${t('lot9Ui.birthdayArtMasc')}${t('lot9Ui.birthdayKing')}`;
  }
  return `${t('lot9Ui.birthdayArtStar')}${t('lot9Ui.birthdayStar')}`;
}
