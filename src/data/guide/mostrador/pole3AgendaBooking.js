/**
 * Pôle 3 du Manuel Interactif de Mostrador (`mo-07` à `mo-09`) :
 * Agenda public filtré, Espace Pro (4 docs) & Booking / Recrutement.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const MOSTRADOR_POLE_3 = Object.freeze({
  id: 'pole-3',
  num: '03',
  title: Object.freeze({
    fr: 'Agenda Public, Espace Pro & Booking',
    pt: 'Agenda Pública, Espaço Pro & Shows'
  }),
  subtitle: Object.freeze({
    fr: 'Prestations confirmées et passées, 4 documents pro téléchargeables, devis et recrutement.',
    pt: 'Shows confirmados e passados, 4 materiais pro, pedidos de orçamento e recrutamento.'
  }),
  cards: Object.freeze([
    Object.freeze({
      id: 'mo-07',
      code: 'MO-07',
      poleId: 'pole-3',
      level: 'visitor',
      title: Object.freeze({
        fr: 'Agenda public filtré (à venir & souvenirs passés)',
        pt: 'Agenda pública filtrada (próximos & passados)'
      }),
      goal: Object.freeze({
        fr: 'Présenter un calendrier fiable et à jour des sorties ouvertes au public.',
        pt: 'Exibir um calendário confiável e atualizado das apresentações abertas ao público.'
      }),
      context: Object.freeze({
        fr: 'Seules les dates marquées isPublic sont affichées ; les cartes conservent une esthétique sobre sans icônes internes de validation.',
        pt: 'Apenas datas marcadas como isPublic aparecem, mantendo visual limpo sem ícones internos.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Cochez la visibilité publique sur vos prestations confirmées dans l’Agenda d’Organizador.',
          'Ajoutez une illustration, un lieu précis et une description bilingue FR / PT-BR.',
          'Les dates passées récentes basculent automatiquement dans la section Souvenirs de prestations.'
        ]),
        pt: Object.freeze([
          'Ative a visibilidade pública nos shows confirmados da Agenda no Organizador.',
          'Inclua imagem de capa, local exato e descrição bilíngue FR / PT-BR.',
          'Datas passadas recentes aparecem automaticamente nos registros de apresentações anteriores.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Répétitions internes, réunions CA et options restent strictement privées.',
        pt: 'Ensaios internos, reuniões e datas em opção permanecem estritamente privados.'
      }),
      media: buildLightGuideMedia(
        'mo-07',
        'image',
        'Cartes PublicEventCard à venir et passées sur l’agenda Mostrador',
        'Cartões PublicEventCard futuros e passados na agenda do Mostrador'
      )
    }),
    Object.freeze({
      id: 'mo-08',
      code: 'MO-08',
      poleId: 'pole-3',
      level: 'visitor',
      title: Object.freeze({
        fr: 'Espace Organisateur Pro & 4 documents téléchargeables',
        pt: 'Espaço do Contratante & 4 documentos para download'
      }),
      goal: Object.freeze({
        fr: 'Mettre instantanément à disposition des programmateurs tout le dossier technique et presse.',
        pt: 'Disponibilizar imediatamente aos produtores todo o material técnico e de imprensa.'
      }),
      context: Object.freeze({
        fr: 'PublicProDocsSection gère jusqu’à 4 boutons : Dossier de présentation, Fiche technique, Plan de scène et Kit presse.',
        pt: 'A seção PublicProDocsSection reúne até 4 botões: Portfólio, Ficha técnica, Mapa de palco e Kit imprensa.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Déposez vos fichiers à jour dans l’onglet Espace Pro d’Organizador.',
          'Personnalisez les intitulés si vous souhaitez adapter les libellés à votre discipline.',
          'Les programmateurs téléchargent directement la dernière version depuis Mostrador.'
        ]),
        pt: Object.freeze([
          'Envie seus arquivos atualizados na aba Espaço Pro do Organizador.',
          'Personalize os títulos conforme a realidade da sua apresentação.',
          'Produtores baixam sempre a versão mais recente direto pelo Mostrador.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Si aucun document n’est configuré, la section se masque proprement sans bloc vide.',
        pt: 'Se nenhum documento estiver configurado, a seção se oculta sem deixar espaço vazio.'
      }),
      media: buildLightGuideMedia(
        'mo-08',
        'image',
        'Espace Organisateur Pro avec 4 documents téléchargeables sur Mostrador',
        'Espaço do Contratante com 4 documentos para download no Mostrador'
      )
    }),
    Object.freeze({
      id: 'mo-09',
      code: 'MO-09',
      poleId: 'pole-3',
      level: 'comms',
      title: Object.freeze({
        fr: 'Formulaire Booking / Devis & Formules de recrutement',
        pt: 'Formulário de Orçamento & Modalidades de recrutamento'
      }),
      goal: Object.freeze({
        fr: 'Convertir les visites en demandes de concert qualifiées et en nouvelles inscriptions.',
        pt: 'Transformar visitas em pedidos de show qualificados e novas inscrições.'
      }),
      context: Object.freeze({
        fr: 'Le formulaire Booking alimente gigs_pipeline dans Organizador tandis que les cartes Recrutement détaillent vos ateliers et tarifs.',
        pt: 'O formulário de orçamento alimenta gigs_pipeline no Organizador e os cartões exibem oficinas e valores.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Renseignez vos formules (Percussions, Danse, Chant, Soutien) avec descriptions FR / PT-BR.',
          'Testez l’ouverture de la modale Booking pour vérifier les coordonnées de contact diffusion.',
          'Retrouvez chaque nouvelle demande directement dans votre tableau Kanban de diffusion.'
        ]),
        pt: Object.freeze([
          'Cadastre suas modalidades (Percussão, Dança, Canto, Apoio) com descrições FR / PT-BR.',
          'Teste o modal de orçamento para validar os contatos de difusão.',
          'Acompanhe cada pedido diretamente no seu quadro Kanban de difusão.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Ouvrez ou refermez le recrutement selon la période de la saison en un seul interrupteur.',
        pt: 'Abra ou feche as inscrições conforme o período da temporada com um único controle.'
      }),
      media: buildLightGuideMedia(
        'mo-09',
        'video',
        'Formulaire Booking vers gigs_pipeline et cartes formules sur Mostrador',
        'Formulário de orçamento para gigs_pipeline e modalidades no Mostrador'
      )
    })
  ])
});
