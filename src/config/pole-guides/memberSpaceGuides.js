import { makeGuide } from './guideHelpers.js';

/**
 * Guides dédiés bilingues (FR / PT-BR) de l'Espace Membre :
 * - `mon-parcours` (Défis : quiz par morceau, réflexes, conducteur, blind-test et quiz thématiques)
 * - `atelier` (Mon Atelier : Instruments, Couture & Artisanat)
 */
export const memberSpaceGuides = {
  'mon-parcours': makeGuide({
    fr: {
      title: '🎯 Défis : Quiz, Réflexes & Blind-test',
      description: 'Entraîne-toi sur les morceaux du répertoire de la saison et teste tes connaissances en solo ou en direct avec la troupe.',
      steps: [
        'Suis tes statistiques de parties en direct dans le bandeau Roda Quiz (les salons multijoueurs se lancent depuis le bouton vert En ligne).',
        'Choisis un morceau de la prochaine répétition ou du répertoire pour lancer les défis disponibles : Quiz par morceau, Défi Réflexe Temps 1 ou Conducteur des signaux.',
        'Explore les cartes thématiques solo : Portugais & Paroles, Culture & Traditions, Blind-test Audio et Pas & Postures Dançador.'
      ]
    },
    pt: {
      title: '🎯 Desafios: Quizzes, Reflexos & Blind-test',
      description: 'Treine as músicas do repertório da temporada e teste seus conhecimentos no modo solo ou ao vivo com a trupe.',
      steps: [
        'Acompanhe suas estatísticas de partidas ao vivo no painel Roda Quiz (as salas multijogador abrem pelo botão verde Online).',
        'Escolha uma música do próximo ensaio ou do repertório para iniciar os desafios disponíveis: Quiz por música, Desafio Reflexo Tempo 1 ou Condutor de sinais.',
        'Explore os cartões temáticos solo: Português & Letras, Cultura & Tradições, Blind-test de Áudio e Passos & Posturas do Dançador.'
      ]
    },
    targets: ['mon-parcours-stats', 'defis-piece-panel', 'mon-parcours-content']
  }),

  atelier: makeGuide({
    fr: {
      title: '🛠️ Mon Atelier : Lutherie, Couture & Artisanat',
      description: 'Espace pratique pour suivre la fabrication de ton instrument, préparer ta tenue de scène ou de défilé et consulter les tutoriels d’artisanat.',
      steps: [
        'Repère l’en-tête de ton atelier personnel et reviens facilement vers ton espace principal.',
        'Navigue entre les sous-onglets Instruments, Vestiaire & Costumes et Artisanat selon les pôles actifs de la troupe.',
        'Suis tes étapes d’assemblage ou de couture pas à pas et soumets tes réalisations à la validation des référents d’atelier.'
      ]
    },
    pt: {
      title: '🛠️ Minha Oficina: Luthieria, Costura & Artesanato',
      description: 'Espaço prático para acompanhar a montagem do seu instrumento, confeccionar seu figurino de apresentação e consultar os tutoriais.',
      steps: [
        'Identifique o cabeçalho da sua oficina pessoal e retorne facilmente ao seu espaço principal.',
        'Navegue entre as abas Instrumentos, Figurino & Costura e Artesanato conforme os módulos ativos do grupo.',
        'Acompanhe cada etapa de montagem ou costura passo a passo e envie suas peças para validação dos responsáveis da oficina.'
      ]
    },
    targets: ['atelier-header', 'atelier-subtabs', 'atelier-content']
  })
};
