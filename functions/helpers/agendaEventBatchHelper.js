/**
 * Utilitaires d'assainissement de charge utile et de création (unique / lot <= 400)
 * pour la Cloud Function callable `manageAgendaEvent`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { normalizeGroupId } = require("./eventLogisticsAccessHelper");
const { canCallerManageAgendaEvent } = require("./agendaEventPolicyHelper");

const MAX_BATCH_EVENTS = 400;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SENTINEL_SERVER_TIMESTAMP = "__OG_SERVER_TIMESTAMP__";
const SENTINEL_DELETE_FIELD = "__OG_DELETE_FIELD__";

/** Assainit récursivement une valeur et convertit les sentinelles contrôlées Admin SDK v14. */
function sanitizeEventValue(value, depth = 0) {
  if (depth > 12) return null;
  if (value === SENTINEL_SERVER_TIMESTAMP) return FieldValue.serverTimestamp();
  if (value === SENTINEL_DELETE_FIELD) return FieldValue.delete();
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeEventValue(item, depth + 1));
  }
  const clean = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key) || entry === undefined) continue;
    clean[key] = sanitizeEventValue(entry, depth + 1);
  }
  return clean;
}

/** Assainit un patch d'événement en interdisant toute mutation de `groupId`. */
function sanitizeMutableEventPatch(rawPatch) {
  if (!rawPatch || typeof rawPatch !== "object" || Array.isArray(rawPatch)) {
    throw new HttpsError("invalid-argument", "Charge utile de mise à jour invalide.");
  }
  const sanitized = sanitizeEventValue(rawPatch, 0);
  delete sanitized.groupId;
  return sanitized;
}

/** Exécute la création d'un événement unique après contrôle RBAC Piste B. */
async function executeCreateEvent({ db, payload, rawGroupId, callerData, assocData, callerUid }) {
  const rawEvent = payload?.eventData;
  if (!rawEvent || typeof rawEvent !== "object" || Array.isArray(rawEvent)) {
    throw new HttpsError("invalid-argument", "Données d'événement manquantes.");
  }
  const decision = canCallerManageAgendaEvent({
    callerData,
    assocData,
    eventGroupId: rawGroupId,
    nextType: rawEvent.type,
    action: "create_event",
    callerUid
  });
  if (!decision.allowed) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour créer ce type d'événement.");
  }

  const nowIso = new Date().toISOString();
  const docRef = db.collection("events").doc();
  await docRef.set({
    ...sanitizeMutableEventPatch(rawEvent),
    groupId: rawGroupId,
    createdAt: rawEvent.createdAt || nowIso,
    updatedAt: FieldValue.serverTimestamp()
  });
  return { ok: true, action: "create_event", id: docRef.id };
}

/** Exécute la création atomique en lot (plafond 400 documents) après validation de chaque entrée. */
async function executeBatchCreateEvents({ db, payload, rawGroupId, callerData, assocData, callerUid }) {
  const rawList = payload?.events;
  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw new HttpsError("invalid-argument", "Liste d'événements à créer vide ou invalide.");
  }
  if (rawList.length > MAX_BATCH_EVENTS) {
    throw new HttpsError("invalid-argument", `Maximum ${MAX_BATCH_EVENTS} événements par appel.`);
  }

  const normGroup = normalizeGroupId(rawGroupId);
  const nowIso = new Date().toISOString();
  const batch = db.batch();
  const createdIds = [];

  for (const item of rawList) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new HttpsError("invalid-argument", "Entrée d'événement invalide dans le lot.");
    }
    const itemGroup = normalizeGroupId(item.groupId);
    if (itemGroup && itemGroup !== normGroup) {
      throw new HttpsError("permission-denied", "Incohérence multi-tenant détectée dans le lot.");
    }
    const decision = canCallerManageAgendaEvent({
      callerData,
      assocData,
      eventGroupId: rawGroupId,
      nextType: item.type,
      action: "batch_create_events",
      callerUid
    });
    if (!decision.allowed) {
      throw new HttpsError("permission-denied", "Droits insuffisants pour créer l'un des événements du lot.");
    }

    const docRef = db.collection("events").doc();
    createdIds.push(docRef.id);
    batch.set(docRef, {
      ...sanitizeMutableEventPatch(item),
      groupId: rawGroupId,
      createdAt: item.createdAt || nowIso,
      updatedAt: FieldValue.serverTimestamp()
    });
  }

  await batch.commit();
  return { ok: true, action: "batch_create_events", createdIds, count: createdIds.length };
}

module.exports = {
  MAX_BATCH_EVENTS,
  SENTINEL_SERVER_TIMESTAMP,
  SENTINEL_DELETE_FIELD,
  sanitizeEventValue,
  sanitizeMutableEventPatch,
  executeCreateEvent,
  executeBatchCreateEvents
};
