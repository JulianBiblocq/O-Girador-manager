/**
 * Traductions PT-BR et helpers de localisation FR | PT-BR pour le Studio Social
 * (catégories d'émoticônes et équivalences culturelles Maracatu / multi-univers).
 */

export const STUDIO_EMOJI_CATEGORY_LABELS_PT = {
  nature: 'Elementos & Natureza',
  rythme: 'Ritmo & Dança',
  fete: 'Festa & Cortejo',
  pratique: 'Infos práticas'
};

export const STUDIO_EQUIVALENCE_TRANSLATIONS_PT = {
  'eq-1': {
    preferred: 'Batuque',
    avoid: 'Bateria (escolas de samba)',
    context: 'Designa o conjunto percussivo sagrado do Maracatu de Baque Virado (bateria é termo próprio das escolas de samba).'
  },
  'eq-2': {
    preferred: 'Grupo de Maracatu / Nação',
    avoid: 'Batucada',
    context: 'O Maracatu é uma tradição secular de corte real afro-brasileira originária de Pernambuco.'
  },
  'eq-3': {
    preferred: 'Toada',
    avoid: 'Canção / Música',
    context: 'Canto tradicional responsorial, entoado pelo puxador e respondido pelo coro.'
  },
  'eq-4': {
    preferred: 'Alfaias',
    avoid: 'Tambores genéricos',
    context: 'Nome oficial dos tambores tradicionais de madeira e cordas afinados manualmente.'
  },
  'eq-5': {
    preferred: 'Puxador / Cantador',
    avoid: 'Cantor principal',
    context: 'Termo tradicional para a voz que conduz e transmite as toadas.'
  },
  'eq-6': {
    preferred: 'Cortejo',
    avoid: 'Desfile / Parada',
    context: 'Caminhada cerimonial que representa a corte real, seus personagens e os batuqueiros.'
  },
  'eq-7': {
    preferred: 'Baque Virado',
    avoid: 'Ritmo brasileiro',
    context: 'Assinatura rítmica sincopada e ternária emblemática da tradição do Maracatu.'
  },
  'eq-bat-1': {
    preferred: 'Bateria (batucada)',
    avoid: 'Fanfarra',
    context: 'Conjunto percussivo brasileiro conduzido por um Mestre com sinais de apito e gestos (batucada).'
  },
  'eq-bat-2': {
    preferred: 'Surdos / Caixas / Repiques',
    avoid: 'Tambores genéricos',
    context: 'Nomes tradicionais dos naipes que estruturam a polirritmia.'
  },
  'eq-sam-1': {
    preferred: 'Roda de Samba',
    avoid: 'Show sentado',
    context: 'Círculo acolhedor de partilha musical com percussões, cordas e cantos coletivos.'
  },
  'eq-sam-2': {
    preferred: 'Samba-enredo',
    avoid: 'Música de carnaval',
    context: 'Canto narrativo composto para o desfile de uma escola de samba.'
  },
  'eq-sr-1': {
    preferred: 'Bloco Afro',
    avoid: 'Grupo de rua',
    context: 'Coletivo cultural e musical nascido em Salvador da Bahia em torno do Samba-Reggae.'
  },
  'eq-sr-2': {
    preferred: 'Dobra & Timbal',
    avoid: 'Tons / Djembês',
    context: 'Instrumentos emblemáticos do diálogo rítmico baiano.'
  },
  'eq-cap-1': {
    preferred: 'Roda de Capoeira',
    avoid: 'Luta / Demonstração',
    context: 'Círculo ritual que une jogo corporal, berimbau e cantos em coro.'
  },
  'eq-cap-2': {
    preferred: 'Ladainha & Corrido',
    avoid: 'Canções',
    context: 'Cantos de abertura e respostas rítmicas que conduzem o jogo na roda.'
  }
};

/** Retourne vrai si la locale active correspond au portugais brésilien. */
export function isPortugueseLocale(locale) {
  return String(locale || 'fr').toLowerCase().startsWith('pt');
}

/** Retourne le libellé localisé d'une catégorie d'émoticônes du Studio Social. */
export function resolveLocalizedEmojiCategoryLabel(category, locale = 'fr') {
  if (!category) return '';
  if (isPortugueseLocale(locale) && STUDIO_EMOJI_CATEGORY_LABELS_PT[category.id]) {
    return STUDIO_EMOJI_CATEGORY_LABELS_PT[category.id];
  }
  return category.label || '';
}

/** Retourne une équivalence culturelle traduite selon la locale active (`fr` | `pt`). */
export function resolveLocalizedStudioEquivalence(item, locale = 'fr') {
  if (!item) return { preferred: '', avoid: '', context: '' };
  const ptOverride = isPortugueseLocale(locale) ? STUDIO_EQUIVALENCE_TRANSLATIONS_PT[item.id] : null;
  if (ptOverride) return ptOverride;
  return {
    preferred: item.preferred || item.recommande || '',
    avoid: item.avoid || item.aEviter || '',
    context: item.context || item.contexte || ''
  };
}
