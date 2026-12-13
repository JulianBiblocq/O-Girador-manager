/**
 * Actions serveur Lutherie (Pièces détachées & Diagnostic Réparation) pour `manageLogisticsLutherie` :
 * CRUD `inventory_parts`, création en lot (`writeBatch`), scission d'unités et remplacement de pièce.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { canAccessLutherie } = require("./logisticsLutheriePolicyHelper");
const {
  assertTenantGroupMatch,
  loadAssociationContext,
  loadGroupScopedDoc,
  sanitizeMutableObject
} = require("./logisticsLutherieSharedHelper");

const LUTHERIE_PARTS_ACTIONS = new Set([
  "save_part",
  "batch_create_parts",
  "split_part",
  "delete_part",
  "update_part_workflow",
  "repair_replace_part"
]);

/** Exige l'accès cloisonné Lutherie sur l'onglet `inventory-parts`. */
async function requirePartsLutherieAccess({ db, groupId, callerData }) {
  const { assocData } = await loadAssociationContext(db, groupId);
  if (!canAccessLutherie({ callerData, assocData, targetGroupId: groupId, tabId: "inventory-parts" })) {
    throw new HttpsError("permission-denied", "Droits Lutherie insuffisants pour les pièces détachées.");
  }
}

/** Exécute les actions Pièces détachées et Diagnostic Réparation. */
async function executeLutheriePartsAction({ db, action, payload, callerData, isSystemAdmin }) {
  if (action === "save_part" || action === "batch_create_parts") {
    if (action === "save_part" && payload.partId) {
      const partDoc = await loadGroupScopedDoc({
        db, collectionName: "inventory_parts", docId: payload.partId,
        callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "pièce détachée"
      });
      await requirePartsLutherieAccess({ db, groupId: partDoc.groupId, callerData });
      await partDoc.ref.update({ ...sanitizeMutableObject(payload.partData), groupId: partDoc.groupId });
      return { ok: true, action, id: partDoc.id };
    }
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    await requirePartsLutherieAccess({ db, groupId: rawGroupId, callerData });
    if (action === "save_part") {
      const ref = await db.collection("inventory_parts").add({ ...sanitizeMutableObject(payload.partData), groupId: rawGroupId });
      return { ok: true, action, id: ref.id };
    }
    const items = Array.isArray(payload.parts) ? payload.parts : [];
    const batch = db.batch();
    const createdIds = [];
    for (const item of items) {
      const newRef = db.collection("inventory_parts").doc();
      batch.set(newRef, { ...sanitizeMutableObject(item), groupId: rawGroupId });
      createdIds.push(newRef.id);
    }
    await batch.commit();
    return { ok: true, action, createdIds };
  }

  if (action === "repair_replace_part") {
    const oldPart = await loadGroupScopedDoc({
      db, collectionName: "inventory_parts", docId: payload.oldPartId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "ancienne pièce"
    });
    const newPart = await loadGroupScopedDoc({
      db, collectionName: "inventory_parts", docId: payload.replacementPartId,
      callerData, payloadGroupId: oldPart.groupId, isSystemAdmin, label: "pièce de remplacement"
    });
    const inst = await loadGroupScopedDoc({
      db, collectionName: "inventory", docId: payload.instrumentId,
      callerData, payloadGroupId: oldPart.groupId, isSystemAdmin, label: "instrument"
    });
    await requirePartsLutherieAccess({ db, groupId: oldPart.groupId, callerData });

    const nextNomenclature = (Array.isArray(inst.data.nomenclature) ? inst.data.nomenclature : [])
      .filter((pid) => pid !== oldPart.id)
      .concat(newPart.id);
    const batch = db.batch();
    batch.update(oldPart.ref, { status: "Au rebut", etat: "À réparer", instrumentAssocie_id: null });
    batch.update(newPart.ref, { status: "Assemblé", instrumentAssocie_id: inst.id });
    batch.update(inst.ref, { nomenclature: nextNomenclature });
    await batch.commit();
    return { ok: true, action, instrumentId: inst.id };
  }

  const partDoc = await loadGroupScopedDoc({
    db, collectionName: "inventory_parts", docId: payload.partId,
    callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "pièce détachée"
  });
  await requirePartsLutherieAccess({ db, groupId: partDoc.groupId, callerData });

  if (action === "split_part") {
    const qty = Math.max(2, parseInt(payload.quantite || partDoc.data.quantite, 10) || 2);
    const cleanBase = String(payload.cleanBase || partDoc.data.nom || "Pièce").trim();
    const startNumber = Math.max(1, parseInt(payload.startNumber, 10) || 1);
    const batch = db.batch();
    batch.update(partDoc.ref, { nom: `${cleanBase} #${startNumber}`, quantite: 1 });
    const baseClone = sanitizeMutableObject(partDoc.data);
    for (let i = 1; i < qty; i++) {
      batch.set(db.collection("inventory_parts").doc(), {
        ...baseClone, groupId: partDoc.groupId, nom: `${cleanBase} #${startNumber + i}`, quantite: 1
      });
    }
    await batch.commit();
    return { ok: true, action, id: partDoc.id, count: qty };
  }
  if (action === "delete_part") {
    await partDoc.ref.delete();
    return { ok: true, action, deletedId: partDoc.id };
  }
  await partDoc.ref.update(sanitizeMutableObject(payload.updates));
  return { ok: true, action, id: partDoc.id };
}

module.exports = {
  LUTHERIE_PARTS_ACTIONS,
  executeLutheriePartsAction
};
