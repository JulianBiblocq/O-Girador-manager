/**
 * Utilitaire pur de normalisation du genre et de résolution du titre d'anniversaire
 * (clin d'œil culturel maintenu en portugais brésilien : rei / rainha / estrela).
 * Normalise les accents (NFD) afin que « féminin » soit reconnu au même titre que « feminin ».
 */

const MALE_GENDER_TOKENS = new Set(['m', 'homme', 'masculin', 'masculino', 'male', 'homem']);
const FEMALE_GENDER_TOKENS = new Set(['f', 'femme', 'feminin', 'feminino', 'female', 'mulher']);

/** Normalise une chaîne de genre en minuscules sans accents. */
export function normalizeGenderToken(genreStr) {
  return String(genreStr || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Extrait la valeur brute de genre depuis une chaîne ou une fiche membre
 * (`member.genre` avec repli sur `member.sexe` si le premier est vide).
 */
function extractRawGenderValue(memberOrGender) {
  if (memberOrGender && typeof memberOrGender === 'object') {
    const primary = String(memberOrGender.genre ?? '').trim();
    if (primary) return primary;
    return String(memberOrGender.sexe ?? '').trim();
  }
  return String(memberOrGender ?? '').trim();
}

/**
 * Résout le genre normalisé pour le widget Anniversaires (`'male'` | `'female'` | `'neutral'`).
 * Ne replie jamais une valeur vide ou absente sur le féminin.
 *
 * @param {string|Object|null|undefined} memberOrGender Chaîne brute ou objet membre `{ genre, sexe }`
 * @returns {'male'|'female'|'neutral'}
 */
export function resolveBirthdayGender(memberOrGender) {
  const token = normalizeGenderToken(extractRawGenderValue(memberOrGender));
  if (MALE_GENDER_TOKENS.has(token)) return 'male';
  if (FEMALE_GENDER_TOKENS.has(token)) return 'female';
  return 'neutral';
}

/**
 * Normalise le champ `genre` d'une fiche membre vers les valeurs canoniques
 * des formulaires (`'homme'` | `'femme'` | `'autre'`), sans jamais forcer `'femme'` sur vide.
 *
 * @param {string|Object|null|undefined} memberOrGender Chaîne brute ou objet membre `{ genre, sexe }`
 * @returns {'homme'|'femme'|'autre'}
 */
export function normalizeMemberGenderField(memberOrGender) {
  const resolved = resolveBirthdayGender(memberOrGender);
  if (resolved === 'male') return 'homme';
  if (resolved === 'female') return 'femme';
  return 'autre';
}

/**
 * Détermine le titre d'anniversaire genré (`o rei do mês` / `a rainha do mês` / `a estrela do mês`).
 *
 * @param {string|Object|null|undefined} memberOrGender Chaîne brute ou objet membre `{ genre, sexe }`
 * @param {Function} t Fonction de traduction i18n
 * @returns {string}
 */
export function getLocalizedBirthdayRole(memberOrGender, t) {
  const resolved = resolveBirthdayGender(memberOrGender);
  if (resolved === 'male') {
    return `${t('lot9Ui.birthdayArtMasc')}${t('lot9Ui.birthdayKing')}`;
  }
  if (resolved === 'female') {
    return `${t('lot9Ui.birthdayArtFem')}${t('lot9Ui.birthdayQueen')}`;
  }
  return `${t('lot9Ui.birthdayArtStar')}${t('lot9Ui.birthdayStar')}`;
}
