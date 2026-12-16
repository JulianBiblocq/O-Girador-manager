/**
 * Cloud Function callable `manageAssociationConfig` (codebase `default`) — Lot 9.1 :
 * Orchestrateur serveur unique pour toutes les mutations RBAC du Pôle Configuration :
 * - Sauvegarde scopée par section (`save_config_section`) avec verrou Anti-Escalade Exécutif
 * - CRUD complet des règles d'automatisation (`associations/{groupId}/automation_rules`)
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { executeSaveConfigSection } = require("./associationConfigSectionsHelper");
const { executeSaveSetupGuideProgress } = require("./setupGuideProgressHelper");
const {
  executeCreateAutomationRule,
  executeUpdateAutomationRule,
  executeDeleteAutomationRule,
  executeToggleAutomationRule
} = require("./associationConfigAutomationsHelper");

const ACTION_HANDLERS = {
  save_config_section: executeSaveConfigSection,
  save_setup_guide_progress: executeSaveSetupGuideProgress,
  create_automation_rule: executeCreateAutomationRule,
  update_automation_rule: executeUpdateAutomationRule,
  delete_automation_rule: executeDeleteAutomationRule,
  toggle_automation_rule: executeToggleAutomationRule
};

/**
 * Traitement métier principal de `manageAssociationConfig` (`db` injectable en tests unitaires).
 */
async function handleManageAssociationConfig({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Authentification requise.");
  }

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  const handler = ACTION_HANDLERS[action];
  if (!handler) {
    throw new HttpsError("invalid-argument", `Action manageAssociationConfig non reconnue : ${action}`);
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

/** Fabrique la Cloud Function callable `manageAssociationConfig` (codebase `default`). */
function createManageAssociationConfig() {
  return onCall({ cors: true }, (request) => handleManageAssociationConfig({ db: getFirestore(), request }));
}

module.exports = {
  handleManageAssociationConfig,
  createManageAssociationConfig
};
