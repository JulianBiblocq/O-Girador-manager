/**
 * Actions serveur Lutherie pour `instrument_models` (`manageLogisticsLutherie`) :
 * CRUD modèles, publication communautaire avec prime Points d'Axé (`contributionPoints`)
 * et import batch de pack modèle + fournitures/outils `domaine: 'lutherie'`.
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

const LUTHERIE_MODELS_ACTIONS = new Set([
  "create_instrument_model",
  "update_instrument_model",
  "delete_instrument_model",
  "toggle_model_public",
  "import_model_bundle"
]);

/** Vérifie l'accès cloisonné au pôle Lutherie sur l'onglet `instrument-models`. */
function assertModelAccess({ callerData, assocData, targetGroupId }) {
  if (!canAccessLutherie({ callerData, assocData, targetGroupId, tabId: "instrument-models" })) {
    throw new HttpsError("permission-denied", "Droits Lutherie insuffisants pour les modèles d'instruments.");
  }
}

/** Exécute les actions CRUD, publication et import batch des modèles d'instruments. */
async function executeLutherieModelsAction({ db, action, payload, callerData, callerUid, isSystemAdmin }) {
  if (action === "create_instrument_model") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || payload.modelData?.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    const { assocData } = await loadAssociationContext(db, rawGroupId);
    assertModelAccess({ callerData, assocData, targetGroupId: rawGroupId });
    const clean = sanitizeMutableObject(payload.modelData);
    const createdRef = await db.collection("instrument_models").add({
      ...clean,
      groupId: rawGroupId,
      parts: Array.isArray(clean.parts) ? clean.parts : [],
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    return { ok: true, action, id: createdRef.id };
  }

  if (action === "import_model_bundle") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    const { assocData } = await loadAssociationContext(db, rawGroupId);
    assertModelAccess({ callerData, assocData, targetGroupId: rawGroupId });
    const batch = db.batch();
    const modelRef = db.collection("instrument_models").doc();
    batch.set(modelRef, {
      ...sanitizeMutableObject(payload.modelData),
      groupId: rawGroupId,
      importedAt: new Date().toISOString()
    });
    for (const sup of Array.isArray(payload.supplies) ? payload.supplies : []) {
      if (!isAllowedLutherieDomaine(sup?.domaine)) {
        throw new HttpsError("permission-denied", "Cloisonnement domaine : fourniture hors périmètre Lutherie.");
      }
      batch.set(db.collection("inventory_supplies").doc(), {
        ...sanitizeMutableObject(sup),
        groupId: rawGroupId,
        domaine: "lutherie",
        quantiteStock: Number(sup?.quantiteStock) || 0,
        seuilCritique: Number(sup?.seuilCritique) || 5
      });
    }
    for (const tool of Array.isArray(payload.tools) ? payload.tools : []) {
      if (!isAllowedLutherieDomaine(tool?.domaine)) {
        throw new HttpsError("permission-denied", "Cloisonnement domaine : outil hors périmètre Lutherie.");
      }
      batch.set(db.collection("workshop_tools").doc(), {
        ...sanitizeMutableObject(tool),
        groupId: rawGroupId,
        domaine: "lutherie",
        isResident: typeof tool?.isResident !== "undefined" ? Boolean(tool.isResident) : true
      });
    }
    await batch.commit();
    return { ok: true, action, modelId: modelRef.id };
  }

  const modelDoc = await loadGroupScopedDoc({
    db, collectionName: "instrument_models", docId: payload.modelId,
    callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "modèle d'instrument"
  });
  const { assocRef, assocSnap, assocData } = await loadAssociationContext(db, modelDoc.groupId);
  assertModelAccess({ callerData, assocData, targetGroupId: modelDoc.groupId });

  if (action === "delete_instrument_model") {
    await modelDoc.ref.delete();
    return { ok: true, action, deletedId: modelDoc.id };
  }
  if (action === "update_instrument_model") {
    await modelDoc.ref.update({ ...sanitizeMutableObject(payload.updates), updatedAt: FieldValue.serverTimestamp() });
    return { ok: true, action, id: modelDoc.id };
  }

  // toggle_model_public : bascule + prime Points d'Axé (+25 contributionPoints)
  const nextPublic = modelDoc.data.isPublic !== true;
  const updates = {
    isPublic: nextPublic,
    publicationStatus: nextPublic ? "published" : "draft",
    tier: modelDoc.data.tier || "lutherie",
    updatedAt: FieldValue.serverTimestamp()
  };
  let rewardAwarded = false;
  if (nextPublic) {
    updates.authorGroupId = modelDoc.groupId;
    updates.authorName = assocData.name || assocData.nom || "Association";
    updates.authorUid = callerUid || modelDoc.data.authorUid || null;
    if (!modelDoc.data.rewardClaimed) {
      updates.rewardClaimed = true;
      rewardAwarded = true;
    }
  }
  const batch = db.batch();
  batch.update(modelDoc.ref, updates);
  if (rewardAwarded) {
    if (assocSnap.exists) batch.update(assocRef, { contributionPoints: FieldValue.increment(25) });
    else batch.set(assocRef, { contributionPoints: FieldValue.increment(25) }, { merge: true });
  }
  await batch.commit();
  return { ok: true, action, id: modelDoc.id, isPublic: nextPublic, rewardAwarded };
}

module.exports = {
  LUTHERIE_MODELS_ACTIONS,
  executeLutherieModelsAction
};
