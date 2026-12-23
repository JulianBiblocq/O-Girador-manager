/**
 * Actions serveur Lutherie (Projets & Validation d'atelier) pour `manageLogisticsLutherie` :
 * CRUD `inventory_projects`, baptême atomique d'instrument (`inventory` + `inventory_parts`
 * + `inventory_projects`) et validation/retouche d'étape (`canValidateWorkshopSteps`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const {
  normalizeGroupId,
  canAccessLutherie,
  canValidateWorkshopStep
} = require("./logisticsLutheriePolicyHelper");
const {
  assertDocId,
  assertTenantGroupMatch,
  loadAssociationContext,
  loadGroupScopedDoc,
  sanitizeMutableObject
} = require("./logisticsLutherieSharedHelper");
const { sanitizeLutherieSpecPayload } = require("./logisticsActionsHelper");

const LUTHERIE_PROJECT_ACTIONS = new Set([
  "create_project",
  "update_project",
  "delete_project",
  "baptize_project_instrument",
  "validate_workshop_step"
]);

/** Exige l'accès cloisonné Lutherie sur l'onglet `inventory-projects`. */
async function requireProjectLutherieAccess({ db, groupId, callerData }) {
  const { assocData } = await loadAssociationContext(db, groupId);
  if (!canAccessLutherie({ callerData, assocData, targetGroupId: groupId, tabId: "inventory-projects" })) {
    throw new HttpsError("permission-denied", "Droits Lutherie insuffisants pour les chantiers.");
  }
}

/** Exécute la validation ou demande de retouche d'une étape d'atelier (`canValidateWorkshopSteps`). */
async function executeValidateWorkshopStep({ db, payload, callerData, isSystemAdmin }) {
  const partId = payload.partId ? String(payload.partId).trim() : "";
  const projectId = payload.projectId ? String(payload.projectId).trim() : "";
  if (!partId && !projectId) {
    throw new HttpsError("invalid-argument", "Identifiant de pièce ou de projet requis.");
  }

  let groupId = "";
  let partRef = null;
  let projRef = null;
  if (partId) {
    const loaded = await loadGroupScopedDoc({
      db, collectionName: "inventory_parts", docId: partId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "pièce détachée"
    });
    partRef = loaded.ref;
    groupId = loaded.groupId;
  }
  if (projectId) {
    const loaded = await loadGroupScopedDoc({
      db, collectionName: "inventory_projects", docId: projectId,
      callerData, payloadGroupId: groupId || payload.groupId, isSystemAdmin, label: "projet d'atelier"
    });
    projRef = loaded.ref;
    groupId = groupId || loaded.groupId;
  }

  const { assocData } = await loadAssociationContext(db, groupId);
  if (!canValidateWorkshopStep({ callerData, assocData, targetGroupId: groupId })) {
    throw new HttpsError("permission-denied", "Permission canValidateWorkshopSteps requise.");
  }

  const batch = db.batch();
  if (partRef && payload.partUpdates && typeof payload.partUpdates === "object") {
    batch.update(partRef, sanitizeMutableObject(payload.partUpdates));
  }
  if (projRef && payload.projectUpdates && typeof payload.projectUpdates === "object") {
    batch.update(projRef, { ...sanitizeMutableObject(payload.projectUpdates), updatedAt: FieldValue.serverTimestamp() });
  }
  await batch.commit();
  return { ok: true, action: "validate_workshop_step", partId: partId || null, projectId: projectId || null };
}

/** Exécute les actions Projets d'atelier, Baptême d'instrument et Validation d'étape. */
async function executeLutherieProjectAction({ db, action, payload, callerData, isSystemAdmin }) {
  if (action === "validate_workshop_step") {
    return executeValidateWorkshopStep({ db, payload, callerData, isSystemAdmin });
  }
  if (action === "create_project") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || payload.projectData?.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    await requireProjectLutherieAccess({ db, groupId: rawGroupId, callerData });
    const clean = sanitizeMutableObject(payload.projectData);
    const createdRef = await db.collection("inventory_projects").add({
      ...clean,
      groupId: rawGroupId,
      artisanId: clean.artisanId || null,
      artisanNom: clean.artisanNom || null,
      statut: clean.statut || "En cours",
      piecesAssignees: Array.isArray(clean.piecesAssignees) ? clean.piecesAssignees : [],
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    return { ok: true, action, id: createdRef.id };
  }

  const proj = await loadGroupScopedDoc({
    db, collectionName: "inventory_projects", docId: payload.projectId,
    callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "projet d'atelier"
  });
  await requireProjectLutherieAccess({ db, groupId: proj.groupId, callerData });

  if (action === "delete_project") {
    await proj.ref.delete();
    return { ok: true, action, deletedId: proj.id };
  }
  if (action === "update_project") {
    await proj.ref.update({ ...sanitizeMutableObject(payload.updates), updatedAt: FieldValue.serverTimestamp() });
    return { ok: true, action, id: proj.id };
  }

  // baptize_project_instrument : création instrument + liaison pièces + clôture projet
  const partIds = Array.isArray(payload.assignedPartsIds) ? payload.assignedPartsIds : [];
  const batch = db.batch();
  const newInstRef = db.collection("inventory").doc();
  const nowIso = new Date().toISOString();
  const cleanInst = sanitizeMutableObject(payload.instrumentData);
  if (Object.prototype.hasOwnProperty.call(cleanInst, "lutherieSpec")) {
    cleanInst.lutherieSpec = sanitizeLutherieSpecPayload(cleanInst.lutherieSpec, null, { instrumentType: cleanInst.type });
  }
  batch.set(newInstRef, {
    ...cleanInst,
    groupId: proj.groupId,
    nomenclature: partIds,
    createdAt: nowIso
  });
  for (const rawPid of partIds) {
    const pRef = db.collection("inventory_parts").doc(assertDocId(rawPid, "pièce détachée"));
    const pSnap = await pRef.get();
    if (!pSnap.exists || normalizeGroupId(pSnap.data()?.groupId) !== normalizeGroupId(proj.groupId)) {
      throw new HttpsError("permission-denied", "Pièce détachée hors association autorisée.");
    }
    batch.update(pRef, { status: "Assemble", instrumentAssocie_id: newInstRef.id });
  }
  batch.update(proj.ref, { status: "termine", statut: "Terminé", statutProjet: "termine", updatedAt: nowIso });
  await batch.commit();
  return { ok: true, action, instrumentId: newInstRef.id, projectId: proj.id };
}

module.exports = {
  LUTHERIE_PROJECT_ACTIONS,
  executeLutherieProjectAction
};
