/**
 * Pôle 1 du Manuel Interactif d'Organizador (`or-01` à `or-03`) :
 * Accueil, Agenda matriciel, Covoiturage & Messagerie Porte-Voix / Le Zap.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const ORGANIZADOR_POLE_1 = Object.freeze({
  id: 'pole-1',
  num: '01',
  title: Object.freeze({
    fr: 'Accueil, Agenda & Vie de Troupe',
    pt: 'Início, Agenda & Vida do Grupo'
  }),
  subtitle: Object.freeze({
    fr: 'Tableau de bord, recherche rapide Ctrl+K, convocations par pupitre, covoiturage et messagerie interne.',
    pt: 'Painel inicial, busca rápida Ctrl+K, convocações por naipe, carona solidária e mensagens internas.'
  }),
  cards: Object.freeze([
    Object.freeze({
      id: 'or-01',
      code: 'OR-01',
      poleId: 'pole-1',
      level: 'member',
      shortcut: Object.freeze({ fr: 'Ctrl + K', pt: 'Ctrl + K' }),
      title: Object.freeze({
        fr: 'Accueil, Mégaphone & recherche rapide universelle',
        pt: 'Início, Megafone & busca rápida universal'
      }),
      goal: Object.freeze({
        fr: 'Retrouver dès la connexion les annonces clés, les prochains rendez-vous et accéder à tout écran en 2 secondes.',
        pt: 'Encontrar ao entrar os avisos principais, próximos eventos e abrir qualquer tela em 2 segundos.'
      }),
      context: Object.freeze({
        fr: 'L’écran d’accueil réunit le Mégaphone, le carrousel vidéo, le mot du Mestre et les accès rapides selon vos badges.',
        pt: 'A tela inicial reúne o Megafone, o carrossel de vídeos, a palavra do Mestre e os atalhos conforme seus selos.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Consultez les annonces épinglées dans le Mégaphone et cliquez sur le bouton d’action pour ouvrir la vue liée.',
          'Appuyez sur Ctrl+K (ou cliquez sur Rechercher) pour sauter instantanément vers un onglet ou un pôle.',
          'Utilisez le sélecteur FR / PT-BR en haut à droite pour basculer immédiatement l’interface.'
        ]),
        pt: Object.freeze([
          'Leia os avisos fixados no Megafone e clique no botão de ação para abrir a tela correspondente.',
          'Pressione Ctrl+K (ou clique em Buscar) para navegar imediatamente para qualquer aba ou polo.',
          'Use o seletor FR / PT-BR no canto superior direito para alternar o idioma na hora.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Les membres sans rôle administratif profitent d’une navigation latérale épurée sans onglets superflus.',
        pt: 'Integrantes sem papel administrativo veem um menu lateral limpo sem abas desnecessárias.'
      }),
      media: buildLightGuideMedia(
        'or-01',
        'video',
        'Navigation accueil Organizador, Mégaphone et recherche rapide Ctrl+K',
        'Navegação inicial do Organizador, Megafone e busca rápida Ctrl+K'
      )
    }),
    Object.freeze({
      id: 'or-02',
      code: 'OR-02',
      poleId: 'pole-1',
      level: 'member',
      title: Object.freeze({
        fr: 'Agenda, convocations & sondages Dates × Pupitres',
        pt: 'Agenda, convocações & enquetes Datas × Naipes'
      }),
      goal: Object.freeze({
        fr: 'Planifier répétitions, concerts et ateliers tout en mesurant l’équilibre des présences par pupitre.',
        pt: 'Planejar ensaios, shows e oficinas acompanhando o equilíbrio de presenças por naipe.'
      }),
      context: Object.freeze({
        fr: 'Chaque événement affiche un statut clair (Présent, Absent, À confirmer) et distingue les renforts sur second instrument.',
        pt: 'Cada evento mostra status claros (Presente, Ausente, A confirmar) e destaca reforços em segundo instrumento.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Créez une répétition, sortie publique ou un sondage d’atelier depuis le pôle Agenda.',
          'Indiquez vos disponibilités sur la matrice Dates × Pupitres ou répondez à la convocation.',
          'Validez le créneau gagnant en un clic : l’événement passe instantanément au calendrier confirmé.'
        ]),
        pt: Object.freeze([
          'Crie um ensaio, apresentação pública ou enquete de oficina na Agenda.',
          'Informe suas disponibilidades na matriz Datas × Naipes ou responda à convocação.',
          'Confirme o horário escolhido em um clique para fixar a data no calendário.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Les dates de type Option restent invisibles du public sur Mostrador jusqu’à leur confirmation.',
        pt: 'Datas em modo Opção permanecem invisíveis ao público no Mostrador até a confirmação.'
      }),
      media: buildLightGuideMedia(
        'or-02',
        'image',
        'Agenda Organizador avec sondage matriciel Dates × Pupitres',
        'Agenda do Organizador com enquete matricial Datas × Naipes'
      )
    }),
    Object.freeze({
      id: 'or-03',
      code: 'OR-03',
      poleId: 'pole-1',
      level: 'member',
      title: Object.freeze({
        fr: 'Covoiturage solidaire, feuille de route PDF & Le Zap',
        pt: 'Carona solidária, roteiro PDF & O Zap'
      }),
      goal: Object.freeze({
        fr: 'Organiser les trajets de la troupe et centraliser les discussions sans disperser les infos.',
        pt: 'Organizar os deslocamentos do grupo e centralizar conversas sem espalhar informações.'
      }),
      context: Object.freeze({
        fr: 'Le Porte-Voix rassemble les salons thématiques par commission et Le Zap pour les échanges rapides liés à chaque événement.',
        pt: 'O Porta-Voz reúne salas temáticas por comissão e O Zap para trocas rápidas ligadas a cada evento.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Sur une sortie confirmée, proposez un véhicule ou réservez une place (passagers + coffre instruments).',
          'Ouvrez le fil dédié ou le salon Le Zap pour coordonner les horaires de départ et le chargement.',
          'Téléchargez la feuille de route PDF consolidée pour emporter le planning le jour J.'
        ]),
        pt: Object.freeze([
          'Em uma saída confirmada, ofereça um carro ou reserve vaga (passageiros + porta-malas).',
          'Abra o tópico dedicado ou o chat O Zap para alinhar horários de saída e carregamento.',
          'Baixe o roteiro consolidado em PDF para levar o planejamento no dia do evento.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Les capacités véhicule renseignées une fois dans Mon Profil pré-remplissent vos prochains trajets.',
        pt: 'Os dados do veículo salvos em Meu Perfil preenchem automaticamente suas próximas caronas.'
      }),
      media: buildLightGuideMedia(
        'or-03',
        'image',
        'Covoiturage solidaire, feuille de route et salons Le Zap dans Organizador',
        'Carona solidária, roteiro e salas O Zap no Organizador'
      )
    })
  ])
});
