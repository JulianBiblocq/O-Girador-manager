/**
 * Seed Démo : Pôle Logistique (`inventory`, `collective_kits`, `campaigns`, `campaignRequests`)
 * assemblé avec le sous-module Lutherie (`demoLutherieSeed.js`).
 */

import { DEMO_GROUP_ID } from './demoSeedHelpers.js';
import { buildDemoLutherieSeed } from './demoLutherieSeed.js';

export function buildDemoLogisticsSeed() {
  const inventory = [
    {
      id: 'demo_inv_alfaia_yann',
      groupId: DEMO_GROUP_ID,
      nom: 'Alfaia 22" — Mor Braz #01',
      type: 'Alfaia',
      modelId: 'demo_model_alfaia_20',
      lutherieSpec: { diameterInches: 22, lugCount: 8, tensionSystem: 'rope', membraneKind: 'natural' },
      proprietaire: 'Association',
      localisationPhysique: 'demo_membre_yann',
      etat: 'Bon',
      status: 'Emprunté',
      borrowedBy: 'demo_membre_yann',
      assignations: ['demo_membre_yann'],
      regimeAttribution: 'pret_domicile',
      cautionMontant: 150,
      cautionStatut: 'recue',
      kitChecklist: ['demo_sup_baq_alfaia', 'demo_sup_sangle_nylon']
    },
    {
      id: 'demo_inv_alfaia_local',
      groupId: DEMO_GROUP_ID,
      nom: 'Alfaia 20" — Isthme #02',
      type: 'Alfaia',
      modelId: 'demo_model_alfaia_20',
      lutherieSpec: { diameterInches: 20, lugCount: 8, tensionSystem: 'rope', membraneKind: 'natural' },
      proprietaire: 'Association',
      localisationPhysique: 'Local',
      etat: 'Neuf',
      status: 'En stock',
      borrowedBy: null,
      assignations: ['demo_user_gurvan'],
      regimeAttribution: 'stock_local',
      kitChecklist: ['demo_sup_baq_alfaia']
    },
    {
      id: 'demo_inv_alfaia_rep',
      groupId: DEMO_GROUP_ID,
      nom: 'Alfaia 18" — Saint-Cado #03',
      type: 'Alfaia',
      modelId: 'demo_model_alfaia_20',
      lutherieSpec: { diameterInches: 18, lugCount: 6, tensionSystem: 'leather_rings', membraneKind: 'natural' },
      proprietaire: 'Association',
      localisationPhysique: 'Local',
      etat: 'À réparer',
      status: 'En réparation',
      borrowedBy: null,
      assignations: ['demo_user_ronan'],
      notesMaintenance: 'Peau de frappe fendue à remplacer lors du prochain atelier.'
    },
    {
      id: 'demo_inv_caixa_1',
      groupId: DEMO_GROUP_ID,
      nom: 'Caixa 14" — Timbre Inox #01',
      type: 'Caixa',
      modelId: 'demo_model_caixa_14',
      lutherieSpec: { diameterInches: 14, lugCount: 6, tensionSystem: 'single_rod', membraneKind: 'synthetic' },
      proprietaire: 'Association',
      localisationPhysique: 'Local',
      etat: 'Bon',
      status: 'En stock',
      borrowedBy: null,
      assignations: ['demo_user_rozenn', 'demo_membre_yann'],
      kitChecklist: ['demo_sup_baq_caixa', 'demo_sup_sangle_nylon']
    },
    {
      id: 'demo_inv_tarol_1',
      groupId: DEMO_GROUP_ID,
      nom: 'Tarol 12" — Piccolo #01',
      type: 'Tarol',
      lutherieSpec: { diameterInches: 12, lugCount: 6, tensionSystem: 'single_rod', membraneKind: 'synthetic' },
      proprietaire: 'Association',
      localisationPhysique: 'Local',
      etat: 'Bon',
      status: 'En stock',
      borrowedBy: null,
      assignations: ['demo_user_rozenn'],
      kitChecklist: ['demo_sup_baq_caixa']
    },
    {
      id: 'demo_inv_gongue_1',
      groupId: DEMO_GROUP_ID,
      nom: 'Gonguê Double Cloche — Ria #01',
      type: 'Gonguê',
      lutherieSpec: { tensionSystem: 'metal' },
      proprietaire: 'Association',
      localisationPhysique: 'demo_user_soig',
      etat: 'Bon',
      status: 'Emprunté',
      borrowedBy: 'demo_user_soig',
      assignations: ['demo_user_soig']
    },
    {
      id: 'demo_inv_agbe_1',
      groupId: DEMO_GROUP_ID,
      nom: 'Agbê Calebasse — Perles Ocre #01',
      type: 'Agbê',
      lutherieSpec: { tensionSystem: 'gourd', isTunable: false },
      proprietaire: 'Association',
      localisationPhysique: 'Local',
      etat: 'Neuf',
      status: 'En stock',
      borrowedBy: null,
      assignations: ['demo_user_nolwenn']
    }
  ];

  const collectiveKits = [
    { id: 'demo_kit_regie_1', groupId: DEMO_GROUP_ID, nom: 'Mallette Régie & Accordage Scène', contenu: ['Clés de tension', 'Peaux de secours 14"', 'Cordage 10m', 'Ruban gaffer'], statut: 'complet' },
    { id: 'demo_kit_secours_2', groupId: DEMO_GROUP_ID, nom: 'Trousse Premiers Secours & Bouchons', contenu: ['Bouchons anti-bruit x30', 'Pansements doigts', 'Eau & gobelets'], statut: 'complet' }
  ];

  const campaigns = [
    {
      id: 'demo_camp_rentree',
      groupId: DEMO_GROUP_ID,
      titre: 'Commande Groupée — Baguettes, Mailloches & T-shirts Na Chuva',
      status: 'open',
      dateCreation: '2026-11-01T10:00:00.000Z',
      dateCloture: '2026-12-30',
      catalogue: [
        { id: 'art_mailloches', nom: 'Paire Mailloches Alfaia', prix: 12 },
        { id: 'art_tshirt', nom: 'T-shirt Sérigraphié Na Chuva', prix: 18 }
      ]
    }
  ];

  const campaignRequests = [
    {
      id: 'demo_req_yann_1',
      groupId: DEMO_GROUP_ID,
      campaignId: 'demo_camp_rentree',
      userId: 'demo_membre_yann',
      userName: 'Yann-Bento Guégan',
      article: 'T-shirt Sérigraphié Na Chuva (Taille L) + Mailloches Alfaia',
      quantite: 2,
      montantFacture: 30,
      status: 'validated',
      statutPaiement: 'en_attente'
    }
  ];

  return {
    inventory,
    collective_kits: collectiveKits,
    campaigns,
    campaignRequests,
    ...buildDemoLutherieSeed()
  };
}
