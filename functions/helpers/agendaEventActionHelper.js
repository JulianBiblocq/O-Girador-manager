/**
 * Cloud Function callable `manageAgendaEvent` (codebase `default`) :
 * Point d'entrée serveur unique pour le CRUD des événements Agenda (RBAC Piste B,
 * isolation `CA ➔ reunion`, anti-escalade sur mutation de type, exception Rédacteur CR).
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { normalizeGroupId } = require("./eventLogisticsAccessHelper");
const { canCallerManageAgendaEvent } = require("./agendaEventPolicyHelper");
const {
  sanitizeMutableEventPatch,
  executeCreateEvent,
  executeBatchCreateEvents
} = require("./agendaEventBatchHelper");
const { executeSyncPollEdit } = require("./agendaEventPollSyncHelper");
const { syncEventVaralAlbumDoc } = require("./framaspaceVaralAlbumHelper");

const ALLOWED_ACTIONS = new Set([
  "create_event",
  "batch_create_events",
  "update_event",
  "sync_poll_edit",
  "delete_event"
]);

/** Charge le document association (identifiant exact puis variante en minuscules). */
async function loadAssociationSnap(db, groupId) {
  const exactSnap = await db.collection("associations").doc(groupId).get();
  const lower = groupId.toLowerCase();
  if (exactSnap.exists || lower === groupId) return exactSnap;
  return db.collection("associations").doc(lower).get();
}

/** Vérifie la correspondance insensible à la casse du `groupId` entre appelant et cible. */
function assertTenantMatch({ callerData, targetGroupId, payloadGroupId, isSystemAdmin }) {
  const cleanTarget = String(targetGroupId || "").trim();
  const normTarget = normalizeGroupId(cleanTarget);
  if (!normTarget) {
    throw new HttpsError("permission-denied", "Identifiant d'association (groupId) manquant.");
  }
  const normCaller = normalizeGroupId(callerData.groupId);
  const normPayload = normalizeGroupId(payloadGroupId);
  if (!isSystemAdmin && (normCaller !== normTarget || (normPayload && normPayload !== normTarget))) {
    throw new HttpsError("permission-denied", "Accès refusé : association cible non autorisée.");
  }
  return cleanTarget;
}

/** Charge un événement existant, contrôle le cloisonnement multi-tenant et charge l'association. */
async function loadExistingEventContext({ db, payload, callerData, isSystemAdmin }) {
  const eventId = String(payload?.eventId || "").trim();
  if (!eventId || eventId.includes("/")) {
    throw new HttpsError("invalid-argument", "Identifiant d'événement invalide.");
  }
  const eventRef = db.collection("events").doc(eventId);
  const eventSnap = await eventRef.get();
  if (!eventSnap.exists) {
    throw new HttpsError("not-found", "Événement introuvable.");
  }
  const existingData = eventSnap.data() || {};
  const rawGroupId = assertTenantMatch({
    callerData,
    targetGroupId: existingData.groupId || payload.groupId,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  const assocSnap = await loadAssociationSnap(db, rawGroupId);
  const assocData = assocSnap?.exists ? (assocSnap.data() || {}) : {};
  return { eventId, eventRef, existingData, rawGroupId, assocData };
}

/** Exécute `update_event` ou `delete_event` après validation RBAC Piste B. */
async function executeTargetedEventAction({ db, action, payload, callerData, callerUid, isSystemAdmin }) {
  const { eventId, eventRef, existingData, rawGroupId, assocData } = await loadExistingEventContext({
    db, payload, callerData, isSystemAdmin
  });

  if (action === "delete_event") {
    const decision = canCallerManageAgendaEvent({
      callerData, assocData, eventGroupId: rawGroupId,
      existingType: existingData.type, action: "delete_event", callerUid
    });
    if (!decision.allowed) {
      throw new HttpsError("permission-denied", "Droits insuffisants pour supprimer cet événement.");
    }
    await eventRef.delete();
    return { ok: true, action: "delete_event", deletedId: eventId, deletedCount: 1 };
  }

  const cleanUpdates = sanitizeMutableEventPatch(payload.updates);
  if (Object.keys(cleanUpdates).length === 0) {
    throw new HttpsError("invalid-argument", "Aucun champ modifiable fourni.");
  }
  const hasNextType = Object.prototype.hasOwnProperty.call(cleanUpdates, "type");
  const decision = canCallerManageAgendaEvent({
    callerData, assocData, eventGroupId: rawGroupId,
    existingType: existingData.type,
    nextType: hasNextType ? cleanUpdates.type : null,
    action: "update_event", callerUid, eventDoc: existingData, updates: cleanUpdates
  });
  if (!decision.allowed) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour modifier cet événement.");
  }

  await eventRef.update({ ...cleanUpdates, updatedAt: FieldValue.serverTimestamp() });
  if (Object.prototype.hasOwnProperty.call(cleanUpdates, "publierSurVaral")) {
    try {
      await syncEventVaralAlbumDoc({
        db,
        groupId: rawGroupId,
        eventId,
        eventData: { ...existingData, ...cleanUpdates },
        albumUrl: cleanUpdates.albumPhotosUrl || existingData.albumPhotosUrl || ""
      });
    } catch (syncErr) {
      console.warn("manageAgendaEvent - Synchronisation Varal album non bloquante :", syncErr.message);
    }
  }
  return { ok: true, action: "update_event", eventId, isReportRedacteurOnly: decision.isReportRedacteurOnly };
}

/** Traitement métier principal de `manageAgendaEvent` (Firestore injectable pour les tests). */
async function handleManageAgendaEvent({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) throw new HttpsError("unauthenticated", "Authentification requise.");

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  if (!ALLOWED_ACTIONS.has(action)) {
    throw new HttpsError("invalid-argument", "Action d'événement Agenda non reconnue.");
  }

  const callerSnap = await db.collection("users").doc(callerUid).get();
  if (!callerSnap.exists) throw new HttpsError("permission-denied", "Profil utilisateur introuvable.");
  const callerData = callerSnap.data() || {};
  const isSystemAdmin = callerData.isSystemAdmin === true;
  if (!isSystemAdmin && !isActiveMemberRecord(callerData)) {
    throw new HttpsError("permission-denied", "Compte inactif, archivé ou en attente de validation.");
  }

  if (action === "update_event" || action === "delete_event") {
    return executeTargetedEventAction({ db, action, payload, callerData, callerUid, isSystemAdmin });
  }

  const targetGroupId = payload.groupId || payload.eventData?.groupId || callerData.groupId;
  const rawGroupId = assertTenantMatch({ callerData, targetGroupId, payloadGroupId: payload.groupId, isSystemAdmin });
  const assocSnap = await loadAssociationSnap(db, rawGroupId);
  const assocData = assocSnap?.exists ? (assocSnap.data() || {}) : {};

  if (action === "create_event") {
    return executeCreateEvent({ db, payload, rawGroupId, callerData, assocData, callerUid });
  }
  if (action === "batch_create_events") {
    return executeBatchCreateEvents({ db, payload, rawGroupId, callerData, assocData, callerUid });
  }
  return executeSyncPollEdit({ db, payload, rawGroupId, callerData, assocData, callerUid });
}

/** Fabrique la Cloud Function callable `manageAgendaEvent` (codebase `default`). */
function createManageAgendaEvent() {
  return onCall({ cors: true }, (request) => handleManageAgendaEvent({ db: getFirestore(), request }));
}

module.exports = { handleManageAgendaEvent, createManageAgendaEvent };
