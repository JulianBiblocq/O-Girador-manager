/**
 * Complément de données de démonstration Diffusion CRM (`v1.8.9`) :
 * - 1 fiche désinscrite Brevo (`unsubscribed`), 1 fiche rebond dur (`hard_bounce`),
 * - 2 fiches éligibles dans « Relances prêtes » (`contact_1` + date échue, hors pipeline),
 * - Synthèse `diffusionBrevoSummary` de démonstration.
 */

export const DEMO_DIFFUSION_BREVO_SUMMARY = Object.freeze({
  lastSyncAt: '2026-12-19T06:30:00.000Z',
  campaignsCount: 4,
  totalSent: 120,
  totalDelivered: 116,
  totalUniqueOpens: 54,
  totalUniqueClicks: 19,
  totalHardBounces: 2,
  totalSoftBounces: 2,
  totalUnsubscribes: 1,
  totalSpam: 0,
  totalAutoBlocked: 2,
  lastError: ''
});

/** Retourne les contacts Démo complémentaires (blocages Brevo + file Relances prêtes). */
export function buildDemoDiffusionExtraContacts(demoGroupId) {
  return [
    {
      id: 'demo_contact_relance_prete_lorient',
      groupId: demoGroupId,
      nom_structure: 'Festival Interceltique — Scène Off',
      nom_contact: 'Erwan Le Gall',
      email: 'off@festival-lorient-demo.bzh',
      telephone: '02 97 21 00 42',
      type: 'Festival',
      notes: '1er contact envoyé le mois dernier, aucune réponse reçue : prêt pour relance.',
      date_dernier_contact: '2026-11-10',
      date_prochaine_relance: '2026-12-08',
      relation_directe: true,
      statut_prospection: 'contact_1',
      mois_cible: '12',
      ne_pas_relancer: false,
      relance_delai_jours: 20,
      relance_mode_jours: 'business',
      relance_template_id: '102',
      envoi_programme_statut: 'envoye',
      envoi_programme_promu_id: '9801',
      brevo_dernier_statut_envoi: 'opened',
      brevo_raison_blocage: ''
    },
    {
      id: 'demo_contact_relance_prete_hennebont',
      groupId: demoGroupId,
      nom_structure: "Mairie d'Hennebont — Service Animation",
      nom_contact: 'Sophie Mahé',
      email: 'animation@mairie-hennebont-demo.fr',
      telephone: '02 97 36 00 18',
      type: 'Mairie',
      notes: 'Proposition transmise pour la fête estivale du Blavet : relance arrivée à échéance.',
      date_dernier_contact: '2026-11-12',
      date_prochaine_relance: '2026-12-10',
      relation_directe: false,
      statut_prospection: 'contact_1',
      mois_cible: '12',
      ne_pas_relancer: false,
      relance_delai_jours: 20,
      relance_mode_jours: 'business',
      relance_template_id: '102',
      envoi_programme_statut: 'envoye',
      envoi_programme_promu_id: '9802',
      brevo_dernier_statut_envoi: 'delivered',
      brevo_raison_blocage: ''
    },
    {
      id: 'demo_contact_unsubscribed_quimper',
      groupId: demoGroupId,
      nom_structure: 'Centre Culturel de Quimper',
      nom_contact: 'Hélène Caroff',
      email: 'prog@centre-quimper-demo.fr',
      telephone: '02 98 95 00 11',
      type: 'Salle',
      notes: 'Désinscription automatique synchronisée depuis Brevo.',
      date_dernier_contact: '2026-10-15',
      date_prochaine_relance: '',
      relation_directe: false,
      statut_prospection: 'contact_1',
      mois_cible: '',
      ne_pas_relancer: true,
      brevo_dernier_statut_envoi: 'unsubscribed',
      brevo_raison_blocage: 'unsubscribed'
    },
    {
      id: 'demo_contact_bounce_pontivy',
      groupId: demoGroupId,
      nom_structure: 'Comité Culturel de Pontivy',
      nom_contact: 'Direction Événements',
      email: 'ancien-contact@pontivy-invalide-demo.fr',
      telephone: '02 97 25 00 99',
      type: 'Autre',
      notes: 'Adresse e-mail rejetée définitivement (rebond dur détecté par Brevo).',
      date_dernier_contact: '2026-10-20',
      date_prochaine_relance: '',
      relation_directe: false,
      statut_prospection: 'contact_1',
      mois_cible: '',
      ne_pas_relancer: true,
      brevo_dernier_statut_envoi: 'hard_bounce',
      brevo_raison_blocage: 'hard_bounce'
    }
  ];
}
