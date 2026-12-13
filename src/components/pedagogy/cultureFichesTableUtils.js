/**
 * Utilitaires purs de filtrage et d'affichage thématique pour `CultureFichesTable.jsx` (<= 145 lignes utiles).
 * Permet de maintenir `CultureFichesTable.jsx` largement sous le plafond standard de 220 lignes utiles.
 */

import { resolveCultureThemeKey } from '../../utils/varalCultureThemeUtils.js';

const DEFAULT_THEME_KEYWORDS = [
  'orix',
  'spirit',
  'espiritual',
  'nations',
  'nações',
  'nacoes',
  'naç',
  'nacao',
  'mestre',
  'musique',
  'música',
  'baque',
  'histoir',
  'história',
  'folklore',
  'cortège',
  'cortejo',
  'cuisin',
  'cozinh',
  'recette',
  'receit',
  'territoire',
  'territór',
  'cour royale',
  'corte real'
];

/**
 * Filtres thématiques fixes du tableau des fiches culturelles (sans « Folklore », avec « Nations et Mestres »).
 */
export const CULTURE_TABLE_THEME_FILTERS = [
  { id: 'orixas', labelKey: 'documents.catOrixasSpiritualite', activeClass: 'bg-[var(--color-cordel-ocre,#c05621)] text-white border-amber-950' },
  { id: 'nations_mestres', labelKey: 'studioVaralUi.cultureThemeNationsMestres', activeClass: 'bg-cordel-wood text-white border-encre-noire' },
  { id: 'musique', labelKey: 'documents.catMusiqueNacoes', activeClass: 'bg-[var(--color-cordel-vert,#2d6a4f)] text-white border-emerald-950' },
  { id: 'histoire', labelKey: 'documents.catHistoireCortege', activeClass: 'bg-amber-400 text-encre-noire border-amber-900' },
  { id: 'cuisine', labelKey: 'documents.catCuisineRecettes', activeClass: 'bg-[var(--color-cordel-rouge,#8b2a1a)] text-white border-encre-noire' },
  { id: 'territoire', labelKey: 'documents.catTerritoire', activeClass: 'bg-stone-700 text-white border-stone-900' },
  { id: 'cour_royale', labelKey: 'documents.catCourRoyale', activeClass: 'bg-amber-800 text-white border-amber-950' }
];

