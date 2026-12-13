/**
 * Service client centralisé pour toutes les mutations sécurisées du Lot 6.1-A
 * (Logistique, Commandes groupées, Lutherie, Validation d'atelier & Actions Adhérent)
 * via la Cloud Function callable `manageLogisticsLutherie` (et son simulateur Mode Démo).
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';

/** Exécute une action sur la callable `manageLogisticsLutherie` (invoker injectable en test). */
export async function callManageLogisticsLutherie(payload, customInvoker = null) {
  if (typeof customInvoker === 'function') {
    const res = await customInvoker(payload);
    return res?.data !== undefined ? res.data : res;
  }
  const callable = httpsCallable(functions, 'manageLogisticsLutherie');
  const res = await callable(payload);
  return res?.data || {};
}

// --- A. Logistique (Parc, Kits pupitre & Mallettes collectives) ---

/** Crée ou met à jour un instrument du parc (avec delta optionnel sur consommables Lutherie). */
export const saveInventoryInstrument = ({ groupId, instrumentId = null, instrumentData, supplyDeltas = [] }, invoker) =>
  callManageLogisticsLutherie({ action: 'save_instrument', groupId, instrumentId, instrumentData, supplyDeltas }, invoker);

/** Met à jour des champs ciblés sur un instrument (prêt, retour, mouvement, assignation). */
export const updateInventoryInstrumentFields = ({ groupId, instrumentId, updates = {}, movementLogEntry = null, toggleAssignationUserId = null }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_instrument_fields', groupId, instrumentId, updates, movementLogEntry, toggleAssignationUserId }, invoker);

/** Supprime un instrument et restitue éventuellement les consommables de son kit. */
export const deleteInventoryInstrument = ({ groupId, instrumentId, supplyDeltas = [] }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_instrument', groupId, instrumentId, supplyDeltas }, invoker);

/** Enregistre la configuration `associations/{groupId}.logisticsKits`. */
export const updateAssociationLogisticsKits = ({ groupId, logisticsKits }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_logistics_kits', groupId, logisticsKits }, invoker);

/** Crée une mallette collective régie (`collective_kits`). */
export const addCollectiveKitRemote = ({ groupId, kitData }, invoker) =>
  callManageLogisticsLutherie({ action: 'add_collective_kit', groupId, kitData }, invoker);

/** Met à jour une mallette collective régie (`collective_kits`). */
export const updateCollectiveKitRemote = ({ groupId, kitId, updates }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_collective_kit', groupId, kitId, updates }, invoker);

/** Supprime une mallette collective régie (`collective_kits`). */
export const deleteCollectiveKitRemote = ({ groupId, kitId }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_collective_kit', groupId, kitId }, invoker);

// --- A2. Commandes groupées (`campaigns`, `campaignRequests`, `transactions`) ---

/** Crée une campagne de commandes groupées. */
export const createOrderCampaign = ({ groupId, campaignData }, invoker) =>
  callManageLogisticsLutherie({ action: 'create_campaign', groupId, campaignData }, invoker);

/** Met à jour une campagne (ex. catalogue d'articles). */
export const updateOrderCampaign = ({ groupId, campaignId, updates }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_campaign', groupId, campaignId, updates }, invoker);

/** Clôture une campagne de commandes groupées. */
export const closeOrderCampaign = ({ groupId, campaignId }, invoker) =>
  callManageLogisticsLutherie({ action: 'close_campaign', groupId, campaignId }, invoker);

/** Supprime une campagne et toutes ses demandes associées. */
export const deleteOrderCampaign = ({ groupId, campaignId }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_campaign', groupId, campaignId }, invoker);

/** Met à jour le statut ou les champs d'une demande nominative. */
export const updateOrderRequest = ({ groupId, requestId, updates }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_campaign_request', groupId, requestId, updates }, invoker);

/** Valide en lot plusieurs demandes nominatives d'une campagne. */
export const batchValidateOrderRequests = ({ groupId, requestIds }, invoker) =>
  callManageLogisticsLutherie({ action: 'batch_validate_campaign_requests', groupId, requestIds }, invoker);

/** Supprime une demande nominative de commande. */
export const deleteOrderRequest = ({ groupId, requestId }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_campaign_request', groupId, requestId }, invoker);

/** Réceptionne une commande avec réassort atomique d'une fourniture Lutherie. */
export const confirmOrderRestock = ({ groupId, requestId, supplyId, amount }, invoker) =>
  callManageLogisticsLutherie({ action: 'confirm_order_restock', groupId, requestId, supplyId, amount }, invoker);

/** Enregistre le montant facturé et le statut en attente de paiement d'une commande. */
export const notifyOrderPayment = ({ groupId, requestId, montantFacture, notifiedAt }, invoker) =>
  callManageLogisticsLutherie({ action: 'notify_order_payment', groupId, requestId, montantFacture, notifiedAt }, invoker);

/** Encaisse atomiquement une commande (`campaignRequests` + écriture `transactions`). */
export const markOrderRequestPaidRemote = ({ groupId, requestId, amountEur, article = '', userName = '', campaignId = null }, invoker) =>
  callManageLogisticsLutherie({ action: 'mark_order_paid', groupId, requestId, amountEur, article, userName, campaignId }, invoker);

// --- B. Lutherie (Projets, Pièces, Modèles, Fournitures, Outils & Validation) ---

/** Crée un projet d'atelier Lutherie. */
export const createInventoryProject = ({ groupId, projectData }, invoker) =>
  callManageLogisticsLutherie({ action: 'create_project', groupId, projectData }, invoker);

/** Met à jour un projet d'atelier Lutherie. */
export const updateInventoryProject = ({ groupId, projectId, updates }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_project', groupId, projectId, updates }, invoker);

/** Supprime un projet d'atelier Lutherie. */
export const deleteInventoryProject = ({ groupId, projectId }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_project', groupId, projectId }, invoker);

/** Exécute le baptême atomique d'un instrument issu d'un chantier Lutherie. */
export const baptizeProjectInstrument = ({ groupId, projectId, instrumentData, assignedPartsIds = [] }, invoker) =>
  callManageLogisticsLutherie({ action: 'baptize_project_instrument', groupId, projectId, instrumentData, assignedPartsIds }, invoker);

/** Crée ou modifie une pièce détachée unitaire (`inventory_parts`). */
export const saveInventoryPart = ({ groupId, partId = null, partData }, invoker) =>
  callManageLogisticsLutherie({ action: 'save_part', groupId, partId, partData }, invoker);

/** Crée un lot atomique de pièces détachées numérotées (`inventory_parts`). */
export const batchCreateInventoryParts = ({ groupId, parts }, invoker) =>
  callManageLogisticsLutherie({ action: 'batch_create_parts', groupId, parts }, invoker);

/** Scinde une pièce de quantité > 1 en unités indépendantes. */
export const splitInventoryPart = ({ groupId, partId, quantite, cleanBase, startNumber = 1 }, invoker) =>
  callManageLogisticsLutherie({ action: 'split_part', groupId, partId, quantite, cleanBase, startNumber }, invoker);

/** Supprime une pièce détachée (`inventory_parts`). */
export const deleteInventoryPart = ({ groupId, partId }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_part', groupId, partId }, invoker);

/** Met à jour l'état de workflow d'une pièce détachée (gestionnaire Lutherie). */
export const updateInventoryPartWorkflow = ({ groupId, partId, updates }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_part_workflow', groupId, partId, updates }, invoker);

/** Échange atomiquement une pièce défectueuse lors d'un diagnostic réparation. */
export const repairReplaceInstrumentPart = ({ groupId, instrumentId, oldPartId, replacementPartId }, invoker) =>
  callManageLogisticsLutherie({ action: 'repair_replace_part', groupId, instrumentId, oldPartId, replacementPartId }, invoker);

/** Valide ou demande une retouche sur une étape d'atelier (`canValidateWorkshopSteps`). */
export const validateWorkshopStep = ({ groupId, partId = null, projectId = null, partUpdates = null, projectUpdates = null }, invoker) =>
  callManageLogisticsLutherie({ action: 'validate_workshop_step', groupId, partId, projectId, partUpdates, projectUpdates }, invoker);

/** Crée, modifie, supprime, publie ou importe en lot un modèle d'instrument. */
export const createInstrumentModel = ({ groupId, modelData }, invoker) =>
  callManageLogisticsLutherie({ action: 'create_instrument_model', groupId, modelData }, invoker);
export const updateInstrumentModel = ({ groupId, modelId, updates }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_instrument_model', groupId, modelId, updates }, invoker);
export const deleteInstrumentModel = ({ groupId, modelId }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_instrument_model', groupId, modelId }, invoker);
export const toggleInstrumentModelPublic = ({ groupId, modelId }, invoker) =>
  callManageLogisticsLutherie({ action: 'toggle_model_public', groupId, modelId }, invoker);
export const importInstrumentModelBundle = ({ groupId, modelData, supplies = [], tools = [] }, invoker) =>
  callManageLogisticsLutherie({ action: 'import_model_bundle', groupId, modelData, supplies, tools }, invoker);

/** CRUD matières premières et outillage strictement cloisonnés `domaine: 'lutherie'`. */
export const createLutherieSupply = ({ groupId, supplyData }, invoker) =>
  callManageLogisticsLutherie({ action: 'create_supply', groupId, supplyData }, invoker);
export const updateLutherieSupply = ({ groupId, supplyId, updates }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_supply', groupId, supplyId, updates }, invoker);
export const deleteLutherieSupply = ({ groupId, supplyId }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_supply', groupId, supplyId }, invoker);
export const adjustLutherieSupplyStock = ({ groupId, supplyId, amount }, invoker) =>
  callManageLogisticsLutherie({ action: 'adjust_supply_stock', groupId, supplyId, amount }, invoker);
export const createLutherieTool = ({ groupId, toolData }, invoker) =>
  callManageLogisticsLutherie({ action: 'create_tool', groupId, toolData }, invoker);
export const updateLutherieTool = ({ groupId, toolId, updates }, invoker) =>
  callManageLogisticsLutherie({ action: 'update_tool', groupId, toolId, updates }, invoker);
export const deleteLutherieTool = ({ groupId, toolId }, invoker) =>
  callManageLogisticsLutherie({ action: 'delete_tool', groupId, toolId }, invoker);

// --- C. Actions Adhérent (tout membre actif éligible du même groupId) ---

/** Déclare un retour ou transfert d'instrument par un adhérent actif. */
export const declareMemberInstrumentMovement = ({ groupId, instrumentId, movementType, toUserId = null, note = '' }, invoker) =>
  callManageLogisticsLutherie({ action: 'declare_member_movement', groupId, instrumentId, movementType, toUserId, note }, invoker);

/** Signale une casse sur un instrument et/ou une pièce réelle `inventory_parts`. */
export const reportMemberMaterialDamage = ({ groupId, targetType, instrumentId = null, partId = null, partLabel = '', description = '', enqueueNotification = true }, invoker) =>
  callManageLogisticsLutherie({ action: 'report_member_damage', groupId, targetType, instrumentId, partId, partLabel, description, enqueueNotification }, invoker);

/** Soumet une étape d'atelier en `en_attente_controle` sans auto-validation. */
export const submitMemberWorkshopStep = ({ groupId, partId, projectId = null, slotId = null, note = '' }, invoker) =>
  callManageLogisticsLutherie({ action: 'submit_member_workshop_step', groupId, partId, projectId, slotId, note }, invoker);
