/**
 * Actions serveur CRUD cloisonnées du pôle Costumerie (`manageWardrobeDomain`) :
 * `wardrobeInventory`, `coutureProjects`, `costumes`, `workshops`,
 * ainsi que `inventory_supplies` / `workshop_tools` restreints aux domaines `costumerie` et `artisanat`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { normalizeToken } = require("./logisticsLutheriePolicyHelper");
const {
  canAccessCostumerie,
  isAllowedWardrobeDomaine
} = require("./wardrobeDomainPolicyHelper");
const {
  assertTenantGroupMatch,
  loadAssociationContext,
  loadGroupScopedDoc,
  sanitizeMutableObject
} = require("./logisticsLutherieSharedHelper");

const WARDROBE_CRUD_SPECS = {
  save_wardrobe_piece: { op: "save", col: "wardrobeInventory", tabId: "wardrobe-pieces", label: "pièce vestiaire", dataKey: "pieceData", idKey: "pieceId" },
  delete_wardrobe_piece: { op: "delete", col: "wardrobeInventory", tabId: "wardrobe-pieces", label: "pièce vestiaire", idKey: "pieceId" },
  create_couture_project: { op: "create", col: "coutureProjects", tabId: "wardrobe-projects", label: "projet couture", dataKey: "projectData" },
  update_couture_project: { op: "update", col: "coutureProjects", tabId: "wardrobe-projects", label: "projet couture", idKey: "projectId", dataKey: "updates" },
  delete_couture_project: { op: "delete", col: "coutureProjects", tabId: "wardrobe-projects", label: "projet couture", idKey: "projectId" },
  create_costume_model: { op: "create", col: "costumes", tabId: "wardrobe-models", label: "modèle costume", dataKey: "costumeData" },
  update_costume_model: { op: "update", col: "costumes", tabId: "wardrobe-models", label: "modèle costume", idKey: "costumeId", dataKey: "updates" },
  delete_costume_model: { op: "delete", col: "costumes", tabId: "wardrobe-models", label: "modèle costume", idKey: "costumeId" },
  create_workshop: { op: "create", col: "workshops", tabId: null, label: "tutoriel atelier", dataKey: "workshopData" },
  update_workshop: { op: "update", col: "workshops", tabId: null, label: "tutoriel atelier", idKey: "workshopId", dataKey: "updates" },
  delete_workshop: { op: "delete", col: "workshops", tabId: null, label: "tutoriel atelier", idKey: "workshopId" }
};

const WARDROBE_SUPPLIES_TOOLS_ACTIONS = new Set([
  "create_wardrobe_supply",
  "update_wardrobe_supply",
  "delete_wardrobe_supply",
  "adjust_wardrobe_supply_stock",
  "create_wardrobe_tool",
  "update_wardrobe_tool",
  "delete_wardrobe_tool"
]);

/** Vérifie l'accès cloisonné Costumerie sur l'association et l'onglet ciblé. */
async function requireCostumerieAccess({ db, groupId, callerData, tabId = null }) {
  const { assocData } = await loadAssociationContext(db, groupId);
  if (!canAccessCostumerie({ callerData, assocData, targetGroupId: groupId, tabId })) {
    throw new HttpsError("permission-denied", "Droits Costumerie insuffisants pour cette action.");
  }
}

