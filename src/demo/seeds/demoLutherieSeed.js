/**
 * Sous-module Seed Démo : Pôle Lutherie (`instrument_models`, `inventory_parts`,
 * `inventory_projects`, `inventory_supplies` et `workshop_tools`).
 */

import { DEMO_GROUP_ID } from './demoSeedHelpers.js';

export function buildDemoLutherieSeed() {
  const instrumentModels = [
    {
      id: 'demo_model_alfaia_20',
      groupId: DEMO_GROUP_ID,
      nom: 'Alfaia Macaíba 20" Traditionnelle',
      type: 'Alfaia',
      diameterInches: 20,
      lutherieSpec: { diameterInches: 20, lugCount: 8, tensionSystem: 'rope', membraneKind: 'natural' },
      notes: 'Fût bois contreplaqué cintré + cordage chanvre 6mm.'
    },
    {
      id: 'demo_model_caixa_14',
      groupId: DEMO_GROUP_ID,
      nom: 'Caixa de Guerra 14" Inox',
      type: 'Caixa',
      diameterInches: 14,
      lutherieSpec: { diameterInches: 14, lugCount: 6, tensionSystem: 'single_rod', membraneKind: 'synthetic' },
      notes: 'Timbre double brin sur peau supérieure.'
    }
  ];

  const inventoryParts = [
    { id: 'demo_part_1', groupId: DEMO_GROUP_ID, nom: 'Fût Alfaia 20" verni', categorie: 'Fût', quantite: 2, modelId: 'demo_model_alfaia_20' },
    { id: 'demo_part_2', groupId: DEMO_GROUP_ID, nom: 'Cercle bois cintré 20"', categorie: 'Cerclage', quantite: 4, modelId: 'demo_model_alfaia_20' },
    { id: 'demo_part_3', groupId: DEMO_GROUP_ID, nom: 'Peau de chèvre naturelle 22"', categorie: 'Peau', quantite: 5, modelId: 'demo_model_alfaia_20' },
    { id: 'demo_part_4', groupId: DEMO_GROUP_ID, nom: 'Cordage drisse marine 6mm (m)', categorie: 'Cordage', quantite: 45, modelId: 'demo_model_alfaia_20' },
    { id: 'demo_part_5', groupId: DEMO_GROUP_ID, nom: 'Timbre acier 14" (brin double)', categorie: 'Timbre', quantite: 3, modelId: 'demo_model_caixa_14' },
    { id: 'demo_part_6', groupId: DEMO_GROUP_ID, nom: 'Passant cuir de tension (macaquinho)', categorie: 'Quincaillerie', quantite: 24, modelId: 'demo_model_alfaia_20' }
  ];

  const inventoryProjects = [
    {
      id: 'demo_proj_alfaia_07',
      groupId: DEMO_GROUP_ID,
      nom: 'Assemblage Alfaia 20" #07 — Série Ria',
      modelId: 'demo_model_alfaia_20',
      statut: 'en_cours',
      progression: 75,
      responsableId: 'demo_user_malo',
      etapes: [
        { id: 'e1', label: 'Ponçage & vernis marin du fût', done: true },
        { id: 'e2', label: 'Cintrage & perçage des cercles', done: true },
        { id: 'e3', label: 'Pose des peaux & laçage cordage', done: true },
        { id: 'e4', label: 'Tension finale & accordage 440 Hz', done: false }
      ]
    }
  ];

  const inventorySupplies = [
    { id: 'demo_sup_baq_alfaia', groupId: DEMO_GROUP_ID, nom: 'Paire de mailloches Alfaia (hêtre)', domaine: 'lutherie', quantiteStock: 14, seuilAlerte: 4, prixUnitaire: 12 },
    { id: 'demo_sup_baq_caixa', groupId: DEMO_GROUP_ID, nom: 'Paire de baguettes Caixa 5B', domaine: 'lutherie', quantiteStock: 10, seuilAlerte: 3, prixUnitaire: 9 },
    { id: 'demo_sup_sangle_nylon', groupId: DEMO_GROUP_ID, nom: 'Sangle épaule renforcée 2 mousquetons', domaine: 'lutherie', quantiteStock: 12, seuilAlerte: 4, prixUnitaire: 14 },
    { id: 'demo_sup_tissu_ocre', groupId: DEMO_GROUP_ID, nom: 'Rouleau coton imprimé Cordel Ocre (m)', domaine: 'costumerie', quantiteStock: 18, seuilAlerte: 5, prixUnitaire: 8.5 },
    { id: 'demo_sup_ruban_vert', groupId: DEMO_GROUP_ID, nom: 'Bobine ruban satin vert forêt (m)', domaine: 'costumerie', quantiteStock: 30, seuilAlerte: 10, prixUnitaire: 1.5 }
  ];

  const workshopTools = [
    { id: 'demo_tool_1', groupId: DEMO_GROUP_ID, nom: 'Perceuse-visseuse sans fil 18V', domaine: 'lutherie', etat: 'Bon', localisation: 'Atelier Hangar' },
    { id: 'demo_tool_2', groupId: DEMO_GROUP_ID, nom: 'Clé de serrage & jeu de serre-joints', domaine: 'lutherie', etat: 'Bon', localisation: 'Atelier Hangar' },
    { id: 'demo_tool_3', groupId: DEMO_GROUP_ID, nom: 'Machine à coudre industrielle Juki', domaine: 'costumerie', etat: 'Neuf', localisation: 'Atelier Costumerie' }
  ];

  return {
    instrument_models: instrumentModels,
    inventory_parts: inventoryParts,
    inventory_projects: inventoryProjects,
    inventory_supplies: inventorySupplies,
    workshop_tools: workshopTools
  };
}
