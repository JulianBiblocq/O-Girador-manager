/**
 * Presets multi-univers bilingues (`FR` | `PT-BR`) et formatage monétaire anonyme
 * pour la vitrine publique `Mostrador` (`PublicHome`, `PublicSeoHead`, `PublicRecruitmentSection`).
 * Respecte strictement `hasAssociationDanceSection(assocOrTheme)` et la Règle 0.
 */

import { hasAssociationDanceSection } from './associationSectionsHelper.js';
import { normalizeUniverseId } from '../constants/universeDefaults.js';
import { formatCurrencyAmount, resolveCurrencyCode } from './treasuryMathUtils.js';

const PRESETS = {
  maracatu: {
    fr: {
      catchphrase: "Découvrez la puissance du Maracatu, la richesse de nos rythmes traditionnels et la ferveur de nos prestations scéniques.",
      description: "Notre collectif rassemble des passionnés de percussions et de culture brésilienne. À travers les Alfaias, Agbês, Caixas et Gonguês, nous faisons vibrer l'héritage vivant du Maracatu de Baque Virado.",
      vieWithDance: "Notre collectif rassemble des passionnés de percussions, de chant et de danse du Maracatu. Au fil de la semaine, nous organisons des ateliers de Batuque, de chant et d'expression scénique, ainsi que la confection et l'entretien des instruments et costumes.",
      vieNoDance: "Notre collectif rassemble des passionnés de percussions et de chant du Maracatu. Au fil de la semaine, nous organisons des ateliers de Batuque, de chant et de pratique collective, ainsi que l'entretien des instruments.",
      keywords: 'O Girador, site vitrine, percussions brésiliennes, maracatu, batuque, baque virado'
    },
    pt: {
      catchphrase: "Descubra a força do Maracatu, a riqueza dos nossos baques tradicionais e a energia das nossas apresentações.",
      description: "Nosso coletivo reúne apaixonados por percussão e cultura brasileira. Com Alfaias, Agbês, Caixas e Gonguês, fazemos vibrar a herança viva do Maracatu de Baque Virado.",
      vieWithDance: "Nosso coletivo reúne apaixonados por percussão, canto e dança do Maracatu. Ao longo da semana, realizamos oficinas de Batuque, canto e expressão cênica, além da confecção e manutenção de instrumentos e figurinos.",
      vieNoDance: "Nosso coletivo reúne apaixonados por percussão e canto do Maracatu. Ao longo da semana, realizamos oficinas de Batuque, canto e prática coletiva, além da manutenção dos instrumentos.",
      keywords: 'O Girador, vitrine pública, percussão brasileira, maracatu, batuque, baque virado'
    }
  },
  batucada: {
    fr: {
      catchphrase: "Vibrez au rythme de notre batucada, entre énergie collective, percussions brésiliennes et défilés festifs.",
      description: "Notre collectif rassemble des passionnés de percussions brésiliennes et de musique de rue. Au son des Surdos, Repiques, Caixas, Timbas et Chocalhos, nous partageons une énergie festive lors de festivals et carnavals.",
      vieWithDance: "Notre collectif vit au rythme des ateliers hebdomadaires de percussions, de chant et de danse, ainsi que de l'entretien des instruments et des sorties festives tout au long de l'année.",
      vieNoDance: "Notre collectif vit au rythme des ateliers hebdomadaires de percussions brésiliennes, des répétitions collectives et de l'entretien des instruments pour préparer nos défilés et festivals.",
      keywords: 'O Girador, site vitrine, batucada, percussions brésiliennes, musique de rue, défilé'
    },
    pt: {
      catchphrase: "Vibre no ritmo da nossa batucada, unindo energia coletiva, percussão brasileira e cortejos festivos.",
      description: "Nosso coletivo reúne apaixonados por percussão brasileira e música de rua. Ao som de Surdos, Repiques, Caixas, Timbas e Chocalhos, levamos energia festiva a festivais e carnavais.",
      vieWithDance: "Nosso coletivo vive no ritmo das oficinas semanais de percussão, canto e dança, além da manutenção dos instrumentos e das apresentações ao longo do ano.",
      vieNoDance: "Nosso coletivo vive no ritmo das oficinas semanais de percussão brasileira, dos ensaios coletivos e da manutenção dos instrumentos para nossos cortejos e festivais.",
      keywords: 'O Girador, vitrine pública, batucada, percussão brasileira, música de rua, cortejo'
    }
  },
  samba: {
    fr: {
      catchphrase: "Ressentez la chaleur du Samba, le groove de nos percussions et la convivialité de nos prestations.",
      description: "Notre collectif réunit musiciens et passionnés autour du Samba brésilien : Surdos, Caixas, Tamborins, Agogôs et chants fédérateurs pour faire danser tous les publics.",
      vieWithDance: "Chaque semaine, nous partageons des ateliers de percussions, de chant et de danse Samba, ainsi que la préparation de nos sorties et spectacles.",
      vieNoDance: "Chaque semaine, nous partageons des ateliers de percussions et de chant Samba, ainsi que la préparation de nos concerts et défilés.",
      keywords: 'O Girador, site vitrine, samba, percussions brésiliennes, musique brésilienne'
    },
    pt: {
      catchphrase: "Sinta o calor do Samba, o balanço da nossa percussão e a alegria das nossas apresentações.",
      description: "Nosso coletivo reúne músicos e apaixonados pelo Samba: Surdos, Caixas, Tamborins, Agogôs e cantos que celebram a cultura popular brasileira.",
      vieWithDance: "Toda semana, realizamos oficinas de percussão, canto e dança de Samba, além da preparação dos nossos shows e cortejos.",
      vieNoDance: "Toda semana, realizamos oficinas de percussão e canto de Samba, além da preparação dos nossos shows e cortejos.",
      keywords: 'O Girador, vitrine pública, samba, percussão brasileira, música brasileira'
    }
  },
  sambareggae: {
    fr: {
      catchphrase: "Découvrez la puissance du Samba-Reggae, l'héritage de Bahia et la force de nos percussions collectives.",
      description: "Notre collectif fait rayonner le Samba-Reggae afro-brésilien à travers les Surdos, Repiques, Timbais et Caixas, dans un esprit de partage et d'énergie scénique.",
      vieWithDance: "Nos ateliers hebdomadaires mêlent percussions Samba-Reggae, chant et expression corporelle, avec un travail collectif autour des instruments et spectacles.",
      vieNoDance: "Nos ateliers hebdomadaires mêlent percussions Samba-Reggae, chant et répétitions collectives pour préparer nos défilés et concerts.",
      keywords: 'O Girador, site vitrine, samba-reggae, percussions afro-brésiliennes, bahia'
    },
    pt: {
      catchphrase: "Descubra a força do Samba-Reggae, a herança da Bahia e a potência da nossa percussão coletiva.",
      description: "Nosso coletivo celebra o Samba-Reggae afro-brasileiro com Surdos, Repiques, Timbais e Caixas, levando presença cênica e energia para cada apresentação.",
      vieWithDance: "Nossas oficinas semanais unem percussão de Samba-Reggae, canto e expressão corporal, com trabalho coletivo em torno dos instrumentos e espetáculos.",
      vieNoDance: "Nossas oficinas semanais unem percussão de Samba-Reggae, canto e ensaios coletivos para preparar nossos cortejos e shows.",
      keywords: 'O Girador, vitrine pública, samba-reggae, percussão afro-brasileira, bahia'
    }
  },
  capoeira: {
    fr: {
      catchphrase: "Partagez l'énergie de la Capoeira : musique, chant, roda et culture populaire brésilienne.",
      description: "Notre association transmet l'art vivant de la Capoeira autour des Berimbaus, Pandeiros, Atabaques et chants traditionnels, lors de rodas, ateliers et rencontres culturelles.",
      vieWithDance: "Au fil de la semaine, nous animons des entraînements, des rodas, des ateliers de musique et d'expression corporelle ouverts à tous les niveaux.",
      vieNoDance: "Au fil de la semaine, nous animons des entraînements, des rodas et des ateliers de musique et de chant Capoeira ouverts à tous les niveaux.",
      keywords: 'O Girador, site vitrine, capoeira, roda, berimbau, culture brésilienne'
    },
    pt: {
      catchphrase: "Compartilhe a energia da Capoeira: música, canto, roda e cultura popular brasileira.",
      description: "Nossa associação cultiva a arte viva da Capoeira com Berimbaus, Pandeiros, Atabaques e cantigas tradicionais em rodas, oficinas e encontros culturais.",
      vieWithDance: "Ao longo da semana, promovemos treinos, rodas, oficinas de música e expressão corporal abertos a todos os níveis.",
      vieNoDance: "Ao longo da semana, promovemos treinos, rodas e oficinas de música e canto de Capoeira abertos a todos os níveis.",
      keywords: 'O Girador, vitrine pública, capoeira, roda, berimbau, cultura brasileira'
    }
  },
  generic: {
    fr: {
      catchphrase: "Découvrez l'énergie de notre collectif musical, nos ateliers et la ferveur de nos prestations scéniques.",
      description: "Notre collectif rassemble des passionnés de percussions et de musiques collectives autour d'ateliers hebdomadaires, de répétitions et de prestations publiques.",
      vieWithDance: "Au fil de la semaine, nous organisons des ateliers de pratique instrumentale, de chant et d'expression scénique, ainsi que la préparation de nos sorties.",
      vieNoDance: "Au fil de la semaine, nous organisons des ateliers de pratique instrumentale, de chant et de répétition collective, ainsi que l'entretien du matériel.",
      keywords: 'O Girador, site vitrine, collectif musical, percussions, association culturelle'
    },
    pt: {
      catchphrase: "Descubra a energia do nosso coletivo musical, nossas oficinas e a vibração das nossas apresentações.",
      description: "Nosso coletivo reúne apaixonados por percussão e música coletiva em oficinas semanais, ensaios e apresentações abertas ao público.",
      vieWithDance: "Ao longo da semana, realizamos oficinas de prática instrumental, canto e expressão cênica, além da preparação dos nossos eventos.",
      vieNoDance: "Ao longo da semana, realizamos oficinas de prática instrumental, canto e ensaio coletivo, além da manutenção dos instrumentos.",
      keywords: 'O Girador, vitrine pública, coletivo musical, percussão, associação cultural'
    }
  }
};

