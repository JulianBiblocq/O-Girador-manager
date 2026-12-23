/**
 * Presets lexicaux multi-univers pour le Studio Social & le Lexique (<= 145 lignes utiles).
 * Préserve à 100 % les presets Maracatu pour `universeId === 'maracatu'` (ex. groupes Maracatu historiques)
 * et fournit des valeurs idiomatiques/neutres pour Batucada, Samba, Samba-Reggae et Capoeira.
 */

const BATUCADA_PRESET = {
  lexique: ['bateria', 'surdos', 'caixas', 'repique', 'mestre'],
  mentions: ['@ogirador', '@batucada'],
  mentionsObjects: [
    { id: 'men-1', labelKey: 'studio.communication.oGirador', label: 'O Girador', handle: '@ogirador' },
    { id: 'men-2', label: 'Batucada', handle: '@batucada' }
  ],
  hashtags: ['#OGirador', '#Batucada', '#Percussao', '#CulturaPopular'],
  equivalences: [
    {
      id: 'eq-bat-1',
      preferred: 'Bateria',
      recommande: 'Bateria',
      avoid: 'Fanfare',
      aEviter: 'Fanfare',
      context: 'Ensemble percussif brésilien dirigé par un Mestre aux appels sifflés et gestuels.',
      contexte: 'Ensemble percussif brésilien dirigé par un Mestre aux appels sifflés et gestuels.',
      activeChip: true
    },
    {
      id: 'eq-bat-2',
      preferred: 'Surdos / Caixas / Repiques',
      recommande: 'Surdos / Caixas / Repiques',
      avoid: 'Tambours génériques',
      aEviter: 'Tambours génériques',
      context: 'Noms traditionnels des pupitres qui structurent la polyrythmie de la bateria.',
      contexte: 'Noms traditionnels des pupitres qui structurent la polyrythmie de la bateria.',
      activeChip: true
    }
  ]
};

const SAMBA_PRESET = {
  lexique: ['bateria', 'samba-enredo', 'surdo', 'tamborim', 'roda de samba'],
  mentions: ['@ogirador', '@samba'],
  mentionsObjects: [
    { id: 'men-1', labelKey: 'studio.communication.oGirador', label: 'O Girador', handle: '@ogirador' },
    { id: 'men-2', label: 'Samba', handle: '@samba' }
  ],
  hashtags: ['#OGirador', '#Samba', '#Bateria', '#RodaDeSamba'],
  equivalences: [
    {
      id: 'eq-sam-1',
      preferred: 'Roda de Samba',
      recommande: 'Roda de Samba',
      avoid: 'Concert assis',
      aEviter: 'Concert assis',
      context: 'Cercle convivial de partage musical autour des percussions, cordes et chants collectifs.',
      contexte: 'Cercle convivial de partage musical autour des percussions, cordes et chants collectifs.',
      activeChip: true
    },
    {
      id: 'eq-sam-2',
      preferred: 'Samba-enredo',
      recommande: 'Samba-enredo',
      avoid: 'Chanson de carnaval',
      aEviter: 'Chanson de carnaval',
      context: 'Chant narratif composé pour le défilé d’une escola de samba autour d’un thème.',
      contexte: 'Chant narratif composé pour le défilé d’une escola de samba autour d’un thème.',
      activeChip: true
    }
  ]
};

const SAMBAREGGAE_PRESET = {
  lexique: ['bloco afro', 'surdo', 'repique', 'dobra', 'timbal'],
  mentions: ['@ogirador', '@sambareggae'],
  mentionsObjects: [
    { id: 'men-1', labelKey: 'studio.communication.oGirador', label: 'O Girador', handle: '@ogirador' },
    { id: 'men-2', label: 'Samba-Reggae', handle: '@sambareggae' }
  ],
  hashtags: ['#OGirador', '#SambaReggae', '#BlocoAfro', '#Bahia'],
  equivalences: [
    {
      id: 'eq-sr-1',
      preferred: 'Bloco Afro',
      recommande: 'Bloco Afro',
      avoid: 'Groupe de rue',
      aEviter: 'Groupe de rue',
      context: 'Collectif culturel et musical né à Salvador da Bahia autour du Samba-Reggae.',
      contexte: 'Collectif culturel et musical né à Salvador da Bahia autour du Samba-Reggae.',
      activeChip: true
    },
    {
      id: 'eq-sr-2',
      preferred: 'Dobra & Timbal',
      recommande: 'Dobra & Timbal',
      avoid: 'Toms / Djembés',
      aEviter: 'Toms / Djembés',
      context: 'Instruments emblématiques du dialogue rythmique bahianais.',
      contexte: 'Instruments emblématiques du dialogue rythmique bahianais.',
      activeChip: true
    }
  ]
};

const CAPOEIRA_PRESET = {
  lexique: ['roda', 'berimbau', 'atabaque', 'ladainha', 'corrido'],
  mentions: ['@ogirador', '@capoeira'],
  mentionsObjects: [
    { id: 'men-1', labelKey: 'studio.communication.oGirador', label: 'O Girador', handle: '@ogirador' },
    { id: 'men-2', label: 'Capoeira', handle: '@capoeira' }
  ],
  hashtags: ['#OGirador', '#Capoeira', '#RodaDeCapoeira', '#Berimbau'],
  equivalences: [
    {
      id: 'eq-cap-1',
      preferred: 'Roda de Capoeira',
      recommande: 'Roda de Capoeira',
      avoid: 'Combat / Démonstration',
      aEviter: 'Combat / Démonstration',
      context: 'Cercle rituel mêlant jeu corporel, musique de berimbau et chants en chœur.',
      contexte: 'Cercle rituel mêlant jeu corporel, musique de berimbau et chants en chœur.',
      activeChip: true
    },
    {
      id: 'eq-cap-2',
      preferred: 'Ladainha & Corrido',
      recommande: 'Ladainha & Corrido',
      avoid: 'Chansons',
      aEviter: 'Chansons',
      context: 'Chants d’ouverture et réponses rythmées qui guident le jeu dans la roda.',
      contexte: 'Chants d’ouverture et réponses rythmées qui guident le jeu dans la roda.',
      activeChip: true
    }
  ]
};

const NEUTRAL_PRESET = {
  lexique: ['percussions', 'collectif', 'répertoire', 'atelier', 'prestation'],
  mentions: ['@ogirador'],
  mentionsObjects: [
    { id: 'men-1', labelKey: 'studio.communication.oGirador', label: 'O Girador', handle: '@ogirador' }
  ],
  hashtags: ['#OGirador', '#CulturaPopular', '#MusiqueLive'],
  equivalences: []
};

export const STUDIO_UNIVERSE_PRESETS = {
  batucada: BATUCADA_PRESET,
  samba: SAMBA_PRESET,
  sambareggae: SAMBAREGGAE_PRESET,
  capoeira: CAPOEIRA_PRESET,
  neutral: NEUTRAL_PRESET
};
