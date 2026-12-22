/**
 * Service client centralisé du Lot 8.1 pour toutes les mutations RBAC
 * Porte-Voix (`forum_channels`), Varal (`documents`), Studio et Vitrine Admin
 * via la Cloud Function callable `manageCommsStudioVitrine`.
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';

/** Exécute une action sur la callable `manageCommsStudioVitrine` (invoker injectable en test). */
export async function callManageCommsStudioVitrine(payload, customInvoker = null) {
  if (typeof customInvoker === 'function') {
    const res = await customInvoker(payload);
    return res?.data !== undefined ? res.data : res;
  }
  const callable = httpsCallable(functions, 'manageCommsStudioVitrine');
  const res = await callable(payload);
  return res?.data || {};
}

// --- A. Salons Porte-Voix (`forum_channels`) ---

/** Crée ou met à jour un salon du Porte-Voix. */
export const saveForumChannel = ({ groupId, channelId = null, channelData }, invoker) =>
  callManageCommsStudioVitrine({ action: 'save_forum_channel', groupId, channelId, channelData }, invoker);

/** Réordonne atomiquement une liste de salons Porte-Voix (`[{ id, order }]`). */
export const reorderForumChannels = ({ groupId, items }, invoker) =>
  callManageCommsStudioVitrine({ action: 'reorder_forum_channels', groupId, items }, invoker);

/** Supprime un salon Porte-Voix, ses sous-salons et ses sujets associés. */
export const deleteForumChannel = ({ groupId, channelId }, invoker) =>
  callManageCommsStudioVitrine({ action: 'delete_forum_channel', groupId, channelId }, invoker);

// --- B. Varal (`documents` & configuration Varal) ---

/** Crée ou met à jour un document dans la collection `documents`. */
export const saveVaralDocument = ({ groupId, docId = null, docData }, invoker) =>
  callManageCommsStudioVitrine({ action: 'save_varal_document', groupId, docId, docData }, invoker);

/** Met à jour le statut d'affichage (`isHidden`, `isArchived`) d'un document Varal. */
export const updateVaralDocumentStatus = ({ groupId, docId, isHidden, isArchived }, invoker) =>
  callManageCommsStudioVitrine({
    action: 'update_varal_document_status',
    groupId,
    docId,
    isHidden: Boolean(isHidden),
    isArchived: Boolean(isArchived)
  }, invoker);

/** Réordonne un lot de documents Varal (`[{ id, order }]`). */
export const reorderVaralDocuments = ({ groupId, items }, invoker) =>
  callManageCommsStudioVitrine({ action: 'reorder_varal_documents', groupId, items }, invoker);

/** Supprime un document Varal (ou détache un album média événementiel lié). */
export const deleteVaralDocument = ({ groupId, docId = null, eventId = null, isEventMediaItem = false }, invoker) =>
  callManageCommsStudioVitrine({
    action: 'delete_varal_document',
    groupId,
    docId,
    eventId,
    isEventMediaItem: Boolean(isEventMediaItem)
  }, invoker);

/** Enregistre la liste des catégories/cordes du Varal sur `associations/{groupId}`. */
export const saveVaralCategories = ({ groupId, varalCategories }, invoker) =>
  callManageCommsStudioVitrine({ action: 'save_varal_categories', groupId, varalCategories }, invoker);

/** Épingle ou désépingle la Fiche de la semaine sur la corde Culture. */
export const toggleWeeklyCultureDoc = ({ groupId, pinnedWeeklyDocId }, invoker) =>
  callManageCommsStudioVitrine({ action: 'toggle_weekly_culture_doc', groupId, pinnedWeeklyDocId }, invoker);

// --- C. Studio & Vitrine Admin (`associations/{groupId}` en liste blanche) ---

/** Sauvegarde les champs Studio autorisés (lexique, tags, mentions, vidéo, comm' Brevo/SMTP). */
export const saveStudioSettings = ({ groupId, assocPatch = null, credentialsPatch = null }, invoker) =>
  callManageCommsStudioVitrine({ action: 'save_studio_settings', groupId, assocPatch, credentialsPatch }, invoker);

/** Sauvegarde les champs Vitrine Admin autorisés (`publicTheme`, SEO, domaines, branding public). */
export const saveVitrineSettings = ({ groupId, assocPatch, credentialsPatch = null }, invoker) =>
  callManageCommsStudioVitrine({ action: 'save_vitrine_settings', groupId, assocPatch, credentialsPatch }, invoker);

/** Résout une playlist YouTube côté serveur (clé privée -> repli flux RSS public sans clé). */
export const resolveYoutubePlaylistSettings = ({ groupId, playlistId, maxItems = 12 }, invoker) =>
  callManageCommsStudioVitrine({ action: 'resolve_youtube_playlist', groupId, playlistId, maxItems }, invoker);

// --- D. Circuit de validation pair-à-pair Studio Social ---

/** Enregistre la configuration du circuit de validation Studio (`reviewerTags`, salon, mode, délai). */
export const saveStudioValidationConfig = ({ groupId, studioValidationConfig }, invoker) =>
  callManageCommsStudioVitrine({ action: 'save_studio_validation_config', groupId, studioValidationConfig }, invoker);

/** Soumet ou met à jour sans doublon une proposition Studio Social dans le salon Porte-Voix dédié. */
export const submitStudioValidation = (payload, invoker) =>
  callManageCommsStudioVitrine({ action: 'submit_studio_validation', ...payload }, invoker);

/** Exécute une décision de revue (`approve`, `force_approve`, `request_retouche`). */
export const reviewStudioValidation = ({ groupId, threadId, decision, note = '' }, invoker) =>
  callManageCommsStudioVitrine({ action: 'review_studio_validation', groupId, threadId, decision, note }, invoker);

/** Déclenche l'auto-validation opportuniste d'une publication dont l'échéance est dépassée. */
export const autoValidateStudioPublication = ({ groupId, threadId }, invoker) =>
  callManageCommsStudioVitrine({ action: 'auto_validate_studio_publication', groupId, threadId }, invoker);

// --- E. Mégaphone (`announcements` & notifications) ---

/** Publie une annonce Mégaphone et distribue ses notifications côté serveur via RBAC. */
export const createAnnouncement = ({ groupId, announcementData, recipientIds = [] }, invoker) =>
  callManageCommsStudioVitrine({
    action: 'create_announcement',
    groupId,
    announcementData,
    recipientIds
  }, invoker);

/** Met à jour une annonce Mégaphone du groupe (édition ou épinglage). */
export const updateAnnouncement = ({ groupId, announcementId, updates }, invoker) =>
  callManageCommsStudioVitrine({
    action: 'update_announcement',
    groupId,
    announcementId,
    updates
  }, invoker);

/** Supprime une annonce Mégaphone du groupe côté serveur via RBAC. */
export const deleteAnnouncement = ({ groupId, announcementId }, invoker) =>
  callManageCommsStudioVitrine({
    action: 'delete_announcement',
    groupId,
    announcementId
  }, invoker);
