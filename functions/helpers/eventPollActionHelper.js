/**
 * Cloud Function callable `manageEventPoll` : point d'entrée serveur RBAC Piste A
 * et contrôle d'intégrité multi-tenant pour les sondages Agenda.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { normalizeGroupId } = require("./eventLogisticsAccessHelper");
const { canCallerManagePoll, canCallerClaimPollQuorum } = require("./eventPollPolicyHelper");
const {
  executeClaimFullPupitreQuorum,
  executeConfirmSingleWinner,
  executeConfirmPupitreFunnelSlot,
  executeConfirmPupitreBatchDispatch
} = require("./eventPollMutationsHelper");

const ALLOWED_ACTIONS = new Set([
  "confirm_single_winner",
  "confirm_pupitre_funnel_slot",
  "confirm_pupitre_batch_dispatch",
  "delete_poll_group",
  "claim_full_pupitre_quorum"
]);

/** Charge le document association (identifiant exact puis variante minuscules). */
async function loadAssociationSnap(db, groupId) {
  const exactSnap = await db.collection("associations").doc(groupId).get();
  const lower = groupId.toLowerCase();
  if (exactSnap.exists || lower === groupId) return exactSnap;
  return db.collection("associations").doc(lower).get();
}

/** Charge tous les créneaux liés au `pollGroupId` et vérifie leur appartenance stricte au `groupId`. */
async function loadAndVerifyPollSlots({ db, pollGroupId, fallbackEventId, callerData, payloadGroupId, isSystemAdmin }) {
  const slots = [];
  if (pollGroupId) {
    const snap = await db.collection("events").where("pollGroupId", "==", pollGroupId).get();
    snap.forEach((docSnap) => {
      slots.push({ id: docSnap.id, ref: docSnap.ref, data: docSnap.data() || {} });
    });
  }
  if (slots.length === 0 && fallbackEventId) {
    const docRef = db.collection("events").doc(fallbackEventId);
    const docSnap = await docRef.get();
    if (docSnap.exists) {
      slots.push({ id: docSnap.id, ref: docRef, data: docSnap.data() || {} });
    }
  }
  if (slots.length === 0) {
    throw new HttpsError("not-found", "Aucun créneau de sondage trouvé.");
  }

  const expectedRawGroup = String(slots[0].data.groupId || payloadGroupId || "").trim();
  const expectedNormGroup = normalizeGroupId(expectedRawGroup);
  const callerNormGroup = normalizeGroupId(callerData.groupId);
  const payloadNormGroup = normalizeGroupId(payloadGroupId);

  if (!expectedNormGroup) {
    throw new HttpsError("permission-denied", "Groupe cible manquant sur le sondage.");
  }
  if (
    !isSystemAdmin &&
    (callerNormGroup !== expectedNormGroup || (payloadNormGroup && payloadNormGroup !== expectedNormGroup))
  ) {
    throw new HttpsError("permission-denied", "Accès refusé : association cible non autorisée.");
  }

  for (const slot of slots) {
    const slotGroup = normalizeGroupId(slot.data.groupId);
    if (!slotGroup || slotGroup !== expectedNormGroup) {
      throw new HttpsError("permission-denied", "Incohérence multi-tenant détectée sur un créneau du sondage.");
    }
    if (pollGroupId && slot.data.pollGroupId !== pollGroupId) {
      throw new HttpsError("permission-denied", "Incohérence d'identifiant de sondage détectée.");
    }
  }
  return { slots, rawGroupId: expectedRawGroup };
}

/**
 * Traitement métier de la callable `manageEventPoll` (Firestore injectable pour les tests).
 */
async function handleManageEventPoll({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) throw new HttpsError("unauthenticated", "Authentification requise.");

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  if (!ALLOWED_ACTIONS.has(action)) {
    throw new HttpsError("invalid-argument", "Action de sondage non reconnue.");
  }

  const pollGroupId = String(payload.pollGroupId || "").trim();
  const fallbackEventId = String(payload.winningEventId || payload.targetEventId || payload.eventId || "").trim();
  if (!pollGroupId && !fallbackEventId) {
    throw new HttpsError("invalid-argument", "Identifiant de sondage requis.");
  }

  const callerSnap = await db.collection("users").doc(callerUid).get();
  if (!callerSnap.exists) throw new HttpsError("permission-denied", "Profil utilisateur introuvable.");
  const callerData = callerSnap.data() || {};
  const isSystemAdmin = callerData.isSystemAdmin === true;
  if (!isSystemAdmin && !isActiveMemberRecord(callerData)) {
    throw new HttpsError("permission-denied", "Compte inactif, archivé ou en attente de validation.");
  }

  const { slots, rawGroupId } = await loadAndVerifyPollSlots({
    db,
    pollGroupId,
    fallbackEventId,
    callerData,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });

  const isDispatchPoll = slots.some((s) => s.data.pollMode === "pupitre_dispatch");
  const isDispatchAction = action === "confirm_pupitre_funnel_slot" || action === "confirm_pupitre_batch_dispatch";
  const effectivePollMode = isDispatchPoll || isDispatchAction ? "pupitre_dispatch" : "single_winner";

  if (action === "claim_full_pupitre_quorum") {
    if (!isDispatchPoll) {
      throw new HttpsError("failed-precondition", "Ce sondage n'est pas en mode répartition par pupitre.");
    }
    if (!canCallerClaimPollQuorum({ callerData, eventGroupId: rawGroupId })) {
      throw new HttpsError("permission-denied", "Membre non autorisé sur cette association.");
    }
    return executeClaimFullPupitreQuorum({ db, slots, pupitre: payload.pupitre });
  }

  const assocSnap = await loadAssociationSnap(db, rawGroupId);
  const assocData = assocSnap?.exists ? (assocSnap.data() || {}) : {};
  const primarySlot = slots.find((s) => s.id === fallbackEventId) || slots[0];
  const authorized = canCallerManagePoll({
    callerData,
    assocData,
    pollMode: effectivePollMode,
    eventType: primarySlot?.data?.type || "",
    eventGroupId: rawGroupId
  });
  if (!authorized) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour administrer ce sondage.");
  }

  if (action === "delete_poll_group") {
    const batch = db.batch();
    slots.forEach((slot) => batch.delete(slot.ref));
    await batch.commit();
    return { ok: true, action, deletedCount: slots.length, deletedIds: slots.map((s) => s.id) };
  }

  if (action === "confirm_single_winner") {
    const winningEventId = String(payload.winningEventId || fallbackEventId).trim();
    return executeConfirmSingleWinner({ db, slots, winningEventId, userNamesMap: payload.userNamesMap || {} });
  }

  if (action === "confirm_pupitre_funnel_slot") {
    const targetEventId = String(payload.targetEventId || fallbackEventId).trim();
    return executeConfirmPupitreFunnelSlot({ db, slots, assocSnap, payload, targetEventId });
  }

  return executeConfirmPupitreBatchDispatch({ db, slots, assocSnap, payload });
}

/** Fabrique la Cloud Function callable `manageEventPoll` (codebase `default`). */
function createManageEventPoll() {
  return onCall({ cors: true }, (request) => handleManageEventPoll({ db: getFirestore(), request }));
}

module.exports = {
  handleManageEventPoll,
  createManageEventPoll
};
