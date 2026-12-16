/**
 * Contenu bilingue (FR / PT-BR) du sous-onglet 1 du Guide de mise en route :
 * « 1. L'application à la carte ».
 */

export const setupGuideTab1Carte = {
  id: 'carte',
  stepNumber: 1,
  icon: '🏠',
  shortTitle: {
    fr: 'À la carte',
    pt: 'Sob medida'
  },
  title: {
    fr: "1. L'application à la carte",
    pt: '1. O aplicativo sob medida'
  },
  intro: {
    fr: "Voyez Organizador comme votre maison associative : vous n'ouvrez que les pièces qui vous servent aujourd'hui, au rythme de votre groupe.",
    pt: 'Veja o Organizador como a casa da sua associação: você abre apenas os espaços úteis hoje, no ritmo do seu grupo.'
  },
  cards: [
    {
      id: 'carte-no-empty',
      icon: '🚪',
      title: {
        fr: 'Zéro page vide devant les élèves',
        pt: 'Nenhuma página vazia para os integrantes'
      },
      body: {
        fr: "Tant que le Répertoire, Mon Parcours, la Lutherie ou la Costumerie ne sont pas encore remplis, laissez leur interrupteur éteint. Les adhérents ne verront aucun onglet vide, aucune donnée enregistrée n'est jamais perdue quand un module est éteint, et vous ouvrez la porte en un clic dès que tout est prêt.",
        pt: 'Enquanto o Repertório, Meu Percurso, a Luteria ou o Figurino ainda não estiverem preenchidos, mantenha o interruptor desligado. Os integrantes não verão nenhuma aba vazia, nenhum dado salvo se perde quando um módulo é desligado e você abre a porta em um clique assim que tudo estiver pronto.'
      }
    },
    {
      id: 'carte-vitrine-optional',
      icon: '🌐',
      title: {
        fr: 'Vitrine publique 100 % optionnelle',
        pt: 'Vitrine pública 100% opcional'
      },
      body: {
        fr: "Si l'association possède déjà son propre site internet, laissez simplement la Vitrine publique fermée et utilisez Organizador uniquement pour votre organisation interne.",
        pt: 'Se a associação já possui site próprio, basta deixar a Vitrine pública desativada e usar o Organizador apenas para a gestão interna do grupo.'
      }
    },
    {
      id: 'carte-assistants',
      icon: '🧭',
      title: {
        fr: 'Assistant rapide & Visite sur les écrans',
        pt: 'Assistente rápido e Visita guiada nas telas'
      },
      body: {
        fr: "Vous pouvez relancer à tout moment l'Assistant de démarrage rapide en 4 étapes pour poser les bases, ou activer la visite guidée pas-à-pas qui éclaire directement les boutons utiles de Configuration.",
        pt: 'Você pode reabrir a qualquer momento o Assistente rápido em 4 etapas para definir a base ou iniciar a visita guiada passo a passo que destaca os botões principais nas telas de Configuração.'
      }
    }
  ],
  accordionGroups: [],
  checklist: [
    {
      id: 'carte-modules',
      label: {
        fr: 'Choisir les pôles et onglets visibles au lancement du groupe',
        pt: 'Escolher os polos e abas visíveis no lançamento do grupo'
      }
    },
    {
      id: 'carte-vitrine',
      label: {
        fr: 'Décider si la Vitrine publique est ouverte ou gardée fermée',
        pt: 'Decidir se a Vitrine pública fica aberta ou mantida fechada'
      }
    }
  ],
  actions: [
    {
      id: 'go-config-modules',
      icon: '⚙️',
      type: 'navigate-tab',
      poleId: 'config',
      tabId: 'config-modules',
      label: {
        fr: 'Choisir nos modules actifs',
        pt: 'Escolher nossos módulos ativos'
      }
    },
    {
      id: 'launch-wizard',
      icon: '⚡',
      type: 'open-wizard',
      label: {
        fr: "Lancer l'assistant rapide",
        pt: 'Abrir o assistente rápido'
      }
    },
    {
      id: 'launch-tour',
      icon: '🧭',
      type: 'start-tour',
      tourId: 'admin-setup-association',
      label: {
        fr: 'Visite guidée sur les écrans',
        pt: 'Visita guiada nas telas'
      }
    }
  ]
};