/**
 * Résout les textes de secours multi-univers (`FR` | `PT-BR`) en respectant `hasAssociationDanceSection`.
 */
export function resolveVitrineUniversePresets(assocOrTheme = {}, locale = 'fr') {
  const lang = String(locale || 'fr').toLowerCase().startsWith('pt') ? 'pt' : 'fr';
  const rawUniverse = assocOrTheme?.universeId || assocOrTheme?.universe || '';
  const universeKey = rawUniverse ? normalizeUniverseId(rawUniverse) : 'generic';
  const hasDance = hasAssociationDanceSection(assocOrTheme);
  const pack = (PRESETS[universeKey] || PRESETS.generic)[lang];
  const danceKw = hasDance ? (lang === 'pt' ? ', dança' : ', danse') : '';
  return {
    universeKey,
    hasDance,
    catchphrase: pack.catchphrase,
    description: pack.description,
    vieAssociative: hasDance ? pack.vieWithDance : pack.vieNoDance,
    seoKeywords: `${pack.keywords}${danceKw}`
  };
}

/**
 * Retourne un texte personnalisé saisi par l'association, ou bascule sur la traduction active
 * si la valeur est vide ou identique au texte FR par défaut historique non modifié.
 */
export function resolveVitrineText(customValue, legacyDefaultFr, translatedFallback) {
  const clean = typeof customValue === 'string' ? customValue.trim() : '';
  if (!clean) return translatedFallback;
  if (legacyDefaultFr && clean === legacyDefaultFr.trim()) {
    return translatedFallback;
  }
  return clean;
}

