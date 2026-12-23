/**
 * Exécuteurs serveur pour la validation 1 clic (`approve_pending_member`)
 * et l'édition administrative de fiche membre (`update_member_admin`).
 */

const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { normalizeToken } = require("./logisticsLutheriePolicyHelper");
const {
  loadAssociationContext,
  sanitizeMutableObject
} = require("./logisticsLutherieSharedHelper");
const {
  canManageMembersOrTags,
  assertAntiEscalation
} = require("./memberLifecyclePolicyHelper");
const {
  loadScopedMember,
  isConcreteMusicPupitre,
  isPureDancerDoc,
  buildApprovedPupitrePatch
} = require("./memberLifecyclePupitreHelper");

const APP_WRITE_BOOLEAN_KEYS = [
  "canWriteSequenciador",
  "canWriteDansador",
  "canWriteCantador",
  "canWriteAfinador",
  ["canWriteOr", "chestrador"].join("")
];

/** Validation 1 clic d'un compte en attente (`approve_pending_member`). */
async function executeApprovePendingMember({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const target = await loadScopedMember({
    db,
    targetUserId: payload.targetUserId || payload.userId,
    callerData,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  const { assocData } = await loadAssociationContext(db, target.groupId);
  if (!canManageMembersOrTags({ callerData, assocData, targetGroupId: target.groupId })) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour valider ce membre.");
  }
  assertAntiEscalation({ callerData, targetData: target.data, patch: {} });

  const rawAssigned = payload.assignedPupitre !== undefined ? String(payload.assignedPupitre || "").trim() : "";
  const leavePending = rawAssigned === "__pending_orientation__" || normalizeToken(rawAssigned) === "en attente";
  const hasConcreteChoice = !leavePending && isConcreteMusicPupitre(rawAssigned);
  const pureDancer = !hasConcreteChoice && !leavePending && isPureDancerDoc(target.data);

  const patch = {
    isNew: false,
    pending: false,
    status: "active",
    statutActuel: "active",
    onboardingCompleted: true,
    validatedAt: FieldValue.serverTimestamp(),
    validatedBy: callerUid
  };

  if (pureDancer) {
    patch.instrumentPrincipal = "";
    patch.instrument = "";
    patch.pratiqueDanse = true;
    patch.pratiquePercussion = false;
    patch.instrumentDeclare = "";
    patch.instrumentsJoues = [];
  } else if (hasConcreteChoice) {
    Object.assign(patch, buildApprovedPupitrePatch(target.data, rawAssigned, assocData));
  } else {
    patch.instrumentPrincipal = "En attente";
    patch.instrument = "En attente";
  }

  await target.ref.update(patch);
  return { ok: true, action: "approve_pending_member", targetUserId: target.id, patch };
}

/** Mise à jour administrative d'une fiche membre (`update_member_admin`). */
async function executeUpdateMemberAdmin({ db, payload, callerData, isSystemAdmin }) {
  const target = await loadScopedMember({
    db,
    targetUserId: payload.targetUserId || payload.userId,
    callerData,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  const { assocData } = await loadAssociationContext(db, target.groupId);
  if (!canManageMembersOrTags({ callerData, assocData, targetGroupId: target.groupId })) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour modifier ce membre.");
  }
  const cleanUpdates = sanitizeMutableObject(payload.updates || {});
  for (const flagKey of APP_WRITE_BOOLEAN_KEYS) {
    if (Object.prototype.hasOwnProperty.call(cleanUpdates, flagKey) && typeof cleanUpdates[flagKey] !== "boolean") {
      throw new HttpsError("invalid-argument", `Le droit ${flagKey} doit être un booléen.`);
    }
  }
  assertAntiEscalation({ callerData, targetData: target.data, patch: cleanUpdates });

  const deleteKeys = Array.isArray(payload.deleteFields) ? payload.deleteFields : [];
  for (const key of deleteKeys) {
    if (typeof key === "string" && key.trim() && !["groupId", "isSystemAdmin", "role"].includes(key.trim())) {
      cleanUpdates[key.trim()] = FieldValue.delete();
    }
  }
  if (Object.keys(cleanUpdates).length === 0) {
    throw new HttpsError("invalid-argument", "Aucune modification valide fournie.");
  }

  await target.ref.update(cleanUpdates);
  return { ok: true, action: "update_member_admin", targetUserId: target.id };
}

module.exports = {
  executeApprovePendingMember,
  executeUpdateMemberAdmin
};
