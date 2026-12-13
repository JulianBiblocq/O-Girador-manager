/**
 * Mises à jour pédagogiques Mestre sur `parcours`, `aisance` et métadonnées autorisées `presets` (Lot 7.2).
 * Protège strictement la structure JSON musicale attendue par `Sequenciador`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { normalizeGroupId } = require("./logisticsLutheriePolicyHelper");
const { assertSameGroupDoc } = require("./mestriaPedagogyPolicyHelper");
const { requirePedagogyScope } = require("./mestriaPedagogyAdminActionsHelper");

const ALLOWED_PRESET_PEDAGOGY_FIELDS = [
  "pedagogyNotes",
  "difficulty",
  "associatedSignalId",
  "signalOverrides",
  "excludeFromPedagogy",
  "isHidden",
  "tagsPedagogie",
  "pedagogyMeta"
];

/** Exécute les mutations pédagogiques Mestre sur `parcours`, `aisance` et métadonnées `presets`. */
async function executeUpdatePedagogyRecords({ db, action, payload, callerData, isSystemAdmin }) {
  const { targetGroupId } = await requirePedagogyScope({
    db,
    payload,
    callerData,
    tabId: "mestre-pedagogy-dashboard"
  });
  const targetNorm = normalizeGroupId(targetGroupId);

  if (action === "reset_group_evaluations") {
    const snap = await db.collection("users").where("groupId", "==", targetGroupId).get();
    let count = 0;
    for (const uDoc of snap.docs) {
      if (normalizeGroupId(uDoc.data()?.groupId) !== targetNorm) continue;
      await db.collection("users").doc(uDoc.id).collection("parcours").doc(targetGroupId)
        .set({ evaluations: {} }, { merge: true });
      count += 1;
    }
    return { ok: true, resetCount: count };
  }

  if (action === "update_member_parcours_pedagogy" || action === "update_member_aisance_pedagogy") {
    const targetUserId = String(payload?.targetUserId || "").trim();
    if (!targetUserId) {
      throw new HttpsError("invalid-argument", "targetUserId manquant.");
    }
    const uSnap = await db.collection("users").doc(targetUserId).get();
    if (!uSnap.exists) {
      throw new HttpsError("not-found", "Membre cible introuvable.");
    }
    assertSameGroupDoc(uSnap.data(), targetGroupId, isSystemAdmin, "membre");

    if (action === "update_member_parcours_pedagogy") {
      const patch = payload?.parcoursPatch && typeof payload.parcoursPatch === "object"
        ? payload.parcoursPatch
        : {};
      await db.collection("users").doc(targetUserId).collection("parcours").doc(targetGroupId)
        .set(patch, { merge: true });
      return { ok: true, targetUserId };
    }

    const docId = String(payload?.aisanceDocId || "").trim();
    const aisancePatch = payload?.aisancePatch && typeof payload.aisancePatch === "object"
      ? payload.aisancePatch
      : null;
    if (!docId || !aisancePatch) {
      throw new HttpsError("invalid-argument", "aisanceDocId ou aisancePatch manquant.");
    }
    await db.collection("users").doc(targetUserId).collection("aisance").doc(docId)
      .set({ ...aisancePatch, groupId: targetNorm, lastUpdated: Date.now() }, { merge: true });
    return { ok: true, targetUserId, aisanceDocId: docId };
  }

  if (action === "update_preset_pedagogy_meta") {
    const presetId = String(payload?.presetId || "").trim();
    const rawMeta = payload?.meta && typeof payload.meta === "object" ? payload.meta : null;
    if (!presetId || !rawMeta) {
      throw new HttpsError("invalid-argument", "presetId ou meta manquant.");
    }
    const presetRef = db.collection("presets").doc(presetId);
    const presetSnap = await presetRef.get();
    if (!presetSnap.exists) {
      throw new HttpsError("not-found", "Preset introuvable.");
    }
    assertSameGroupDoc(presetSnap.data(), targetGroupId, isSystemAdmin, "preset");

    const safePatch = {};
    for (const key of ALLOWED_PRESET_PEDAGOGY_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(rawMeta, key)) {
        safePatch[key] = rawMeta[key];
      }
    }
    if (Object.keys(safePatch).length === 0) {
      throw new HttpsError("invalid-argument", "Aucun champ pédagogique autorisé sur ce preset.");
    }
    safePatch.updatedAt = new Date().toISOString();
    await presetRef.update(safePatch);
    return { ok: true, presetId, updatedKeys: Object.keys(safePatch) };
  }

  throw new HttpsError("invalid-argument", `Action pédagogique inconnue : ${action}`);
}

module.exports = {
  ALLOWED_PRESET_PEDAGOGY_FIELDS,
  executeUpdatePedagogyRecords
};
