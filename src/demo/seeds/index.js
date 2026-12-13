/**
 * Assembleur central du jeu de données Démo « Maracatu Na Chuva » (12 Pôles complets).
 * Regroupe les sous-modules thématiques (`<= 145` lignes utiles chacun) et maintient
 * les alias de collections attendus par tous les hooks et adaptateurs.
 */

import { DEMO_GROUP_ID, createDemoTimestamp } from './demoSeedHelpers.js';
import { buildDemoAssociationSeed } from './demoAssociationSeed.js';
import { buildDemoUsersSeed } from './demoUsersSeed.js';
import { buildDemoEventsSeed } from './demoEventsSeed.js';
import { buildDemoVaralSeed } from './demoVaralSeed.js';
import { buildDemoPedagogySeed } from './demoPedagogySeed.js';
import { buildDemoLogisticsSeed } from './demoLogisticsSeed.js';
import { buildDemoWardrobeSeed } from './demoWardrobeSeed.js';
import { buildDemoTreasurySeed } from './demoTreasurySeed.js';
import { buildDemoCommsSeed } from './demoCommsSeed.js';
import { buildDemoDiffusionData } from '../../data/demoDiffusionData.js';

export { DEMO_GROUP_ID, createDemoTimestamp };

/** Construit l'état complet du bac à sable Démo sur l'ensemble des 12 pôles. */
export function buildCompleteDemoSeed() {
  const { events, commissions } = buildDemoEventsSeed();
  const documents = buildDemoVaralSeed();
  const pedagogy = buildDemoPedagogySeed();
  const logistics = buildDemoLogisticsSeed();
  const wardrobe = buildDemoWardrobeSeed();
  const treasury = buildDemoTreasurySeed();
  const comms = buildDemoCommsSeed();
  const diffusion = buildDemoDiffusionData(DEMO_GROUP_ID);

  return {
    associations: buildDemoAssociationSeed(),
    users: buildDemoUsersSeed(),
    events,
    commissions,
    documents,
    varal: documents,
    repertoire: pedagogy.repertoire,
    trainings: pedagogy.trainings,
    mestre_signals: pedagogy.mestre_signals,
    parcours: pedagogy.parcours,
    aisance: pedagogy.aisance,
    inventory: logistics.inventory,
    instrument_models: logistics.instrument_models,
    inventory_parts: logistics.inventory_parts,
    inventory_projects: logistics.inventory_projects,
    inventory_supplies: logistics.inventory_supplies,
    workshop_tools: logistics.workshop_tools,
    collective_kits: logistics.collective_kits,
    campaigns: logistics.campaigns,
    campaignRequests: logistics.campaignRequests,
    costumes: wardrobe.costumes,
    wardrobeInventory: wardrobe.wardrobeInventory,
    coutureProjects: wardrobe.coutureProjects,
    workshops: wardrobe.workshops,
    transactions: treasury.transactions,
    treasury: treasury.transactions,
    expense_claims: treasury.expense_claims,
    forum_channels: comms.forum_channels,
    forum: comms.forum,
    polls: comms.polls,
    conversations: comms.conversations,
    conversation_messages: comms.conversation_messages,
    private_messages: comms.private_messages,
    in_app_notifications: comms.in_app_notifications,
    notifications: comms.notifications,
    automation_rules: comms.automation_rules,
    gigs_pipeline: diffusion.gigsPipeline,
    contacts_diffusion: diffusion.contactsDiffusion
  };
}

export const INITIAL_DEMO_DATA = buildCompleteDemoSeed();
