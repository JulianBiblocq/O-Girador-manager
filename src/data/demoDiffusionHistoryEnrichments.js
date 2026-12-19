/**
 * Enrichissements d'historique relationnel, multi-interlocuteurs datés et mémoire
 * tarifaire pour les fiches de démonstration du carnet CRM Diffusion.
 */

export const DEMO_CONTACT_HISTORY_ENRICHMENTS = Object.freeze({
  demo_contact_mairie_locoal: {
    historique_relation: 'deja_joue',
    annees_historique: '2023, 2025',
    a_verifier: true,
    motif_verification: 'Changement de responsable événementiel annoncé fin 2025',
    interlocuteurs_historiques: [
      {
        id: 'demo_intl_locoal_2025',
        nom: 'Claire Le Goff',
        role: 'Service Culturel',
        email: 'culture@locoal-mendon.bzh',
        telephone: '02 97 24 00 10',
        annee: '2025',
        notes: 'Interlocutrice sur l’édition 2025.'
      },
      {
        id: 'demo_intl_locoal_2023',
        nom: 'Antoine Bernard',
        role: 'Direction Événements',
        email: 'a.bernard@locoal-mendon.bzh',
        telephone: '02 97 24 00 09',
        annee: '2023',
        notes: 'Ancien responsable programmation.'
      }
    ],
    prestations_historiques: [
      {
        id: 'demo_prest_locoal_2025',
        annee: '2025',
        evenement: 'Festival des Musiques de la Ria 2025',
        montant: 1450,
        devise: 'EUR',
        notes: 'Déambulation + set scénique.'
      },
      {
        id: 'demo_prest_locoal_2023',
        annee: '2023',
        evenement: 'Fête de la Ria 2023',
        montant: 1200,
        devise: 'EUR',
        notes: 'Deux passages déambulatoires.'
      }
    ],
    dernier_tarif_pratique: 1450
  },
  demo_contact_comite_etel: {
    historique_relation: 'deja_echange',
    annees_historique: '2025',
    a_verifier: false,
    motif_verification: '',
    interlocuteurs_historiques: [],
    prestations_historiques: [],
    dernier_tarif_pratique: null
  }
});
