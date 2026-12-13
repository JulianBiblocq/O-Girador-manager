/**
 * Utilitaires et fiches génériques multi-univers partagés entre
 * `AtelierCouture` et `CollectiveWorkshopView`.
 */

/** Convertit une URL YouTube/Vimeo en URL iframe responsive sécurisée. */
export function getEmbedVideoUrl(url) {
  if (!url) return null;
  const str = url.trim();
  const ytMatch = str.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}`;
  }
  const vimeoMatch = str.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/(?:[^/]*)\/videos\/|album\/(?:\d+)\/video\/|video\/|)(\d+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  if (str.startsWith('http://') || str.startsWith('https://')) {
    return str;
  }
  return null;
}

/** Résout une clé de traduction en toute sécurité. */
function tr(t, key) {
  return typeof t === 'function' ? t(key) || '' : '';
}

/**
 * Retourne les fiches tutoriels génériques multi-univers de secours pour `AtelierCouture`
 * lorsqu'aucune fiche Firestore équivalente n'est encore enregistrée.
 *
 * @param {Function} t Fonction de traduction active (`FR | PT-BR`)
 * @returns {Object} Dictionnaire des fiches par clé technique
 */
export function getFallbackCoutureTutorials(t) {
  return {
    bracelets: {
      titre: tr(t, 'wardrobeUi.fallbackBraceletsTitle'),
      description: tr(t, 'wardrobeUi.fallbackBraceletsDesc'),
      cost: 12.5,
      materiel: tr(t, 'wardrobeUi.fallbackBraceletsMaterials'),
      content: tr(t, 'wardrobeUi.fallbackBraceletsSteps')
    },
    chapeau: {
      titre: tr(t, 'wardrobeUi.fallbackHatTitle'),
      description: tr(t, 'wardrobeUi.fallbackHatDesc'),
      cost: 20.0,
      materiel: tr(t, 'wardrobeUi.fallbackHatMaterials'),
      content: tr(t, 'wardrobeUi.fallbackHatSteps')
    }
  };
}

/**
 * Retourne la liste par défaut des fiches multi-univers pour `CollectiveWorkshopView`
 * (tenues de scène, accessoires et jupes/tuniques génériques).
 *
 * @param {Function} t Fonction de traduction active (`FR | PT-BR`)
 * @returns {Array<Object>} Liste de fiches tutoriels bilingues
 */
export function getDefaultCoutureTutos(t) {
  return [
    {
      id: 'tuto_bracelets',
      titre: tr(t, 'wardrobeUi.defaultTutoBraceletsTitle'),
      description: tr(t, 'wardrobeUi.defaultTutoBraceletsDesc'),
      cost: 10,
      materiel: tr(t, 'wardrobeUi.defaultTutoBraceletsMaterials'),
      content: tr(t, 'wardrobeUi.defaultTutoBraceletsSteps')
    },
    {
      id: 'tuto_chapeau',
      titre: tr(t, 'wardrobeUi.defaultTutoHatTitle'),
      description: tr(t, 'wardrobeUi.defaultTutoHatDesc'),
      cost: 15,
      materiel: tr(t, 'wardrobeUi.defaultTutoHatMaterials'),
      content: tr(t, 'wardrobeUi.defaultTutoHatSteps')
    },
    {
      id: 'tuto_jupes',
      titre: tr(t, 'wardrobeUi.defaultTutoStageOutfitTitle'),
      description: tr(t, 'wardrobeUi.defaultTutoStageOutfitDesc'),
      cost: 25,
      materiel: tr(t, 'wardrobeUi.defaultTutoStageOutfitMaterials'),
      content: tr(t, 'wardrobeUi.defaultTutoStageOutfitSteps')
    }
  ];
}
