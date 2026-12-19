/**
 * Données de démonstration du Pôle Diffusion (pipeline `gigs_pipeline` + carnet CRM `contacts_diffusion`).
 */

import { buildDemoParcoursData } from './demoParcoursData.js';
import {
  DEMO_DIFFUSION_BREVO_SUMMARY,
  buildDemoDiffusionExtraContacts
} from './demoDiffusionContactsExtra.js';
import { DEMO_CONTACT_HISTORY_ENRICHMENTS } from './demoDiffusionHistoryEnrichments.js';

export { DEMO_DIFFUSION_BREVO_SUMMARY };

export function buildDemoDiffusionData(demoGroupId) {
  const gigsPipeline = [
    {
      id: 'demo_gig_festival_ria',
      groupId: demoGroupId,
      eventName: "Festival des Musiques de la Ria",
      organizer: "Mairie de Locoal-Mendon",
      contactId: 'demo_contact_mairie_locoal',
      contactEmail: 'culture@locoal-mendon.bzh',
      contactPhone: '02 97 24 00 10',
      date: '2026-07-18',
      location: "Cale de Pen Mané, Locoal-Mendon",
      amount: 1450,
      heureArrivee: '15:30',
      heureBalances: '16:30',
      heurePassage: '18:00',
      notes: "Déambulation 45 min suivie d'un set scénique de 40 min. Loges et repas prévus pour 18 artistes.",
      nextRelanceDate: '2026-06-15',
      status: '4_contrat_envoye',
      source: 'interne',
      exchangeHistory: [
        {
          type: 'devis',
          date: '2026-05-10T10:00:00.000Z',
          description: 'Devis DEV-2026-0001 transmis par e-mail (1 450,00 €)'
        },
        {
          type: 'contrat',
          date: '2026-05-24T14:30:00.000Z',
          description: 'Contrat de cession expédié à culture@locoal-mendon.bzh'
        }
      ]
    },
    {
      id: 'demo_gig_fete_port',
      groupId: demoGroupId,
      eventName: "Soirée d'Ouverture — Fête du Port",
      organizer: "Comité des Fêtes d'Étel",
      contactId: 'demo_contact_comite_etel',
      contactEmail: 'programmation@fete-etel.fr',
      contactPhone: '06 11 22 33 44',
      date: '2026-08-08',
      location: "Quai Surcouf, Étel",
      amount: 950,
      heureArrivee: '18:00',
      heureBalances: '',
      heurePassage: '19:30',
      notes: "Demande reçue via la vitrine publique. Devis envoyé, attente de retour du comité.",
      nextRelanceDate: '2026-06-20',
      status: '3_devis',
      source: 'public_showcase',
      exchangeHistory: []
    },
    {
      id: 'demo_gig_atelier_lycee',
      groupId: demoGroupId,
      eventName: "Journée Culturelle & Atelier Découverte",
      organizer: "Maison des Jeunes d'Auray",
      contactId: 'demo_contact_mjc_auray',
      contactEmail: 'coordination@mjc-auray.org',
      contactPhone: '02 97 56 42 18',
      date: '2026-09-12',
      location: "Espace Athéna, Auray",
      amount: 600,
      heureArrivee: '13:30',
      heureBalances: '',
      heurePassage: '14:00',
      notes: "Premier contact entrant : deux ateliers d'initiation de 1h30 + restitution publique.",
      nextRelanceDate: '2026-06-10',
      status: '1_demande',
      source: 'public_showcase',
      exchangeHistory: []
    }
  ];

  const contactsDiffusion = [
    {
      id: 'demo_contact_mairie_locoal',
      groupId: demoGroupId,
      nom_structure: "Mairie de Locoal-Mendon",
      nom_contact: "Claire Le Goff (Service Culturel)",
      email: 'culture@locoal-mendon.bzh',
      telephone: '02 97 24 00 10',
      type: 'Mairie',
      notes: "Partenaire historique pour la Fête de la Ria et les événements estivaux.",
      date_dernier_contact: '2026-05-24',
      date_prochaine_relance: '2026-06-15',
      relation_directe: true,
      statut_prospection: 'contact_1',
      mois_cible: '06',
      ne_pas_relancer: false,
      ...DEMO_CONTACT_HISTORY_ENRICHMENTS.demo_contact_mairie_locoal
    },
    {
      id: 'demo_contact_comite_etel',
      groupId: demoGroupId,
      nom_structure: "Comité des Fêtes d'Étel",
      nom_contact: "Marc Kervern",
      email: 'programmation@fete-etel.fr',
      telephone: '06 11 22 33 44',
      type: 'Festival',
      notes: "Intéressé par un format déambulation sur les quais + final devant la criée.",
      date_dernier_contact: '2026-05-18',
      date_prochaine_relance: '2026-06-20',
      relation_directe: true,
      statut_prospection: 'relance_2',
      mois_cible: '07',
      ne_pas_relancer: false,
      ...DEMO_CONTACT_HISTORY_ENRICHMENTS.demo_contact_comite_etel
    },
    {
      id: 'demo_contact_mjc_auray',
      groupId: demoGroupId,
      nom_structure: "Maison des Jeunes d'Auray",
      nom_contact: "Nadia Benali",
      email: 'coordination@mjc-auray.org',
      telephone: '02 97 56 42 18',
      type: 'Salle',
      notes: "Programmation d'ateliers pédagogiques et sorties scolaires de rentrée.",
      date_dernier_contact: '2026-05-28',
      date_prochaine_relance: '2026-06-10',
      relation_directe: false,
      statut_prospection: 'non_contacte',
      mois_cible: '09',
      ne_pas_relancer: false,
      envoi_programme_date: '2027-01-12T09:30',
      envoi_programme_statut: 'programme_brevo',
      envoi_programme_campagne_id: '9901',
      envoi_programme_modele: 'contact_1',
      envoi_programme_lot: '2027-01-lot-1'
    },
    {
      id: 'demo_contact_mairie_vannes_mai',
      groupId: demoGroupId,
      nom_structure: "Mairie de Vannes — Service Festivités",
      nom_contact: "Lucie Le Bris",
      email: 'festivites@mairie-vannes-demo.fr',
      telephone: '02 97 01 60 00',
      type: 'Mairie',
      notes: "Appel à propositions d'été ouvert chaque année au mois de mai.",
      date_dernier_contact: '',
      date_prochaine_relance: '',
      relation_directe: true,
      statut_prospection: 'non_contacte',
      mois_cible: '05',
      ne_pas_relancer: false
    },
    {
      id: 'demo_contact_festival_baie_mai',
      groupId: demoGroupId,
      nom_structure: "Festival de la Baie de Quiberon",
      nom_contact: "Yannick Guégan",
      email: 'prog@festival-baie-demo.org',
      telephone: '02 97 50 14 20',
      type: 'Festival',
      notes: "Programmation de printemps bouclée en mai.",
      date_dernier_contact: '',
      date_prochaine_relance: '',
      relation_directe: false,
      statut_prospection: 'non_contacte',
      mois_cible: '05',
      ne_pas_relancer: false
    },
    {
      id: 'demo_contact_festival_carnac',
      groupId: demoGroupId,
      nom_structure: "Festival des Rives de Carnac",
      nom_contact: "Julien Moreau",
      email: 'prog@rives-carnac.org',
      telephone: '02 97 52 00 88',
      type: 'Festival',
      notes: "Budget bouclé pour cette année, intéressé pour la programmation N+1.",
      date_dernier_contact: '2026-05-12',
      date_prochaine_relance: '',
      relation_directe: true,
      statut_prospection: 'interesse_n1',
      mois_cible: '12',
      ne_pas_relancer: false
    },
    {
      id: 'demo_contact_stop_plouhinec',
      groupId: demoGroupId,
      nom_structure: "Salle Municipale de Plouhinec",
      nom_contact: "",
      email: 'salle@plouhinec-exemple.fr',
      telephone: '02 97 85 00 00',
      type: 'Salle',
      notes: "A demandé de ne plus recevoir de relances de prospection.",
      date_dernier_contact: '2026-04-02',
      date_prochaine_relance: '',
      relation_directe: false,
      statut_prospection: 'relance_2',
      mois_cible: '',
      ne_pas_relancer: true,
      brevo_raison_blocage: 'manual'
    },
    ...buildDemoDiffusionExtraContacts(demoGroupId)
  ];

  return {
    gigsPipeline,
    contactsDiffusion,
    diffusionBrevoSummary: { ...DEMO_DIFFUSION_BREVO_SUMMARY },
    parcours: buildDemoParcoursData(demoGroupId)
  };
}
