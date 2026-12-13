/**
 * Service client centralisé pour toutes les mutations sécurisées du Lot 6.1-B
 * (Costumerie : stock vestiaire, projets couture, modèles de costumes, tutoriels d'atelier,
 * fournitures/outils `costumerie`/`artisanat` et compteur adhérent `record_crafted_costume_piece`)
 * via la Cloud Function callable `manageWardrobeDomain` (et son simulateur Mode Démo).
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';

/** Exécute une action sur la callable `manageWardrobeDomain` (invoker injectable en test). */
export async function callManageWardrobeDomain(payload, customInvoker = null) {
  if (typeof customInvoker === 'function') {
    const res = await customInvoker(payload);
    return res?.data !== undefined ? res.data : res;
  }
  const callable = httpsCallable(functions, 'manageWardrobeDomain');
  const res = await callable(payload);
  return res?.data || {};
}

// --- A. Pièces physiques du vestiaire (`wardrobeInventory`) ---

/** Crée ou met à jour une pièce physique du stock vestiaire (`wardrobeInventory`). */
export const saveWardrobePiece = ({ groupId, pieceId = null, pieceData }, invoker) =>
  callManageWardrobeDomain({ action: 'save_wardrobe_piece', groupId, pieceId, pieceData }, invoker);

/** Supprime une pièce physique du stock vestiaire (`wardrobeInventory`). */
export const deleteWardrobePiece = ({ groupId, pieceId }, invoker) =>
  callManageWardrobeDomain({ action: 'delete_wardrobe_piece', groupId, pieceId }, invoker);

// --- B. Projets couture (`coutureProjects`) ---

/** Crée un projet couture (`coutureProjects`). */
export const createCoutureProject = ({ groupId, projectData }, invoker) =>
  callManageWardrobeDomain({ action: 'create_couture_project', groupId, projectData }, invoker);

/** Met à jour un projet couture (`coutureProjects`). */
export const updateCoutureProject = ({ groupId, projectId, updates }, invoker) =>
  callManageWardrobeDomain({ action: 'update_couture_project', groupId, projectId, updates }, invoker);

/** Supprime un projet couture (`coutureProjects`). */
export const deleteCoutureProject = ({ groupId, projectId }, invoker) =>
  callManageWardrobeDomain({ action: 'delete_couture_project', groupId, projectId }, invoker);

// --- C. Modèles de costumes (`costumes`) ---

/** Crée un modèle de costume (`costumes`). */
export const createCostumeModel = ({ groupId, costumeData }, invoker) =>
  callManageWardrobeDomain({ action: 'create_costume_model', groupId, costumeData }, invoker);

/** Met à jour un modèle de costume (`costumes`). */
export const updateCostumeModel = ({ groupId, costumeId, updates }, invoker) =>
  callManageWardrobeDomain({ action: 'update_costume_model', groupId, costumeId, updates }, invoker);

/** Supprime un modèle de costume (`costumes`). */
export const deleteCostumeModel = ({ groupId, costumeId }, invoker) =>
  callManageWardrobeDomain({ action: 'delete_costume_model', groupId, costumeId }, invoker);

// --- D. Tutoriels d'atelier couture (`workshops`) ---

/** Crée un tutoriel d'atelier couture (`workshops`). */
export const createWorkshopTutorial = ({ groupId, workshopData }, invoker) =>
  callManageWardrobeDomain({ action: 'create_workshop', groupId, workshopData }, invoker);

/** Met à jour un tutoriel d'atelier couture (`workshops`). */
export const updateWorkshopTutorial = ({ groupId, workshopId, updates }, invoker) =>
  callManageWardrobeDomain({ action: 'update_workshop', groupId, workshopId, updates }, invoker);

/** Supprime un tutoriel d'atelier couture (`workshops`). */
export const deleteWorkshopTutorial = ({ groupId, workshopId }, invoker) =>
  callManageWardrobeDomain({ action: 'delete_workshop', groupId, workshopId }, invoker);

// --- E. Matières premières & Outillage cloisonnés `costumerie` / `artisanat` ---

/** Crée une fourniture Costumerie ou Artisanat (`inventory_supplies`). */
export const createWardrobeSupply = ({ groupId, supplyData }, invoker) =>
  callManageWardrobeDomain({ action: 'create_wardrobe_supply', groupId, supplyData }, invoker);

/** Met à jour une fourniture Costumerie ou Artisanat (`inventory_supplies`). */
export const updateWardrobeSupply = ({ groupId, supplyId, updates }, invoker) =>
  callManageWardrobeDomain({ action: 'update_wardrobe_supply', groupId, supplyId, updates }, invoker);

/** Supprime une fourniture Costumerie ou Artisanat (`inventory_supplies`). */
export const deleteWardrobeSupply = ({ groupId, supplyId }, invoker) =>
  callManageWardrobeDomain({ action: 'delete_wardrobe_supply', groupId, supplyId }, invoker);

/** Ajuste atomiquement le stock d'une fourniture Costumerie ou Artisanat. */
export const adjustWardrobeSupplyStock = ({ groupId, supplyId, amount }, invoker) =>
  callManageWardrobeDomain({ action: 'adjust_wardrobe_supply_stock', groupId, supplyId, amount }, invoker);

/** Crée un outil Costumerie ou Artisanat (`workshop_tools`). */
export const createWardrobeTool = ({ groupId, toolData }, invoker) =>
  callManageWardrobeDomain({ action: 'create_wardrobe_tool', groupId, toolData }, invoker);

/** Met à jour un outil Costumerie ou Artisanat (`workshop_tools`). */
export const updateWardrobeTool = ({ groupId, toolId, updates }, invoker) =>
  callManageWardrobeDomain({ action: 'update_wardrobe_tool', groupId, toolId, updates }, invoker);

/** Supprime un outil Costumerie ou Artisanat (`workshop_tools`). */
export const deleteWardrobeTool = ({ groupId, toolId }, invoker) =>
  callManageWardrobeDomain({ action: 'delete_wardrobe_tool', groupId, toolId }, invoker);

// --- F. Atelier collectif adhérent (`piecesConfectionneesCount`) ---

/** Met à jour ou incrémente uniquement `piecesConfectionneesCount` sur `users/{uid}`. */
export const recordCraftedCostumePiece = ({ groupId, targetUserId = null, count = null, delta = null }, invoker) =>
  callManageWardrobeDomain({ action: 'record_crafted_costume_piece', groupId, targetUserId, count, delta }, invoker);