/**
 * Convertit une URL YouTube ou Vimeo classique en URL embed sécurisée pour iframe.
 */
export function getEmbedVideoUrl(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    if (url.includes('youtube.com/watch')) {
      const videoId = new URL(url).searchParams.get('v');
      return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
    }
    if (url.includes('youtu.be/')) {
      const videoId = url.split('youtu.be/')[1]?.split('?')[0];
      return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
    }
    if (url.includes('youtube.com/embed/')) return url;
    if (url.includes('vimeo.com/')) {
      const videoId = url.split('vimeo.com/')[1]?.split('?')[0];
      return videoId ? `https://player.vimeo.com/video/${videoId}` : null;
    }
  } catch {
    console.warn('Format URL vidéo non reconnu :', url);
  }
  return null;
}

/**
 * Formate un tarif de formule publique (numérique ou libellé libre) selon la devise de l'association
 * en mode 100 % anonyme via `formatCurrencyAmount`.
 */
export function resolvePublicFormuleTarifLabel(rawTarif, { currency = 'EUR', locale = 'fr' } = {}) {
  if (rawTarif === null || rawTarif === undefined || rawTarif === '') return '';
  if (typeof rawTarif === 'number' && Number.isFinite(rawTarif)) {
    return formatCurrencyAmount(rawTarif, { currency: resolveCurrencyCode(currency), locale });
  }
  const str = String(rawTarif).trim();
  if (/^\d+(?:[.,]\d{1,2})?$/.test(str)) {
    return formatCurrencyAmount(str, { currency: resolveCurrencyCode(currency), locale });
  }
  return str;
}
