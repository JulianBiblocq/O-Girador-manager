/**
 * Cloud Function callable `manageLogisticsLutherie` (codebase `default`) :
 * Orchestrateur serveur unique du Lot 6.1-A pour les mutations Logistique, Commandes,
 * Lutherie, Validation d'atelier (`canValidateWorkshopSteps`) et Actions Adhérent.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { LOGISTICS_INVENTORY_ACTIONS, executeLogisticsAction } = require("./logisticsActionsHelper");
const { ORDERS_ACTIONS, executeOrdersAction } = require("./ordersActionsHelper");
const { LUTHERIE_PROJECT_ACTIONS, executeLutherieProjectAction } = require("./lutherieActionsHelper");
const { LUTHERIE_PARTS_ACTIONS, executeLutheriePartsAction } = require("./lutheriePartsActionsHelper");
const { LUTHERIE_MODELS_ACTIONS, executeLutherieModelsAction } = require("./lutherieModelsActionsHelper");
const { LUTHERIE_SUPPLIES_TOOLS_ACTIONS, executeLutherieSuppliesToolsAction } = require("./lutherieModelsSuppliesHelper");
const { LUTHERIE_DOC_COMMUNITY_ACTIONS, executeLutherieDocCommunityAction } = require("./lutherieDocumentsCommunityHelper");
const { MEMBER_MATERIAL_ACTIONS, executeMemberMaterialAction } = require("./memberMaterialActionsHelper");

/**
 * Traitement métier principal de `manageLogisticsLutherie` (instance `db` injectable pour tests).
 *
 * @param {Object} params
 * @param {import("firebase-admin/firestore").Firestore} params.db Instance Firestore Admin
 * @param {Object} params.request Requête callable (`auth`, `data`)
 */
async function handleManageLogisticsLutherie({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Authentification requise.");
  }

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  if (!action) {
    throw new HttpsError("invalid-argument", "Action requise.");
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

  const ctx = { db, action, payload, callerData, callerUid, isSystemAdmin };

  if (MEMBER_MATERIAL_ACTIONS.has(action)) return executeMemberMaterialAction(ctx);
  if (LOGISTICS_INVENTORY_ACTIONS.has(action)) return executeLogisticsAction(ctx);
  if (ORDERS_ACTIONS.has(action)) return executeOrdersAction(ctx);
  if (LUTHERIE_PROJECT_ACTIONS.has(action)) return executeLutherieProjectAction(ctx);
  if (LUTHERIE_PARTS_ACTIONS.has(action)) return executeLutheriePartsAction(ctx);
  if (LUTHERIE_MODELS_ACTIONS.has(action)) return executeLutherieModelsAction(ctx);
  if (LUTHERIE_SUPPLIES_TOOLS_ACTIONS.has(action)) return executeLutherieSuppliesToolsAction(ctx);
  if (LUTHERIE_DOC_COMMUNITY_ACTIONS.has(action)) return executeLutherieDocCommunityAction(ctx);

  throw new HttpsError("invalid-argument", `Action manageLogisticsLutherie non reconnue : ${action}`);
}

/** Fabrique la Cloud Function callable `manageLogisticsLutherie` (codebase `default`). */
function createManageLogisticsLutherie() {
  return onCall({ cors: true }, (request) => handleManageLogisticsLutherie({ db: getFirestore(), request }));
}

module.exports = {
  handleManageLogisticsLutherie,
  createManageLogisticsLutherie
};
