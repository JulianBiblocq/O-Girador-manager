/**
 * Seed Démo : Porte-Voix (4 salons + 4 fils + 1 sondage), Le Zap (5 messages),
 * Messagerie privée avec Yann-Bento, Notifications et 2 règles d'automatisation.
 */

import {
  DEMO_GROUP_ID,
  createDemoTimestamp,
  getRelativeIsoDateTime
} from './demoSeedHelpers.js';

export function buildDemoCommsSeed() {
  const generalConvId = `general_${DEMO_GROUP_ID}`;
  const allActiveIds = [
    'demo_mestre_nachuva', 'demo_tresoriere_gaelle', 'demo_membre_yann',
    'demo_user_rozenn', 'demo_user_malo', 'demo_user_soig', 'demo_user_nolwenn'
  ];

  const forumChannels = [
    { id: 'demo_ch_general', groupId: DEMO_GROUP_ID, name: 'Général & Annonces', icon: '📌', order: 1, readRoles: ['all'], writeRoles: ['all'] },
    { id: 'demo_ch_musique', groupId: DEMO_GROUP_ID, name: 'Musique & Répertoire', icon: '🥁', order: 2, readRoles: ['all'], writeRoles: ['all'] },
    { id: 'demo_ch_covoit', groupId: DEMO_GROUP_ID, name: 'Covoiturage & Vie du groupe', icon: '🚗', order: 3, readRoles: ['all'], writeRoles: ['all'] },
    { id: 'demo_ch_bureau', groupId: DEMO_GROUP_ID, name: 'Bureau & CA', icon: '⚖️', order: 4, readRoles: ['mestre', 'bureau', 'tresorier', 'secretaire'], writeRoles: ['mestre', 'bureau'] }
  ];

  const forum = [
    {
      id: 'demo_thread_1',
      groupId: DEMO_GROUP_ID,
      channelId: 'demo_ch_general',
      channelName: 'Général & Annonces',
      titre: 'Préparation de la Fête Maritime de la Ria — Feuille de route',
      auteurId: 'demo_mestre_nachuva',
      auteurNom: 'Mestre da Ria',
      isPinned: true,
      dateCreation: getRelativeIsoDateTime(-4, '10:00:00'),
      reponses: [
        { auteurId: 'demo_mestre_nachuva', auteurNom: 'Mestre da Ria', texte: 'Le plan de scène est publié sur la fiche événement ! Merci de vérifier vos covoiturages.', date: getRelativeIsoDateTime(-4, '10:00:00') },
        { auteurId: 'demo_membre_yann', auteurNom: 'Yann-Bento Guégan', texte: 'Top, j’ai encore 2 places libres au départ de la gare d’Auray !', date: getRelativeIsoDateTime(-3, '18:20:00') }
      ]
    },
    {
      id: 'demo_thread_2',
      groupId: DEMO_GROUP_ID,
      channelId: 'demo_ch_musique',
      channelName: 'Musique & Répertoire',
      titre: 'Nouvel appel de virada sur Baque de Luanda',
      auteurId: 'demo_user_soig',
      auteurNom: 'Soig-Tiago Kersauson',
      dateCreation: getRelativeIsoDateTime(-6, '20:15:00'),
      reponses: [
        { auteurId: 'demo_user_soig', auteurNom: 'Soig-Tiago Kersauson', texte: 'Pensez à écouter le palier 101 BPM dans les entraînements progressifs avant jeudi.', date: getRelativeIsoDateTime(-6, '20:15:00') }
      ]
    },
    {
      id: 'demo_thread_3',
      groupId: DEMO_GROUP_ID,
      channelId: 'demo_ch_covoit',
      channelName: 'Covoiturage & Vie du groupe',
      titre: 'Sondage : Pique-nique brésilien après le prochain atelier ?',
      auteurId: 'demo_tresoriere_gaelle',
      auteurNom: 'Gaëlle-Dandara Le Gall',
      dateCreation: getRelativeIsoDateTime(-2, '12:30:00'),
      poll: {
        question: 'Quel plat partage-t-on samedi midi au Hangar ?',
        options: [
          { id: 'opt1', label: 'Acarajé & salade mangue', votes: ['demo_mestre_nachuva', 'demo_membre_yann', 'demo_user_nolwenn'] },
          { id: 'opt2', label: 'Feijoada conviviale', votes: ['demo_tresoriere_gaelle', 'demo_user_malo'] },
          { id: 'opt3', label: 'Galettes bretonnes & tapioca', votes: ['demo_user_rozenn'] }
        ]
      },
      reponses: [
        { auteurId: 'demo_tresoriere_gaelle', auteurNom: 'Gaëlle-Dandara Le Gall', texte: 'Votez ci-dessus pour qu’on organise les courses !', date: getRelativeIsoDateTime(-2, '12:30:00') }
      ]
    },
    {
      id: 'demo_thread_4',
      groupId: DEMO_GROUP_ID,
      channelId: 'demo_ch_bureau',
      channelName: 'Bureau & CA',
      titre: 'Relecture du PV du Conseil d’Administration',
      auteurId: 'demo_user_rozenn',
      auteurNom: 'Rozenn Le Guen',
      dateCreation: getRelativeIsoDateTime(-1, '09:00:00'),
      reponses: [
        { auteurId: 'demo_user_rozenn', auteurNom: 'Rozenn Le Guen', texte: 'Le PV est prêt pour approbation sur le tableau de bord.', date: getRelativeIsoDateTime(-1, '09:00:00') }
      ]
    }
  ];

  const polls = [
    {
      id: 'demo_poll_forum_1',
      groupId: DEMO_GROUP_ID,
      threadId: 'demo_thread_3',
      question: 'Quel plat partage-t-on samedi midi au Hangar ?',
      status: 'open',
      options: forum[2].poll.options
    }
  ];

  const conversations = [
    {
      id: generalConvId,
      groupId: DEMO_GROUP_ID,
      type: 'group',
      name: '💬 Le Zap',
      isGeneralGroup: true,
      participantIds: allActiveIds,
      updatedAt: getRelativeIsoDateTime(0, '11:30:00'),
      lastMessage: {
        content: 'On se retrouve à 19h15 pour tendre les Alfaias !',
        senderId: 'demo_user_rozenn',
        senderName: 'Rozenn Le Guen',
        timestamp: getRelativeIsoDateTime(0, '11:30:00')
      }
    },
    {
      id: 'demo_conv_mestre_yann',
      groupId: DEMO_GROUP_ID,
      type: 'direct',
      isDirect: true,
      participantIds: ['demo_mestre_nachuva', 'demo_membre_yann'],
      updatedAt: getRelativeIsoDateTime(0, '09:45:00'),
      lastMessage: {
        content: 'Super pour ton renfort Caixa au sondage atelier ! On cale le break jeudi.',
        senderId: 'demo_mestre_nachuva',
        senderName: 'Mestre da Ria',
        timestamp: getRelativeIsoDateTime(0, '09:45:00')
      }
    }
  ];

  const conversationMessages = [
    { id: 'demo_zap_1', conversationId: generalConvId, groupId: DEMO_GROUP_ID, senderId: 'demo_mestre_nachuva', senderName: 'Mestre da Ria', content: 'Salve a nação ! Qui arrive tôt jeudi pour ouvrir le Hangar ?', timestamp: getRelativeIsoDateTime(-1, '18:00:00'), participantIds: allActiveIds },
    { id: 'demo_zap_2', conversationId: generalConvId, groupId: DEMO_GROUP_ID, senderId: 'demo_membre_yann', senderName: 'Yann-Bento Guégan', content: 'Je passe dès 19h10 avec les mailloches de secours et mon Alfaia.', timestamp: getRelativeIsoDateTime(-1, '18:12:00'), participantIds: allActiveIds },
    { id: 'demo_zap_3', conversationId: generalConvId, groupId: DEMO_GROUP_ID, senderId: 'demo_tresoriere_gaelle', senderName: 'Gaëlle-Dandara Le Gall', content: 'J’apporte les 3 nouvelles jupes Baianas terminées !', timestamp: getRelativeIsoDateTime(-1, '18:35:00'), participantIds: allActiveIds },
    { id: 'demo_zap_4', conversationId: generalConvId, groupId: DEMO_GROUP_ID, senderId: 'demo_user_soig', senderName: 'Soig-Tiago Kersauson', content: 'Accordeur Afinador prêt pour caler le Gonguê.', timestamp: getRelativeIsoDateTime(0, '08:50:00'), participantIds: allActiveIds },
    { id: 'demo_zap_5', conversationId: generalConvId, groupId: DEMO_GROUP_ID, senderId: 'demo_user_rozenn', senderName: 'Rozenn Le Guen', content: 'On se retrouve à 19h15 pour tendre les Alfaias !', timestamp: getRelativeIsoDateTime(0, '11:30:00'), participantIds: allActiveIds },
    { id: 'demo_mp_1', conversationId: 'demo_conv_mestre_yann', groupId: DEMO_GROUP_ID, senderId: 'demo_membre_yann', senderName: 'Yann-Bento Guégan', content: 'Salut Mestre, je me suis aussi mis dispo en renfort Caixa pour samedi.', timestamp: getRelativeIsoDateTime(0, '09:30:00'), participantIds: ['demo_mestre_nachuva', 'demo_membre_yann'] },
    { id: 'demo_mp_2', conversationId: 'demo_conv_mestre_yann', groupId: DEMO_GROUP_ID, senderId: 'demo_mestre_nachuva', senderName: 'Mestre da Ria', content: 'Super pour ton renfort Caixa au sondage atelier ! On cale le break jeudi.', timestamp: getRelativeIsoDateTime(0, '09:45:00'), participantIds: ['demo_mestre_nachuva', 'demo_membre_yann'] }
  ];

  const privateMessages = conversationMessages.filter((m) => m.conversationId === 'demo_conv_mestre_yann');

  const notifications = [
    { id: 'demo_notif_1', _scopeKey: 'users/demo_mestre_nachuva/in_app_notifications', userId: 'demo_mestre_nachuva', groupId: DEMO_GROUP_ID, type: 'validation', title: '2 nouveaux inscrits à valider', body: 'Loïc-Caio et Maïa-Solène attendent votre validation dans le sas.', read: false, createdAt: createDemoTimestamp(getRelativeIsoDateTime(0, '09:00:00')) },
    { id: 'demo_notif_2', _scopeKey: 'users/demo_tresoriere_gaelle/in_app_notifications', userId: 'demo_tresoriere_gaelle', groupId: DEMO_GROUP_ID, type: 'treasury', title: 'Note de frais km à valider', body: 'Yann-Bento Guégan a soumis une demande de 34,56 €.', read: false, createdAt: createDemoTimestamp(getRelativeIsoDateTime(0, '10:00:00')) },
    { id: 'demo_notif_3', _scopeKey: 'users/demo_membre_yann/in_app_notifications', userId: 'demo_membre_yann', groupId: DEMO_GROUP_ID, type: 'event', title: 'Plan de scène publié', body: 'Consultez votre placement pour la Fête Maritime de la Ria.', read: false, createdAt: createDemoTimestamp(getRelativeIsoDateTime(0, '10:30:00')) }
  ];

  const automationRules = [
    { id: 'demo_auto_rappel_repe', groupId: DEMO_GROUP_ID, name: 'Rappel présences J-2 avant répétition', trigger: 'event_reminder', delayDays: 2, isActive: true, createdAt: createDemoTimestamp('2026-09-10T10:00:00.000Z') },
    { id: 'demo_auto_relance_cotis', groupId: DEMO_GROUP_ID, name: 'Relance douce cotisation en attente', trigger: 'cotisation_reminder', delayDays: 15, isActive: true, createdAt: createDemoTimestamp('2026-09-15T10:00:00.000Z') }
  ];

  return {
    forum_channels: forumChannels,
    forum,
    polls,
    conversations,
    conversation_messages: conversationMessages,
    private_messages: privateMessages,
    in_app_notifications: notifications,
    notifications,
    automation_rules: automationRules
  };
}
