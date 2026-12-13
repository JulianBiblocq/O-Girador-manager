/**
 * Exécuteurs serveur pour la création manuelle d'adhérent (`create_manual_member`)
 * et la gestion du statut (`set_member_status` : archivage, réactivation, suppression).
 */

const { FieldValue } = require("firebase-admin/firestore");
const { HttpsError } = require("firebase-functions/v2/https");
const { normalizeToken, normalizeGroupId } = require("./logisticsLutheriePolicyHelper");
const { assertTenantGroupMatch, loadAssociationContext } = require("./logisticsLutherieSharedHelper");
const {
  canManageMembersOrTags,
  isExecutiveCaller,
  assertAntiEscalation
} = require("./memberLifecyclePolicyHelper");
const { loadScopedMember, isConcreteMusicPupitre } = require("./memberLifecyclePupitreHelper");

/** Création manuelle d'un membre par le Bureau / Secrétariat (`create_manual_member`). */
async function executeCreateManualMember({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const resolvedGroupId = assertTenantGroupMatch({
    callerData,
    targetGroupId: payload.groupId || callerData.groupId,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  const { assocData } = await loadAssociationContext(db, resolvedGroupId);
  if (!canManageMembersOrTags({ callerData, assocData, targetGroupId: resolvedGroupId })) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour créer un membre manuellement.");
  }
  const raw = payload.memberData && typeof payload.memberData === "object" ? payload.memberData : {};
  const prenom = String(raw.prenom || "").trim();
  const nom = String(raw.nom || "").trim();
  if (!prenom || !nom) {
    throw new HttpsError("invalid-argument", "Le prénom et le nom sont obligatoires.");
  }

  const mainInst = String(raw.instrument || "").trim();
  const isPaid = Boolean(raw.cotisationAjour);
  const nowIso = new Date().toISOString();
  const memberDoc = {
    prenom,
    nom,
    email: String(raw.email || "").trim().toLowerCase(),
    telephone: String(raw.telephone || "").trim(),
    pratiquePercussion: raw.pratiquePercussion !== undefined ? Boolean(raw.pratiquePercussion) : true,
    pratiqueDanse: Boolean(raw.pratiqueDanse),
    instrument: mainInst,
    instrumentPrincipal: mainInst,
    instrumentsJoues: isConcreteMusicPupitre(mainInst) ? [mainInst] : [],
    cotisationAjour: isPaid,
    paymentStatus: isPaid ? "paid" : "unpaid",
    cotisationStatus: isPaid ? "payee" : "non_payee",
    isCotisationExoneree: false,
    statutActuel: "active",
    status: "active",
    isNew: false,
    onboardingCompleted: true,
    role: "membre",
    tags: ["Inscrit manuellement"],
    groupId: resolvedGroupId,
    isManualEntry: true,
    createdAt: nowIso,
    createdBy: callerUid,
    dateCreationManuelle: nowIso
  };

  const docRef = db.collection("users").doc();
  await docRef.set(memberDoc);
  return { ok: true, action: "create_manual_member", id: docRef.id, member: { id: docRef.id, ...memberDoc } };
}

/** Archivage, réactivation ou suppression de compte (`set_member_status`). */
async function executeSetMemberStatus({ db, payload, callerData, isSystemAdmin }) {
  const mode = normalizeToken(payload.mode);
  if (!["archive", "unarchive", "delete"].includes(mode)) {
    throw new HttpsError("invalid-argument", "Mode de statut membre invalide.");
  }
  const target = await loadScopedMember({
    db,
    targetUserId: payload.targetUserId || payload.userId,
    callerData,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  const { assocData } = await loadAssociationContext(db, target.groupId);
  if (!canManageMembersOrTags({ callerData, assocData, targetGroupId: target.groupId })) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour modifier le statut de ce membre.");
  }
  assertAntiEscalation({ callerData, targetData: target.data, patch: {} });

  if (mode === "delete") {
    const isPending = target.data.isNew === true ||
      target.data.status === "pending" ||
      target.data.statutActuel === "pending";
    if (!isPending && !isExecutiveCaller(callerData)) {
      throw new HttpsError("permission-denied", "Seul l'Exécutif peut supprimer un compte membre actif.");
    }
    await target.ref.delete();
    return { ok: true, action: "set_member_status", mode: "delete", deletedId: target.id };
  }

  const isArchive = mode === "archive";
  const statusPatch = isArchive
    ? { statutActuel: "archived", status: "archived", isArchived: true, archivedAt: FieldValue.serverTimestamp() }
    : { statutActuel: "active", status: "active", isArchived: false, unarchivedAt: FieldValue.serverTimestamp() };
  await target.ref.update(statusPatch);

  const affectedIds = [target.id];
  if (isArchive || payload.reactivateDependents !== false) {
    const depSnap = await db.collection("users").where("managedBy", "==", target.id).get();
    for (const depDoc of depSnap.docs) {
      if (normalizeGroupId(depDoc.data()?.groupId) === normalizeGroupId(target.groupId)) {
        await depDoc.ref.update(statusPatch);
        affectedIds.push(depDoc.id);
      }
    }
  }
  return { ok: true, action: "set_member_status", mode, targetUserId: target.id, affectedIds };
}

module.exports = {
  executeCreateManualMember,
  executeSetMemberStatus
};
