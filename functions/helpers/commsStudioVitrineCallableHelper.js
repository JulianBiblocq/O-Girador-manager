/**
 * Cloud Function callable `manageCommsStudioVitrine` (codebase `default`) — Lot 8.1 :
 * Orchestrateur serveur unique pour les mutations RBAC :
 * - Salons Porte-Voix (`forum_channels`)
 * - Varal (`documents`, catégories et épinglage Culture)
 * - Studio (`associations/{groupId}` champs Studio en liste blanche)
 * - Vitrine Admin (`associations/{groupId}` champs Vitrine en liste blanche)
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const {
  executeSaveForumChannel,
  executeReorderForumChannels,
  executeDeleteForumChannel,
  executeSaveVaralDocument,
  executeMutateVaralDocuments
} = require("./commsForumVaralActionsHelper");
const {
  executeSaveStudioSettings,
  executeSaveVitrineSettings
} = require("./studioVitrineSettingsActionsHelper");
const { executeResolveYoutubePlaylist } = require("./youtubePlaylistResolverHelper");
const {
  executeSaveStudioValidationConfig,
  executeSubmitStudioValidation,
  executeReviewStudioValidation
} = require("./studioValidationActionsHelper");
const {
  executeAutoValidateStudioPublication
} = require("./studioValidationAutoCronHelper");
const {
  executeCreateAnnouncement,
  executeUpdateAnnouncement,
  executeDeleteAnnouncement
} = require("./commsAnnouncementActionsHelper");

const ACTION_HANDLERS = {
  // A. Salons Porte-Voix (`forum_channels`)
  save_forum_channel: executeSaveForumChannel,
  reorder_forum_channels: executeReorderForumChannels,
  delete_forum_channel: executeDeleteForumChannel,

  // B. Varal (`documents` & configuration Varal)
  save_varal_document: executeSaveVaralDocument,
  update_varal_document_status: executeMutateVaralDocuments,
  reorder_varal_documents: executeMutateVaralDocuments,
  delete_varal_document: executeMutateVaralDocuments,
  save_varal_categories: executeMutateVaralDocuments,
  toggle_weekly_culture_doc: executeMutateVaralDocuments,

  // C. Studio & Vitrine Admin (`associations/{groupId}` en liste blanche)
  save_studio_settings: executeSaveStudioSettings,
  save_vitrine_settings: executeSaveVitrineSettings,
  resolve_youtube_playlist: executeResolveYoutubePlaylist,

  // D. Circuit de validation pair-à-pair Studio Social
  save_studio_validation_config: executeSaveStudioValidationConfig,
  submit_studio_validation: executeSubmitStudioValidation,
  review_studio_validation: executeReviewStudioValidation,
  auto_validate_studio_publication: executeAutoValidateStudioPublication,

  // E. Mégaphone (`announcements` + notifications Cloche & Push)
  create_announcement: executeCreateAnnouncement,
  update_announcement: executeUpdateAnnouncement,
  delete_announcement: executeDeleteAnnouncement
};

/**
 * Traitement métier principal de `manageCommsStudioVitrine` (`db` injectable en tests unitaires).
 */
async function handleManageCommsStudioVitrine({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Authentification requise.");
  }

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  const handler = ACTION_HANDLERS[action];
  if (!handler) {
    throw new HttpsError("invalid-argument", `Action manageCommsStudioVitrine non reconnue : ${action}`);
  }

  const callerSnap = await db.collection("users").doc(callerUid).get();
  if (!callerSnap.exists) {
    throw new HttpsError("permission-denied", "Profil utilisateur introuvable.");
  }
  const callerData = callerSnap.data() || {};
  const isSystemAdmin = callerData.isSystemAdmin === true;
  if (!isSystemAdmin && !isActiveMemberRecord(callerData)) {
    throw new HttpsError("permission-denied", "Compte inactif, archivé ou bloqué dans le sas d'onboarding.");
  }

  return handler({ db, action, payload, callerData, callerUid, isSystemAdmin });
}

/** Fabrique la Cloud Function callable `manageCommsStudioVitrine` (codebase `default`). */
function createManageCommsStudioVitrine() {
  return onCall({ cors: true }, (request) => handleManageCommsStudioVitrine({ db: getFirestore(), request }));
}

module.exports = {
  handleManageCommsStudioVitrine,
  createManageCommsStudioVitrine
};
