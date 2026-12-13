/**
 * Callable `saveEventStageLayout` : sauvegarde et publication sécurisées du Plan de scène
 * d'un événement sous gouvernance RBAC Piste A (Exécutif / Mestria / `mestre-stage-layout`),
 * sans exposer l'écriture directe de `/events/{eventId}` aux profils CA ou Secrétariat purs.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { normalizeGroupId } = require("./eventLogisticsAccessHelper");
const {
  canCallerManageStageLayout,
  validateStageLayoutPayload
} = require("./eventStageLayoutPolicyHelper");

/** Charge le document association (identifiant exact, puis variante en minuscules). */
async function loadAssociationSnap(db, groupId) {
  const exactSnap = await db.collection("associations").doc(groupId).get();
  const lowerGroupId = groupId.toLowerCase();
  if (exactSnap.exists || lowerGroupId === groupId) return exactSnap;
  return db.collection("associations").doc(lowerGroupId).get();
}

/**
 * Traitement métier de la callable `saveEventStageLayout` (Firestore injectable pour les tests).
 *
 * @param {Object} params
 * @param {import("firebase-admin/firestore").Firestore} params.db Instance Firestore Admin
 * @param {Object} params.request Requête callable (`auth`, `data`)
 * @returns {Promise<Object>} Résultat de sauvegarde
 */
async function handleSaveEventStageLayout({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Authentification requise.");
  }

  const { eventId, stageLayout, isStageLayoutPublished } = validateStageLayoutPayload(request?.data);
  const callerSnap = await db.collection("users").doc(callerUid).get();
  if (!callerSnap.exists) {
    throw new HttpsError("permission-denied", "Profil utilisateur introuvable.");
  }

  const callerData = callerSnap.data() || {};
  const isSystemAdmin = callerData.isSystemAdmin === true;
  if (!isSystemAdmin && !isActiveMemberRecord(callerData)) {
    throw new HttpsError("permission-denied", "Compte inactif, archivé ou en attente de validation.");
  }

  const eventRef = db.collection("events").doc(eventId);
  const eventSnap = await eventRef.get();
  if (!eventSnap.exists) {
    throw new HttpsError("not-found", "Événement introuvable.");
  }

  const eventData = eventSnap.data() || {};
  const eventGroupId = String(eventData.groupId || "").trim();
  const payloadGroup = normalizeGroupId(request?.data?.groupId);
  const sameGroup = normalizeGroupId(callerData.groupId) === normalizeGroupId(eventGroupId);
  const payloadMatches = !payloadGroup || payloadGroup === normalizeGroupId(eventGroupId);
  if (!isSystemAdmin && (!eventGroupId || !sameGroup || !payloadMatches)) {
    throw new HttpsError("permission-denied", "Accès refusé : association cible non autorisée.");
  }

  const assocSnap = eventGroupId ? await loadAssociationSnap(db, eventGroupId) : null;
  const assocData = assocSnap?.exists ? (assocSnap.data() || {}) : {};
  if (!canCallerManageStageLayout({ callerData, assocData })) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour modifier ou publier le plan de scène.");
  }

  const updateFields = { updatedAt: FieldValue.serverTimestamp() };
  if (stageLayout !== undefined) updateFields.stageLayout = stageLayout;
  if (typeof isStageLayoutPublished === "boolean") updateFields.isStageLayoutPublished = isStageLayoutPublished;

  await eventRef.update(updateFields);
  return {
    ok: true,
    eventId,
    isStageLayoutPublished: typeof isStageLayoutPublished === "boolean"
      ? isStageLayoutPublished
      : Boolean(eventData.isStageLayoutPublished)
  };
}

/** Fabrique la Cloud Function callable `saveEventStageLayout` (codebase `default`). */
function createSaveEventStageLayout() {
  return onCall({ cors: true }, (request) => handleSaveEventStageLayout({ db: getFirestore(), request }));
}

module.exports = {
  canCallerManageStageLayout,
  validateStageLayoutPayload,
  handleSaveEventStageLayout,
  createSaveEventStageLayout
};
