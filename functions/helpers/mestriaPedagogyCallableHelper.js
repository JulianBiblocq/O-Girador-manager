/**
 * Cloud Function callable `manageMestriaPedagogy` (codebase `default`) — Lot 7.2 :
 * Orchestrateur serveur unique pour le Pôle Mestria, le Pôle Pédagogie et les actions élève actives
 * (répertoire, programmation setlist, config artistique, quiz/leurres, signaux multi-tenant,
 * bloc-notes, parcours/aisance et métadonnées pédagogiques autorisées).
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const {
  executeSaveRepertoirePiece,
  executeUpdateRepertoireStatus,
  executeDeleteRepertoirePiece,
  executeProgramPieceInEvent
} = require("./mestriaRepertoireActionsHelper");
const {
  executeSaveArtisticConfig,
  executeMigrateMemberCategories
} = require("./mestriaArtisticConfigHelper");
const {
  executeSaveQuizSettings,
  executeSaveMestreSignal,
  executeDeleteMestreSignal,
  executeManageBlocNotes
} = require("./mestriaPedagogyAdminActionsHelper");
const { executeUpdatePedagogyRecords } = require("./mestriaPedagogyRecordsHelper");
const {
  executeMemberRequestRevision,
  executeMemberSaveParcours,
  executeMemberSaveAisance
} = require("./mestriaMemberPedagogyActionsHelper");

const ACTION_HANDLERS = {
  // A. Gestionnaire Pôle Mestria
  save_repertoire_piece: executeSaveRepertoirePiece,
  update_repertoire_status: executeUpdateRepertoireStatus,
  delete_repertoire_piece: executeDeleteRepertoirePiece,
  program_piece_in_event: executeProgramPieceInEvent,
  save_mot_du_mestre: executeSaveArtisticConfig,
  save_custom_categories: executeSaveArtisticConfig,
  toggle_repertoire_eleves: executeSaveArtisticConfig,
  migrate_member_categories: executeMigrateMemberCategories,

  // B. Gestionnaire Pôle Pédagogie (ou Mestria)
  save_quiz_settings: executeSaveQuizSettings,
  save_mestre_signal: executeSaveMestreSignal,
  delete_mestre_signal: executeDeleteMestreSignal,
  create_pedagogy_note: executeManageBlocNotes,
  delete_pedagogy_note: executeManageBlocNotes,
  push_notes_to_rehearsal: executeManageBlocNotes,
  reset_group_evaluations: executeUpdatePedagogyRecords,
  update_member_parcours_pedagogy: executeUpdatePedagogyRecords,
  update_member_aisance_pedagogy: executeUpdatePedagogyRecords,
  update_preset_pedagogy_meta: executeUpdatePedagogyRecords,

  // C. Actions Élève / Membre actif (hors sas)
  member_request_revision: executeMemberRequestRevision,
  member_save_parcours: executeMemberSaveParcours,
  member_save_aisance: executeMemberSaveAisance
};

/**
 * Traitement métier principal de `manageMestriaPedagogy` (`db` injectable en tests unitaires).
 */
async function handleManageMestriaPedagogy({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Authentification requise.");
  }

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  const handler = ACTION_HANDLERS[action];
  if (!handler) {
    throw new HttpsError("invalid-argument", `Action manageMestriaPedagogy non reconnue : ${action}`);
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

/** Fabrique la Cloud Function callable `manageMestriaPedagogy` (codebase `default`). */
function createManageMestriaPedagogy() {
  return onCall({ cors: true }, (request) => handleManageMestriaPedagogy({ db: getFirestore(), request }));
}

module.exports = {
  handleManageMestriaPedagogy,
  createManageMestriaPedagogy
};
