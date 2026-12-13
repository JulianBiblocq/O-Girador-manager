/**
 * Actions serveur du pôle Logistique pour `manageLogisticsLutherie` :
 * parc `inventory`, configuration `associations/{groupId}.logisticsKits` et `collective_kits`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { normalizeGroupId, canAccessLogistics } = require("./logisticsLutheriePolicyHelper");
const {
  assertTenantGroupMatch,
  loadAssociationContext,
  loadGroupScopedDoc,
  sanitizeMutableObject,
  applyLutherieSupplyDeltas
} = require("./logisticsLutherieSharedHelper");

const LOGISTICS_INVENTORY_ACTIONS = new Set([
  "save_instrument",
  "update_instrument_fields",
  "delete_instrument",
  "update_logistics_kits",
  "add_collective_kit",
  "update_collective_kit",
  "delete_collective_kit"
]);

/** Vérifie l'accès cloisonné Logistique sur un onglet donné et lève `permission-denied` sinon. */
function assertLogisticsPermission({ callerData, assocData, targetGroupId, tabId }) {
  if (!canAccessLogistics({ callerData, assocData, targetGroupId, tabId })) {
    throw new HttpsError("permission-denied", "Droits Logistique insuffisants pour cette action.");
  }
}

/** Exécute une action du périmètre Parc Instruments, Kits Pupitre ou Mallettes Régie. */
async function executeLogisticsAction({ db, action, payload, callerData, isSystemAdmin }) {
  if (action === "save_instrument") {
    const instrumentId = payload.instrumentId ? String(payload.instrumentId).trim() : "";
    const cleanData = sanitizeMutableObject(payload.instrumentData);
    if (instrumentId) {
      const { ref, groupId } = await loadGroupScopedDoc({
        db, collectionName: "inventory", docId: instrumentId,
        callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "instrument"
      });
      const { assocData } = await loadAssociationContext(db, groupId);
      assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "inventory" });
      await ref.update({ ...cleanData, groupId });
      await applyLutherieSupplyDeltas({ db, deltas: payload.supplyDeltas, rawGroupId: groupId });
      return { ok: true, action, id: instrumentId };
    }
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || payload.instrumentData?.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    const { assocData } = await loadAssociationContext(db, rawGroupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: rawGroupId, tabId: "inventory" });
    const newRef = await db.collection("inventory").add({ ...cleanData, groupId: rawGroupId });
    await applyLutherieSupplyDeltas({ db, deltas: payload.supplyDeltas, rawGroupId });
    return { ok: true, action, id: newRef.id };
  }

  if (action === "update_instrument_fields") {
    const { id, ref, data, groupId } = await loadGroupScopedDoc({
      db, collectionName: "inventory", docId: payload.instrumentId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "instrument"
    });
    const { assocData } = await loadAssociationContext(db, groupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "inventory" });

    const cleanUpdates = sanitizeMutableObject(payload.updates);
    if (payload.movementLogEntry && typeof payload.movementLogEntry === "object") {
      cleanUpdates.historiqueMouvements = FieldValue.arrayUnion(payload.movementLogEntry);
    }
    if (payload.toggleAssignationUserId) {
      const uid = String(payload.toggleAssignationUserId).trim();
      const assigned = Array.isArray(data.assignations) && data.assignations.includes(uid);
      cleanUpdates.assignations = assigned ? FieldValue.arrayRemove(uid) : FieldValue.arrayUnion(uid);
    }
    if (Object.keys(cleanUpdates).length === 0) {
      throw new HttpsError("invalid-argument", "Aucun champ modifiable fourni pour l'instrument.");
    }
    await ref.update(cleanUpdates);
    return { ok: true, action, id };
  }

  if (action === "delete_instrument") {
    const { id, ref, groupId } = await loadGroupScopedDoc({
      db, collectionName: "inventory", docId: payload.instrumentId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "instrument"
    });
    const { assocData } = await loadAssociationContext(db, groupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "inventory" });
    await ref.delete();
    await applyLutherieSupplyDeltas({ db, deltas: payload.supplyDeltas, rawGroupId: groupId });
    return { ok: true, action, deletedId: id };
  }

  if (action === "update_logistics_kits") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    const { assocRef, assocSnap, assocData } = await loadAssociationContext(db, rawGroupId);
    const allowed = canAccessLogistics({ callerData, assocData, targetGroupId: rawGroupId, tabId: "logistics-kits" }) ||
      canAccessLogistics({ callerData, assocData, targetGroupId: rawGroupId, tabId: "inventory" });
    if (!allowed) {
      throw new HttpsError("permission-denied", "Droits Logistique insuffisants pour modifier les kits pupitre.");
    }
    if (!Array.isArray(payload.logisticsKits)) {
      throw new HttpsError("invalid-argument", "La liste logisticsKits doit être un tableau.");
    }
    if (assocSnap.exists) await assocRef.update({ logisticsKits: payload.logisticsKits });
    else await assocRef.set({ logisticsKits: payload.logisticsKits }, { merge: true });
    return { ok: true, action, groupId: rawGroupId };
  }

  if (action === "add_collective_kit") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || payload.kitData?.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    const { assocData } = await loadAssociationContext(db, rawGroupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: rawGroupId, tabId: "logistics-kits" });
    const cleanKit = sanitizeMutableObject(payload.kitData);
    const createdRef = await db.collection("collective_kits").add({
      ...cleanKit,
      groupId: normalizeGroupId(rawGroupId),
      createdAt: FieldValue.serverTimestamp(),
      derniereVerification: cleanKit.derniereVerification || new Date().toISOString()
    });
    return { ok: true, action, id: createdRef.id };
  }

  if (action === "update_collective_kit") {
    const { id, ref, groupId } = await loadGroupScopedDoc({
      db, collectionName: "collective_kits", docId: payload.kitId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "mallette collective"
    });
    const { assocData } = await loadAssociationContext(db, groupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "logistics-kits" });
    const cleanUpdates = sanitizeMutableObject(payload.updates);
    await ref.update({ ...cleanUpdates, updatedAt: FieldValue.serverTimestamp() });
    return { ok: true, action, id };
  }

  const { id, ref, groupId } = await loadGroupScopedDoc({
    db, collectionName: "collective_kits", docId: payload.kitId,
    callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "mallette collective"
  });
  const { assocData } = await loadAssociationContext(db, groupId);
  assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "logistics-kits" });
  await ref.delete();
  return { ok: true, action, deletedId: id };
}

module.exports = {
  LOGISTICS_INVENTORY_ACTIONS,
  executeLogisticsAction
};
