/**
 * Utilitaires partagés du double référentiel de guides interactifs (`src/data/guide/`).
 * Mode Clair uniquement : chaque média expose exclusivement `urlLight` (aucun `urlDark`).
 */

/** Construit un descripteur média Mode Clair (`/guide/<slug>-light.<webm|webp>`). */
export function buildLightGuideMedia(slug, kind, altFr, altPt) {
  const ext = kind === 'video' ? 'webm' : 'webp';
  return Object.freeze({
    kind,
    urlLight: `/guide/${slug}-light.${ext}`,
    alt: Object.freeze({ fr: altFr, pt: altPt })
  });
}

/** Normalise une locale vers `'pt'` ou `'fr'`. */
export function toGuideLocale(locale = 'fr') {
  return String(locale || 'fr').toLowerCase().startsWith('pt') ? 'pt' : 'fr';
}

/** Normalise une chaîne pour la recherche instantanée sans accents. */
export function normalizeGuideSearchToken(text = '') {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Filtre une liste de fiches bilingues selon une requête texte FR ou PT-BR. */
export function searchGuideCards(cards = [], query = '') {
  const token = normalizeGuideSearchToken(query);
  if (!token) return [];
  return cards.filter((card) => {
    const haystack = [
      card.id,
      card.code,
      card.bridgeId || '',
      card.bridgeAlias || '',
      card.title?.fr || '',
      card.title?.pt || '',
      card.goal?.fr || '',
      card.goal?.pt || '',
      card.context?.fr || '',
      card.context?.pt || '',
      card.tip?.fr || '',
      card.tip?.pt || '',
      ...(card.steps?.fr || []),
      ...(card.steps?.pt || [])
    ].join(' ');
    return normalizeGuideSearchToken(haystack).includes(token);
  });
}

/** Associe le pôle/onglet actif d'Organizador au livre et pôle du manuel interactif. */
export function mapOrganizadorContextToGuide(currentPole = '', currentTab = '') {
  const pole = String(currentPole || '').toLowerCase();
  const tab = String(currentTab || '').toLowerCase();

  if (pole === 'vitrine' || tab.startsWith('vitrine')) {
    return { app: 'mostrador', poleId: 'pole-1' };
  }
  if (!pole || pole === 'accueil') {
    return { app: 'organizador', poleId: 'panorama' };
  }
  if (pole === 'mon-espace') {
    if (['repertoire', 'varal', 'pedagogie'].includes(tab)) return { app: 'organizador', poleId: 'pole-2' };
    if (['materiel', 'vestiaire'].includes(tab)) return { app: 'organizador', poleId: 'pole-3' };
    return { app: 'organizador', poleId: 'pole-1' };
  }
  if (['mestre', 'pedagogie', 'varal', 'repertoire'].includes(pole)) {
    return { app: 'organizador', poleId: 'pole-2' };
  }
  if (['lutherie', 'logistique', 'costumerie', 'materiel', 'vestiaire'].includes(pole)) {
    return { app: 'organizador', poleId: 'pole-3' };
  }
  if (['diffusion', 'tresorerie', 'secretariat', 'gouvernance', 'studio', 'config'].includes(pole)) {
    return { app: 'organizador', poleId: 'pole-4' };
  }
  return { app: 'organizador', poleId: 'panorama' };
}
