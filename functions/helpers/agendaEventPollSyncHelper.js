/**
 * Exécution serveur atomique de la synchronisation d'édition d'un sondage multi-dates
 * (`sync_poll_edit`) pour la callable `manageAgendaEvent`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { normalizeGroupId } = require("./eventLogisticsAccessHelper");
const { canCallerManageAgendaEvent } = require("./agendaEventPolicyHelper");
const { MAX_BATCH_EVENTS, sanitizeMutableEventPatch } = require("./agendaEventBatchHelper");

/**
 * Met à jour les créneaux conservés (sans écraser `votes`), ajoute les nouveaux créneaux
 * et supprime les options retirées du même `pollGroupId` et `groupId` après contrôle RBAC Piste B.
 */
async function executeSyncPollEdit({ db, payload, rawGroupId, callerData, assocData, callerUid }) {
  const pollGroupId = String(payload?.pollGroupId || "").trim();
  const validEntries = Array.isArray(payload?.validEntries) ? payload.validEntries : [];
  if (!pollGroupId || validEntries.length < 2) {
    throw new HttpsError("invalid-argument", "Un sondage requiert un pollGroupId et au moins 2 créneaux valides.");
  }
  if (validEntries.length > MAX_BATCH_EVENTS) {
    throw new HttpsError("invalid-argument", `Maximum ${MAX_BATCH_EVENTS} créneaux par sondage.`);
  }

  const sharedUpdates = sanitizeMutableEventPatch(payload?.sharedUpdates || {});
  const nextType = Object.prototype.hasOwnProperty.call(sharedUpdates, "type") ? sharedUpdates.type : null;
  const normGroup = normalizeGroupId(rawGroupId);

  const pollSnap = await db.collection("events").where("pollGroupId", "==", pollGroupId).get();
  const existingDocs = [];
  pollSnap.forEach((docSnap) => {
    const data = docSnap.data() || {};
    if (normalizeGroupId(data.groupId) === normGroup) {
      existingDocs.push({ id: docSnap.id, ref: docSnap.ref, data });
    }
  });
  if (existingDocs.length === 0) {
    throw new HttpsError("not-found", "Aucun créneau existant trouvé pour ce sondage.");
  }

  for (const existing of existingDocs) {
    const decision = canCallerManageAgendaEvent({
      callerData,
      assocData,
      eventGroupId: rawGroupId,
      existingType: existing.data.type,
      nextType,
      action: "sync_poll_edit",
      callerUid
    });
    if (!decision.allowed) {
      throw new HttpsError("permission-denied", "Droits insuffisants pour modifier ce sondage.");
    }
  }

  const existingIdsInDb = new Set(existingDocs.map((d) => d.id));
  const firstDocData = existingDocs[0].data;
  const batch = db.batch();
  const keptIds = new Set();
  const finalSlotIds = [];
  const totalOptions = validEntries.length;
  const nowIso = new Date().toISOString();

  validEntries.forEach((entry, idx) => {
    const cleanDate = String(entry?.date || "").trim();
    if (!cleanDate) return;
    const slotCommon = {
      ...sharedUpdates,
      date: cleanDate,
      dateDebut: cleanDate,
      dateFin: String(entry?.dateFin || sharedUpdates.dateFin || "").trim(),
      dateLimiteInscription: String(entry?.dateLimiteInscription || "").trim(),
      status: "sondage",
      isPoll: true,
      pollGroupId,
      optionIndex: idx + 1,
      totalOptions,
      updatedAt: FieldValue.serverTimestamp()
    };

    if (entry?.docId && existingIdsInDb.has(entry.docId)) {
      keptIds.add(entry.docId);
      finalSlotIds.push(entry.docId);
      batch.update(db.collection("events").doc(entry.docId), slotCommon);
    } else {
      const newRef = db.collection("events").doc();
      finalSlotIds.push(newRef.id);
      batch.set(newRef, {
        ...slotCommon,
        groupId: rawGroupId,
        pollRestrictionType: payload?.pollRestrictionType || firstDocData.pollRestrictionType || "aucun",
        pollTarget: payload?.pollTarget || firstDocData.pollTarget || "",
        votes: {},
        inscriptions: [],
        covoiturage: { voitures: [], recherchePlace: [] },
        createdAt: firstDocData.createdAt || nowIso,
        sendPushNotification: false,
        clientNotified: true
      });
    }
  });

  const explicitDeleted = Array.isArray(payload?.deletedPollOptionIds) ? payload.deletedPollOptionIds.filter(Boolean) : [];
  const deletedSet = new Set(explicitDeleted.filter((id) => existingIdsInDb.has(id)));
  existingIdsInDb.forEach((id) => {
    if (!keptIds.has(id)) deletedSet.add(id);
  });

  const deletedIds = [];
  deletedSet.forEach((delId) => {
    if (!keptIds.has(delId)) {
      deletedIds.push(delId);
      batch.delete(db.collection("events").doc(delId));
    }
  });

  await batch.commit();
  const currentEventId = String(payload?.currentEventId || "").trim();
  return {
    ok: true,
    action: "sync_poll_edit",
    currentEventWasDeleted: Boolean(currentEventId && deletedIds.includes(currentEventId)),
    firstRemainingId: finalSlotIds[0] || null,
    finalSlotIds,
    deletedIds,
    validDates: validEntries.map((e) => String(e?.date || "").trim()).filter(Boolean)
  };
}

module.exports = { executeSyncPollEdit };