/** Valide et résout le `groupId` cible pour une création cloisonnée Costumerie. */
async function authorizeCreateInCostumerie({ db, callerData, payload, fallbackGroupId, isSystemAdmin, tabId }) {
  const rawGroupId = assertTenantGroupMatch({
    callerData,
    targetGroupId: payload.groupId || fallbackGroupId || callerData.groupId,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  await requireCostumerieAccess({ db, groupId: rawGroupId, callerData, tabId });
  return rawGroupId;
}

/** Rejette toute opération sur un document dont le `domaine` n'est ni `costumerie` ni `artisanat`. */
function assertWardrobeDomaine(rawDomaine) {
  if (!isAllowedWardrobeDomaine(rawDomaine)) {
    throw new HttpsError(
      "permission-denied",
      "Cloisonnement domaine : document réservé à la Lutherie ou dépourvu de domaine Costumerie/Artisanat."
    );
  }
}

/** Exécute les actions CRUD Costumerie (`wardrobeInventory`, `coutureProjects`, `costumes`, `workshops`). */
async function executeWardrobeCrudAction({ db, action, payload, callerData, isSystemAdmin }) {
  const spec = WARDROBE_CRUD_SPECS[action];
  if (!spec) return null;
  const nowIso = new Date().toISOString();

  if (spec.op === "create" || (spec.op === "save" && !payload[spec.idKey])) {
    const rawGroupId = await authorizeCreateInCostumerie({
      db, callerData, payload, fallbackGroupId: payload[spec.dataKey]?.groupId, isSystemAdmin, tabId: spec.tabId
    });
    const clean = sanitizeMutableObject(payload[spec.dataKey]);
    const docPayload = spec.col === "wardrobeInventory"
      ? { ...clean, groupId: rawGroupId }
      : { ...clean, groupId: rawGroupId, createdAt: clean.createdAt || nowIso, updatedAt: nowIso };
    const createdRef = await db.collection(spec.col).add(docPayload);
    return { ok: true, action, id: createdRef.id };
  }

  const targetDoc = await loadGroupScopedDoc({
    db,
    collectionName: spec.col,
    docId: payload[spec.idKey],
    callerData,
    payloadGroupId: payload.groupId,
    isSystemAdmin,
    label: spec.label
  });
  await requireCostumerieAccess({ db, groupId: targetDoc.groupId, callerData, tabId: spec.tabId });

  if (spec.op === "delete") {
    await targetDoc.ref.delete();
    return { ok: true, action, deletedId: targetDoc.id };
  }

  const cleanUpdates = sanitizeMutableObject(payload[spec.dataKey]);
  if (spec.col !== "wardrobeInventory") cleanUpdates.updatedAt = nowIso;
  await targetDoc.ref.update(cleanUpdates);
  return { ok: true, action, id: targetDoc.id };
}

/** Exécute les actions matières premières et outillage cloisonnées `costumerie` / `artisanat`. */
async function executeWardrobeSuppliesToolsAction({ db, action, payload, callerData, isSystemAdmin }) {
  const isTool = action.endsWith("_tool");
  const collectionName = isTool ? "workshop_tools" : "inventory_supplies";
  const tabId = isTool ? "wardrobe-tools" : "wardrobe-supplies";

  if (action === "create_wardrobe_supply" || action === "create_wardrobe_tool") {
    const rawGroupId = await authorizeCreateInCostumerie({ db, callerData, payload, isSystemAdmin, tabId });
    const rawDoc = isTool ? payload.toolData : payload.supplyData;
    const requestedDomaine = rawDoc?.domaine;
    if (requestedDomaine !== undefined && requestedDomaine !== null && String(requestedDomaine).trim() !== "") {
      assertWardrobeDomaine(requestedDomaine);
    }
    const targetDomaine = normalizeToken(requestedDomaine) === "artisanat" ? "artisanat" : "costumerie";
    const clean = sanitizeMutableObject(rawDoc);
    const docPayload = isTool
      ? { ...clean, domaine: targetDomaine, groupId: rawGroupId }
      : { ...clean, domaine: targetDomaine, groupId: rawGroupId, quantiteStock: Number(clean.quantiteStock) || 0, seuilCritique: Number(clean.seuilCritique) || 0 };
    const createdRef = await db.collection(collectionName).add(docPayload);
    return { ok: true, action, id: createdRef.id };
  }

  const docId = isTool ? payload.toolId : payload.supplyId;
  const targetDoc = await loadGroupScopedDoc({
    db,
    collectionName,
    docId,
    callerData,
    payloadGroupId: payload.groupId,
    isSystemAdmin,
    label: isTool ? "outil costumerie" : "fourniture costumerie"
  });
  await requireCostumerieAccess({ db, groupId: targetDoc.groupId, callerData, tabId });
  assertWardrobeDomaine(targetDoc.data.domaine);

  if (action === "delete_wardrobe_supply" || action === "delete_wardrobe_tool") {
    await targetDoc.ref.delete();
    return { ok: true, action, deletedId: targetDoc.id };
  }

  if (action === "adjust_wardrobe_supply_stock") {
    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount === 0) {
      throw new HttpsError("invalid-argument", "Variation de stock invalide.");
    }
    await targetDoc.ref.update({ quantiteStock: FieldValue.increment(amount) });
    return { ok: true, action, id: targetDoc.id };
  }

  const cleanUpdates = sanitizeMutableObject(payload.updates);
  if (Object.prototype.hasOwnProperty.call(cleanUpdates, "domaine")) assertWardrobeDomaine(cleanUpdates.domaine);
  await targetDoc.ref.update(cleanUpdates);
  return { ok: true, action, id: targetDoc.id };
}

module.exports = {
  WARDROBE_CRUD_SPECS,
  WARDROBE_SUPPLIES_TOOLS_ACTIONS,
  executeWardrobeCrudAction,
  executeWardrobeSuppliesToolsAction
};
