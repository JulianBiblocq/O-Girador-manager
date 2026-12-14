/**
 * Sous-module Seed Démo : Sondage matriciel d'atelier par pupitre (Dates × Pupitres),
 * réunions CA (en attente de relecture) & AG, et commissions d'événement.
 */

import { DEMO_GROUP_ID, getRelativeIsoDateTime, getNextWeekdayOffset } from './demoSeedHelpers.js';

export function buildDemoEventsPollsAndReunionsSeed() {
  const nextSaturdayOffset = getNextWeekdayOffset(6, 14);
  const nextSundayOffset = nextSaturdayOffset + 1;

  const pollAndReunionEvents = [
    {
      id: 'demo_poll_slot_1',
      groupId: DEMO_GROUP_ID,
      type: 'atelier',
      titre: 'Atelier Technique par Pupitre — Option Samedi',
      dateDebut: getRelativeIsoDateTime(nextSaturdayOffset, '14:00:00'),
      dateFin: getRelativeIsoDateTime(nextSaturdayOffset, '17:00:00'),
      date: getRelativeIsoDateTime(nextSaturdayOffset, '14:00:00'),
      lieu: "Hangar de l'Isthme",
      status: 'sondage',
      isPoll: true,
      pollGroupId: 'demo_poll_atelier_pupitres',
      pollMode: 'pupitre_matrix',
      pollTargetPupitres: ['Alfaia Marcante', 'Caixa', 'Gonguê'],
      votes: {
        demo_mestre_nachuva: { choice: 'dispo', pupitre: 'Alfaia Marcante' },
        demo_membre_yann: { choice: 'dispo', pupitre: 'Caixa', isSecondaryReinforcement: true },
        demo_user_malo: { choice: 'dispo', pupitre: 'Alfaia Marcante' },
        demo_user_rozenn: { choice: 'dispo', pupitre: 'Caixa' },
        demo_user_soig: { choice: 'indispo', pupitre: 'Gonguê' }
      },
      inscriptions: []
    },
    {
      id: 'demo_poll_slot_2',
      groupId: DEMO_GROUP_ID,
      type: 'atelier',
      titre: 'Atelier Technique par Pupitre — Option Dimanche',
      dateDebut: getRelativeIsoDateTime(nextSundayOffset, '10:30:00'),
      dateFin: getRelativeIsoDateTime(nextSundayOffset, '13:30:00'),
      date: getRelativeIsoDateTime(nextSundayOffset, '10:30:00'),
      lieu: "Hangar de l'Isthme",
      status: 'sondage',
      isPoll: true,
      pollGroupId: 'demo_poll_atelier_pupitres',
      pollMode: 'pupitre_matrix',
      pollTargetPupitres: ['Alfaia Marcante', 'Caixa', 'Gonguê'],
      votes: {
        demo_membre_yann: { choice: 'dispo', pupitre: 'Alfaia Marcante' },
        demo_user_gurvan: { choice: 'dispo', pupitre: 'Alfaia Marcante' },
        demo_user_anais: { choice: 'indispo', pupitre: 'Caixa' },
        demo_user_soig: { choice: 'dispo', pupitre: 'Gonguê' },
        demo_user_youenn: { choice: 'dispo', pupitre: 'Gonguê' }
      },
      inscriptions: []
    },
    {
      id: 'demo_event_ca_01',
      groupId: DEMO_GROUP_ID,
      type: 'reunion',
      titre: "Conseil d'Administration — Bilan Mi-Saison",
      dateDebut: getRelativeIsoDateTime(-4, '19:00:00'),
      date: getRelativeIsoDateTime(-4, '19:00:00'),
      lieu: 'Maison des Associations, Locoal-Mendon',
      status: 'confirme',
      compteRenduStatus: 'attente_relecture',
      compteRenduValidators: ['demo_mestre_nachuva', 'demo_tresoriere_gaelle', 'demo_user_rozenn'],
      compteRenduApprovals: { demo_user_rozenn: 'approved' },
      inscriptions: [
        { userId: 'demo_mestre_nachuva', userName: 'Mestre da Ria', status: 'present' },
        { userId: 'demo_tresoriere_gaelle', userName: 'Gaëlle-Dandara Le Gall', status: 'present' },
        { userId: 'demo_user_rozenn', userName: 'Rozenn Le Guen', status: 'present' }
      ]
    },
    {
      id: 'demo_event_ag_01',
      groupId: DEMO_GROUP_ID,
      type: 'reunion',
      titre: 'Assemblée Générale Annuelle — Saison 2026',
      dateDebut: getRelativeIsoDateTime(-35, '18:30:00'),
      date: getRelativeIsoDateTime(-35, '18:30:00'),
      lieu: 'Salle Emeraude, Locoal-Mendon',
      status: 'confirme',
      compteRenduStatus: 'valide',
      inscriptions: [
        { userId: 'demo_mestre_nachuva', userName: 'Mestre da Ria', status: 'present' },
        { userId: 'demo_tresoriere_gaelle', userName: 'Gaëlle-Dandara Le Gall', status: 'present' },
        { userId: 'demo_membre_yann', userName: 'Yann-Bento Guégan', status: 'present' }
      ]
    }
  ];

  const commissions = [
    {
      id: 'demo_com_logistique_ria',
      _scopeKey: 'events/demo_event_fete_maritime/commissions',
      eventId: 'demo_event_fete_maritime',
      groupId: DEMO_GROUP_ID,
      name: 'Logistique & Remorque',
      referentId: 'demo_membre_yann',
      memberIds: ['demo_membre_yann', 'demo_user_malo'],
      tasks: [{ id: 't1', label: 'Vérifier sangles & bâches anti-pluie', done: true }]
    },
    {
      id: 'demo_com_costumes_ria',
      _scopeKey: 'events/demo_event_fete_maritime/commissions',
      eventId: 'demo_event_fete_maritime',
      groupId: DEMO_GROUP_ID,
      name: 'Costumerie & Habillage',
      referentId: 'demo_tresoriere_gaelle',
      memberIds: ['demo_tresoriere_gaelle', 'demo_user_solene'],
      tasks: [{ id: 't2', label: 'Préparer les 12 ceintures Cordel', done: false }]
    }
  ];

  return { pollAndReunionEvents, commissions };
}
