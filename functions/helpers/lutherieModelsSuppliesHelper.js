/**
 * Actions serveur Lutherie pour `inventory_supplies` et `workshop_tools` (`manageLogisticsLutherie`).
 * Impose le cloisonnement strict par `domaine` : rejette toute écriture ciblant un document
 * `costumerie` ou `artisanat`, force `domaine: 'lutherie'` à la création et traite les anciens
 * documents sans champ `domaine` comme relevant de la Lutherie.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const {
  canAccessLutherie,
  isAllowedLutherieDomaine
} = require("./logisticsLutheriePolicyHelper");
const {
  assertTenantGroupMatch,
  loadAssociationContext,
  loadGroupScopedDoc,
  sanitizeMutableObject
} = require("./logisticsLutherieSharedHelper");

const LUTHERIE_SUPPLIES_TOOLS_ACTIONS = new Set([
  "create_supply",
  "update_supply",
  "delete_supply",
  "adjust_supply_stock",
  "create_tool",
  "update_tool",
  "delete_tool"
]);

/** Vérifie l'accès cloisonné Lutherie sur `inventory-supplies` ou `workshop-tools`. */
async function requireSupplyToolAccess({ db, groupId, callerData, tabId }) {
  const { assocData } = await loadAssociationContext(db, groupId);
  if (!canAccessLutherie({ callerData, assocData, targetGroupId: groupId, tabId })) {
    throw new HttpsError("permission-denied", "Droits Lutherie insuffisants pour les fournitures/outils.");
  }
}

/** Rejette toute opération ciblant un document marqué `costumerie` ou `artisanat`. */
function assertLutherieDomaine(rawDomaine) {
  if (!isAllowedLutherieDomaine(rawDomaine)) {
    throw new HttpsError("permission-denied", "Cloisonnement domaine : document hors périmètre Lutherie.");
  }
}

/** Exécute les actions CRUD matières premières et outillage de la Lutherie. */
async function executeLutherieSuppliesToolsAction({ db, action, payload, callerData, isSystemAdmin }) {
  const isTool = action.endsWith("_tool");
  const collectionName = isTool ? "workshop_tools" : "inventory_supplies";
  const tabId = isTool ? "workshop-tools" : "inventory-supplies";

  if (action === "create_supply" || action === "create_tool") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    await requireSupplyToolAccess({ db, groupId: rawGroupId, callerData, tabId });
    const rawDoc = isTool ? payload.toolData : payload.supplyData;
    assertLutherieDomaine(rawDoc?.domaine);
    const clean = sanitizeMutableObject(rawDoc);
    const docPayload = isTool
      ? { ...clean, domaine: "lutherie", groupId: rawGroupId }
      : {
          ...clean,
          domaine: "lutherie",
          groupId: rawGroupId,
          quantiteStock: Number(clean.quantiteStock) || 0,
          seuilCritique: Number(clean.seuilCritique) || 0
        };
    const createdRef = await db.collection(collectionName).add(docPayload);
    return { ok: true, action, id: createdRef.id };
  }

  const docId = isTool ? payload.toolId : payload.supplyId;
  const targetDoc = await loadGroupScopedDoc({
    db, collectionName, docId, callerData, payloadGroupId: payload.groupId, isSystemAdmin,
    label: isTool ? "outil" : "fourniture"
  });
  await requireSupplyToolAccess({ db, groupId: targetDoc.groupId, callerData, tabId });
  assertLutherieDomaine(targetDoc.data.domaine);

  if (action === "delete_supply" || action === "delete_tool") {
    await targetDoc.ref.delete();
    return { ok: true, action, deletedId: targetDoc.id };
  }
  if (action === "adjust_supply_stock") {
    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount === 0) {
      throw new HttpsError("invalid-argument", "Variation de stock invalide.");
    }
    await targetDoc.ref.update({ quantiteStock: FieldValue.increment(amount) });
    return { ok: true, action, id: targetDoc.id };
  }

  const cleanUpdates = sanitizeMutableObject(payload.updates);
  if (Object.prototype.hasOwnProperty.call(cleanUpdates, "domaine")) {
    assertLutherieDomaine(cleanUpdates.domaine);
  }
  await targetDoc.ref.update(cleanUpdates);
  return { ok: true, action, id: targetDoc.id };
}

module.exports = {
  LUTHERIE_SUPPLIES_TOOLS_ACTIONS,
  executeLutherieSuppliesToolsAction
};
