import { makeGuide } from './guideHelpers.js';

/**
 * Guides bilingues (FR / PT-BR) des 3 sous-onglets du Pôle Pédagogie :
 * - `varal-manager`
 * - `mestre-pedagogy-qcm`
 * - `mestre-pedagogy-dashboard`
 */
export const pedagogyTabsGuides = {
  'varal-manager': makeGuide({
    fr: {
      title: '📌 Varal Pédagogique, Chants & Supports',
      description: 'Bibliothèque centrale des livrets de Cordel, fiches de chants, relevés rythmiques, fiches culturelles (dont Nations et Mestres) et supports audio.',
      steps: [
        'Ajoutez ou éditez les fiches de chants, livrets de Cordel et notices culturelles du Varal (avec le thème Nations et Mestres).',
        'Masquez ou publiez une fiche en 1 clic grâce au badge 🙈 Masqué et au bouton rapide 👁️/🙈 dans le tableau des fiches culturelles.',
        'Associez les enregistrements témoins et reliez les morceaux aux ressources de Sequenciador et Cantador.'
      ]
    },
    pt: {
      title: '📌 Varal Pedagógico, Cantos & Materiais',
      description: 'Biblioteca central de livretos de Cordel, letras de cantos, grades rítmicas, fichas culturais (incluindo Nações e Mestres) e áudios de estudo.',
      steps: [
        'Adicione ou edite fichas de cantos, livretos de Cordel e notas culturais no Varal (incluindo o tema Nações e Mestres).',
        'Oculte ou publique uma ficha em 1 clique usando o selo 🙈 Oculto e o botão rápido 👁️/🙈 na tabela de fichas culturais.',
        'Vincule áudios de referência e conecte as músicas aos recursos do Sequenciador e do Cantador.'
      ]
    }
  }),

  'mestre-pedagogy-qcm': makeGuide({
    fr: {
      title: '🎯 Pilotage des Défis, Questions & Signaux',
      description: 'Activation des cartes de l’espace Défis, réglages des sessions, inspecteur vivant des questions générées, catalogue des signaux du Mestre et banque de leurres.',
      steps: [
        'Activez ou masquez les 5 familles de cartes de l’onglet Défis et réglez la difficulté, la longueur et les axes des questions.',
        'Inspectez en direct les questions générées en FR ou PT-BR, personnalisez un énoncé ou ajoutez vos propres questions sur les fiches Répertoire, Chants et Culture.',
        'Maintenez le catalogue des signaux du Mestre et la banque de leurres utilisés dans les défis.'
      ]
    },
    pt: {
      title: '🎯 Gestão dos Desafios, Perguntas & Sinais',
      description: 'Ativação dos cartões do espaço Desafios, ajustes das sessões, inspetor ao vivo das perguntas geradas, catálogo de sinais do Mestre e banco de distratores.',
      steps: [
        'Ative ou oculte as 5 famílias de cartões da aba Desafios e ajuste a dificuldade, a quantidade e os eixos das perguntas.',
        'Inspecione ao vivo as perguntas geradas em FR ou PT-BR, personalize enunciados ou adicione perguntas próprias nas fichas de Repertório, Cantos e Cultura.',
        'Mantenha o catálogo de sinais do Mestre e o banco de distratores utilizados nos desafios.'
      ]
    }
  }),

  'mestre-pedagogy-dashboard': makeGuide({
    fr: {
      title: '📊 Suivi & Analyse Pédagogique de la Troupe',
      description: 'Vue consolidée de l’aisance déclarée, des paliers de tempo franchis dans Sequenciador, des scores aux défis et des demandes de révision.',
      steps: [
        'Examinez les jauges d’aisance par morceau et par pupitre ainsi que les paliers progressifs validés.',
        'Repérez les demandes de révision cochées par les musiciens et les notions les plus souvent manquées en quiz.',
        'Épinglez les priorités identifiées dans votre programme de répétition pour cibler le prochain atelier.'
      ]
    },
    pt: {
      title: '📊 Acompanhamento & Análise Pedagógica da Trupe',
      description: 'Visão consolidada do conforto declarado, níveis de andamento concluídos no Sequenciador, pontuações nos desafios e pedidos de revisão.',
      steps: [
        'Analise os indicadores de conforto por música e por naipe, além dos níveis progressivos validados.',
        'Identifique os pedidos de revisão marcados pelos integrantes e os pontos com mais erros nos quizzes.',
        'Fixe as prioridades encontradas na pauta de ensaio para direcionar a próxima oficina.'
      ]
    }
  })
};
