/**
 * Frise accordéon bilingue (FR / PT-BR) des 4 étapes d'inscription d'un élève,
 * utilisée dans le sous-onglet 3 du Guide de mise en route.
 */

export const setupGuideTab3ParcoursAccordions = [
  {
    id: 'eleves-parcours-4-etapes',
    title: {
      fr: "Les 4 étapes exactes quand un élève s'inscrit",
      pt: 'As 4 etapas exatas quando um integrante se inscreve'
    },
    items: [
      {
        id: 'step-1-form',
        badge: { fr: 'Étape 1', pt: 'Etapa 1' },
        icon: '📝',
        title: {
          fr: 'Formulaire adapté au profil du candidat',
          pt: 'Formulário adaptado ao perfil de quem chega'
        },
        steps: [
          {
            fr: "S'il choisit « Je débute / Je découvre le groupe », aucun instrument ne lui est demandé.",
            pt: 'Se escolher « Estou começando / Conhecendo o grupo », nenhum instrumento é pedido neste momento.'
          },
          {
            fr: "S'il choisit « J'ai déjà un pupitre dans le groupe », il indique son pupitre actuel : il est enregistré comme déclaré à confirmer, sans auto-attribution.",
            pt: 'Se escolher « Já tenho um naipe no grupo », indica o naipe atual, registrado como declarado aguardando confirmação, sem atribuição automática.'
          }
        ]
      },
      {
        id: 'step-2-sas',
        badge: { fr: 'Étape 2', pt: 'Etapa 2' },
        icon: '🛎️',
        title: {
          fr: "Pastille sur l'onglet Système & Sas de validation",
          pt: 'Sinalizador na aba Sistema e Sala de aprovação'
        },
        steps: [
          {
            fr: "Le nouvel inscrit arrive en salle d'attente sécurisée et allume une pastille de notification sur l'onglet Système en bas du menu (avec alerte pour la direction).",
            pt: 'O novo inscrito entra na sala de espera segura e acende um alerta numérico na aba Sistema no rodapé do menu (junto com aviso para a direção).'
          },
          {
            fr: "Important : validez son accès dès son arrivée (dans Système ou Mestria > Casting & Orientation), même s'il est encore en séances d'essai sans instrument. Cela lui débloque l'Accueil et l'Agenda tout en le gardant à part sous « En cours d'orientation » en bas du Trombinoscope.",
            pt: 'Importante: aprove o acesso logo na chegada (em Sistema ou Mestria > Casting e Orientação), mesmo que ainda esteja nas aulas experimentais sem instrumento. Isso libera o Início e a Programação mantendo-o separado em « Em orientação » no rodapé do diretório.'
          },
          {
            fr: "Pour un ancien membre, ce même clic valide à la fois son accès et son pupitre déclaré (avec possibilité de laisser « En attente d'orientation » en cas de doute).",
            pt: 'Para um integrante antigo, esse mesmo clique aprova o acesso e confirma o naipe declarado (com opção de manter « Aguardando orientação » em caso de dúvida).'
          }
        ]
      },
      {
        id: 'step-3-voeux',
        badge: { fr: 'Étape 3', pt: 'Etapa 3' },
        icon: '⭐',
        title: {
          fr: "Séances d'essai puis 2 à 3 vœux d'instruments",
          pt: 'Aulas experimentais e depois 2 a 3 escolhas de instrumento'
        },
        steps: [
          {
            fr: "Le débutant peut pré-remplir ses souhaits dès l'écran d'attente ou via la bannière d'invitation affichée sur son Accueil après ses essais.",
            pt: 'O iniciante pode preencher suas preferências já na tela de espera ou pelo aviso exibido no seu Início após as aulas experimentais.'
          },
          {
            fr: "Dans Mon Profil, il choisit au moins 2 instruments par ordre de préférence (jusqu'à 3). La Danse reste indépendante, et un ancien demandant un changement peut cocher l'option renfort sur son ancien instrument.",
            pt: 'Em Meu Perfil, ele escolhe pelo menos 2 instrumentos por ordem de preferência (até 3). A Dança permanece independente, e quem já toca e pede troca pode marcar a opção de reforço no instrumento anterior.'
          }
        ]
      },
      {
        id: 'step-4-casting',
        badge: { fr: 'Étape 4', pt: 'Etapa 4' },
        icon: '🎭',
        title: {
          fr: 'Casting & message privé du Mestre',
          pt: 'Casting e mensagem privada do Mestre'
        },
        steps: [
          {
            fr: "Dans Mestria > Casting & Orientation, les jauges d'effectifs par pupitre en haut d'écran montrent en un coup d'œil où il manque du monde.",
            pt: 'Em Mestria > Casting e Orientação, os medidores de integrantes por naipe no topo da tela mostram rapidamente onde faltam pessoas.'
          },
          {
            fr: "Un clic valide l'instrument définitif et permet d'envoyer un message privé d'accueil ou d'explication à l'élève.",
            pt: 'Um clique confirma o instrumento definitivo e permite enviar uma mensagem privada de boas-vindas ou orientação ao integrante.'
          }
        ]
      }
    ]
  }
];
