/**
 * Cloud Function callable `manageMemberLifecycle` (codebase `default`) :
 * Orchestrateur serveur unique du Lot 7.1-B pour le cycle de vie des membres,
 * la validation 1 clic Bureau, l'affectation Casting Mestria et la gestion des étiquettes.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const {
  executeApprovePendingMember,
  executeUpdateMemberAdmin
} = require("./memberLifecycleActionsHelper");
const {
  executeCreateManualMember,
  executeSetMemberStatus
} = require("./memberLifecycleStatusManualHelper");
const {
  executeAssignMemberCasting,
  executeManageTags
} = require("./memberLifecycleCastingTagsHelper");

const ACTION_HANDLERS = {
  approve_pending_member: executeApprovePendingMember,
  update_member_admin: executeUpdateMemberAdmin,
  create_manual_member: executeCreateManualMember,
  set_member_status: executeSetMemberStatus,
  assign_member_casting: executeAssignMemberCasting,
  manage_tags: executeManageTags
};

/**
 * Traitement métier principal de `manageMemberLifecycle` (instance `db` injectable pour tests).
 */
async function handleManageMemberLifecycle({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Authentification requise.");
  }

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  const handler = ACTION_HANDLERS[action];
  if (!handler) {
    throw new HttpsError("invalid-argument", `Action manageMemberLifecycle non reconnue : ${action}`);
  }

  const callerSnap = await db.collection("users").doc(callerUid).get();
  if (!callerSnap.exists) {
    throw new HttpsError("permission-denied", "Profil utilisateur introuvable.");
  }
  const callerData = callerSnap.data() || {};
  const isSystemAdmin = callerData.isSystemAdmin === true;
  if (!isSystemAdmin && !isActiveMemberRecord(callerData)) {
    throw new HttpsError("permission-denied", "Compte inactif, archivé ou en attente de validation.");
  }

  return handler({ db, action, payload, callerData, callerUid, isSystemAdmin });
}

/** Fabrique la Cloud Function callable `manageMemberLifecycle` (codebase `default`). */
function createManageMemberLifecycle() {
  return onCall({ cors: true }, (request) => handleManageMemberLifecycle({ db: getFirestore(), request }));
}

module.exports = {
  handleManageMemberLifecycle,
  createManageMemberLifecycle
};