function normalizeText(str = '') {
  return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

/**
 * Prédicat tolérant de détection du thème d'une fiche culturelle.
 * Recherche insensible à la casse et aux accents dans theme, categorieFiche, nacao, selo, titre et description.
 *
 * @param {Object} fiche - Document culturel du Varal
 * @param {string} filterId - Identifiant de thème actif ('all' ou clé de filtre)
 * @returns {boolean} true si la fiche correspond au thème filtré
 */
export function matchesCultureTheme(fiche, filterId) {
  if (!filterId || filterId === 'all') return true;

  const catCorpus = normalizeText(`${fiche.theme || ''} ${fiche.themeCulture || ''} ${fiche.categorieFiche || ''}`);
  const corpus = normalizeText(`${catCorpus} ${fiche.nacao || ''} ${fiche.selo || ''} ${fiche.titre || ''} ${fiche.description || ''}`);

  switch (filterId) {
    case 'nations_mestres':
      return catCorpus.includes('nations_mestres') || catCorpus.includes('nations') || catCorpus.includes('nacoes') || catCorpus.includes('nacao') || catCorpus.includes('mestre');
    case 'orixas':
      return corpus.includes('orix') || corpus.includes('spirit') || corpus.includes('espiritual') || corpus.includes('candombl') || corpus.includes('divin') || corpus.includes('entite') || corpus.includes('entidade');
    case 'musique':
      return corpus.includes('musique') || corpus.includes('musica') || corpus.includes('styles de musique') || corpus.includes('danse') || corpus.includes('danca') || corpus.includes('baque') || corpus.includes('rythme') || corpus.includes('toada');
    case 'histoire':
      return corpus.includes('histoire') || corpus.includes('historia') || corpus.includes('folklore') || corpus.includes('cortege') || corpus.includes('cortejo') || corpus.includes('origine') || corpus.includes('roi') || corpus.includes('reine') || corpus.includes('dame');
    case 'cuisine':
      return corpus.includes('cuisin') || corpus.includes('cozinh') || corpus.includes('recette') || corpus.includes('receit') || corpus.includes('gastronom') || corpus.includes('plat') || corpus.includes('aliment');
    case 'territoire':
      return corpus.includes('territoire') || corpus.includes('territor') || corpus.includes('nordeste') || corpus.includes('recife') || corpus.includes('olinda') || corpus.includes('pernambuco') || corpus.includes('geograph') || corpus.includes('geograf');
    case 'cour_royale':
      return corpus.includes('cour royale') || corpus.includes('corte real') || corpus.includes('roi') || corpus.includes('reine') || corpus.includes('rainha') || corpus.includes('rei') || corpus.includes('dama');
    default:
      return corpus.includes(normalizeText(filterId));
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
  const lower = normalizeText(rawTheme);
  if (lower.includes('nations_mestres') || lower.includes('nations') || lower.includes('nacoes') || lower.includes('mestre')) {
    return t('studioVaralUi.cultureThemeNationsMestres');
  }
  if (lower.includes('orix') || lower.includes('spirit') || lower.includes('espiritual') || lower.includes('candombl')) {
    return t('documents.catOrixasSpiritualite');
  }
  if (lower.includes('musique') || lower.includes('musica') || lower.includes('baque') || lower.includes('toada')) {
    return t('documents.catMusiqueNacoes');
  }
  if (lower.includes('cour royale') || lower.includes('corte real') || lower.includes('roi') || lower.includes('reine') || lower.includes('rainha')) {
    return t('documents.catCourRoyale');
  }
  if (lower.includes('histoire') || lower.includes('historia') || lower.includes('folklore') || lower.includes('cortege') || lower.includes('cortejo')) {
    return t('documents.catHistoireCortege');
  }
  if (lower.includes('cuisin') || lower.includes('cozinh') || lower.includes('recette') || lower.includes('receit') || lower.includes('gastronom')) {
    return t('documents.catCuisineRecettes');
  }
  if (lower.includes('territoire') || lower.includes('territor') || lower.includes('geograph') || lower.includes('geograf')) {
    return t('documents.catTerritoire');
  }
  return rawTheme;
}

/**
 * Normalise une chaîne (minuscules sans accents) pour la recherche culturelle.
 */
export function normalizeCultureSearchText(str = '') {
  return normalizeText(str);
}

/**
 * Construit le document Firestore d'une fiche Culture créée depuis le Répertoire.
 */
export function buildQuickCultureFicheDoc({ groupId, titre, categorieFiche, videoUrl, sousTitre, texte, anecdote, defaultSubtitle }) {
  const safeTitle = titre.trim();
  const safeSub = (sousTitre || defaultSubtitle).trim();
  const safeText = (texte || '').trim();
  const cat = categorieFiche || 'Histoire';
  const nowIso = new Date().toISOString();
  return {
    groupId,
    titre: safeTitle,
    title: safeTitle,
    type: 'culture_fiche',
    categorie: 'Culture',
    categorieFiche: cat,
    themeCulture: resolveCultureThemeKey(cat),
    annee: new Date().getFullYear(),
    videoUrl: (videoUrl || '').trim() || '',
    chapitres: [{ id: `chap_${Date.now()}`, sousTitre: safeSub, titre: safeSub, texte: safeText, contenu: safeText }],
    anecdote: (anecdote || '').trim() || '',
    isArchived: false,
    isHidden: false,
    createdAt: nowIso,
    updatedAt: nowIso
  };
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
