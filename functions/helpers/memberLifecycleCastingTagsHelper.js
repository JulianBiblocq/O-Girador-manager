/**
 * Exécuteurs serveur pour le Casting Mestria (`assign_member_casting`)
 * et la gestion des étiquettes (`manage_tags`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { normalizeToken, normalizeGroupId } = require("./logisticsLutheriePolicyHelper");
const {
  assertDocId,
  assertTenantGroupMatch,
  loadAssociationContext
} = require("./logisticsLutherieSharedHelper");
const {
  canManageMembersOrTags,
  canManageMemberCasting,
  assertAntiEscalation
} = require("./memberLifecyclePolicyHelper");
const { loadScopedMember, isConcreteMusicPupitre } = require("./memberLifecyclePupitreHelper");

const ALLOWED_CASTING_KEYS = new Set([
  "instrument", "instrumentPrincipal", "instrumentSecondaire", "instrumentSaison",
  "instrumentsJoues", "niveau", "niveauMusique", "niveauDanse", "niveauxParInstrument",
  "pratiqueDanse", "pratiquePercussion", "specialitesPupitres", "competencesAlfaia",
  "sousInstrument", "attributionCaixa", "attributionCaixas", "dispoSecoursInstruments",
  "disponibleSecours", "poursuiteInstrumentPrincipal", "ancienInstrumentRenfort",
  "souhaiteChangerInstrument", "voeuxInstruments", "voeuPrincipal", "voeuSecondaire",
  "voeuTertiaire", "instrumentDeclare", "isNew", "pending", "status", "statutActuel"
]);

/** Exécute une affectation artistique Casting (`assign_member_casting`). */
async function executeAssignMemberCasting({ db, payload, callerData, isSystemAdmin }) {
  const target = await loadScopedMember({
    db,
    targetUserId: payload.targetUserId || payload.userId,
    callerData,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  const { assocData } = await loadAssociationContext(db, target.groupId);
  if (!canManageMemberCasting({ callerData, assocData, targetGroupId: target.groupId })) {
    throw new HttpsError("permission-denied", "Droits Mestria / Casting requis.");
  }

  const rawUpdates = payload.updates && typeof payload.updates === "object" ? payload.updates : {};
  const safePatch = {};
  for (const [k, v] of Object.entries(rawUpdates)) {
    if (v === undefined) continue;
    if (ALLOWED_CASTING_KEYS.has(k) || k.startsWith("niveauxParInstrument.")) {
      safePatch[k] = v;
    }
  }
  if (isConcreteMusicPupitre(safePatch.instrumentPrincipal) && safePatch.instrumentDeclare === undefined) {
    safePatch.instrumentDeclare = "";
  }
  if (Object.keys(safePatch).length === 0) {
    throw new HttpsError("invalid-argument", "Aucune donnée artistique valide fournie.");
  }

  await target.ref.update(safePatch);
  return { ok: true, action: "assign_member_casting", targetUserId: target.id, patch: safePatch };
}

/** Exécute la gestion des étiquettes d'association ou d'un membre (`manage_tags`). */
async function executeManageTags({ db, payload, callerData, isSystemAdmin }) {
  const operation = normalizeToken(payload.operation || "save_association_tags");
  const resolvedGroupId = assertTenantGroupMatch({
    callerData,
    targetGroupId: payload.groupId || callerData.groupId,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  const { assocRef, assocData } = await loadAssociationContext(db, resolvedGroupId);
  if (!canManageMembersOrTags({ callerData, assocData, targetGroupId: resolvedGroupId })) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour gérer les étiquettes.");
  }

  if (operation === "set_member_tags") {
    const cleanId = assertDocId(payload.targetUserId || payload.userId, "membre");
    const targetRef = db.collection("users").doc(cleanId);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) {
      throw new HttpsError("not-found", "Profil membre introuvable.");
    }
    const targetData = targetSnap.data() || {};
    if (!isSystemAdmin && normalizeGroupId(targetData.groupId) !== normalizeGroupId(resolvedGroupId)) {
      throw new HttpsError("permission-denied", "Accès refusé : membre d'une autre association.");
    }
    assertAntiEscalation({ callerData, targetData, patch: {} });
    const nextTags = Array.isArray(payload.tags) ? payload.tags : [];
    await targetRef.update({ tags: nextTags });
    return { ok: true, action: "manage_tags", operation, targetUserId: cleanId, tags: nextTags };
  }

  if (!Array.isArray(payload.tagsDisponibles)) {
    throw new HttpsError("invalid-argument", "Liste tagsDisponibles invalide.");
  }
  await assocRef.set({ tagsDisponibles: payload.tagsDisponibles }, { merge: true });
  return { ok: true, action: "manage_tags", operation: "save_association_tags", count: payload.tagsDisponibles.length };
}

module.exports = {
  executeAssignMemberCasting,
  executeManageTags
};
