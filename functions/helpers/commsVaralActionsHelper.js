/**
 * Actions serveur RBAC du Lot 8.1 pour le Varal (`documents`, `varalCategories`,
 * `pinnedWeeklyDocId`) utilisant Firebase Admin v14 modulaire.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const {
  canManageVaralDocument,
  loadTargetAssociation,
  assertSameGroupDoc
} = require("./commsStudioVitrinePolicyHelper");

/** Vérifie le droit Varal sur un contexte documentaire ou lève `permission-denied`. */
function assertVaralAccess(callerData, assocData, targetGroupId, docContext) {
  if (!canManageVaralDocument({ callerData, assocData, targetGroupId, docContext })) {
    throw new HttpsError("permission-denied", "Droits Varal requis pour cette catégorie ou ce pôle.");
  }
}

/** Crée ou met à jour un document Varal (`documents`) avec contrôle strict du pôle et du tenant. */
async function executeSaveVaralDocument({ db, payload, callerData, isSystemAdmin }) {
  const { targetGroupId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  const docId = payload.docId ? String(payload.docId).trim() : null;
  const rawDoc = payload.docData && typeof payload.docData === "object" ? payload.docData : {};
  assertVaralAccess(callerData, assocData, targetGroupId, rawDoc);

  const sanitized = { ...rawDoc, groupId: targetGroupId, updatedAt: new Date().toISOString() };
  if (docId) {
    const ref = db.collection("documents").doc(docId);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "Document Varal introuvable.");
    const existing = snap.data() || {};
    assertSameGroupDoc(existing, targetGroupId, isSystemAdmin, "document Varal");
    assertVaralAccess(callerData, assocData, targetGroupId, existing);
    await ref.update(sanitized);
    return { ok: true, id: docId };
  }

  const created = await db.collection("documents").add({
    ...sanitized,
    dateAjout: sanitized.dateAjout || new Date().toISOString(),
    order: Number.isFinite(Number(sanitized.order)) ? Number(sanitized.order) : 0
  });
  return { ok: true, id: created.id };
}

/** Met à jour le statut, l'ordre, les catégories, l'épinglage Culture ou supprime un document Varal. */
async function executeMutateVaralDocuments({ db, action, payload, callerData, isSystemAdmin }) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);

  if (action === "save_varal_categories") {
    assertVaralAccess(callerData, assocData, targetGroupId, { pole: "general" });
    if (!Array.isArray(payload.varalCategories)) {
      throw new HttpsError("invalid-argument", "varalCategories requis.");
    }
    await db.collection("associations").doc(assocId).set({ varalCategories: payload.varalCategories }, { merge: true });
    return { ok: true };
  }

  if (action === "toggle_weekly_culture_doc") {
    assertVaralAccess(callerData, assocData, targetGroupId, { pole: "pedagogie" });
    const nextPinnedId = payload.pinnedWeeklyDocId ? String(payload.pinnedWeeklyDocId).trim() : null;
    await db.collection("associations").doc(assocId).set({ pinnedWeeklyDocId: nextPinnedId }, { merge: true });
    return { ok: true, pinnedWeeklyDocId: nextPinnedId };
  }

  if (action === "reorder_varal_documents") {
    const items = Array.isArray(payload.items) ? payload.items : [];
    const batch = db.batch();
    for (const item of items) {
      const id = String(item?.id || "").trim();
      if (!id || !Number.isFinite(Number(item?.order))) continue;
      const ref = db.collection("documents").doc(id);
      const snap = await ref.get();
      if (!snap.exists) continue;
      const existing = snap.data() || {};
      assertSameGroupDoc(existing, targetGroupId, isSystemAdmin, "document Varal");
      assertVaralAccess(callerData, assocData, targetGroupId, existing);
      batch.update(ref, { order: Number(item.order) });
    }
    await batch.commit();
    return { ok: true, updatedCount: items.length };
  }

  const docId = payload.docId ? String(payload.docId).trim() : "";
  if (action === "update_varal_document_status") {
    if (!docId) throw new HttpsError("invalid-argument", "docId requis.");
    const ref = db.collection("documents").doc(docId);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "Document Varal introuvable.");
    const existing = snap.data() || {};
    assertSameGroupDoc(existing, targetGroupId, isSystemAdmin, "document Varal");
    assertVaralAccess(callerData, assocData, targetGroupId, existing);
    await ref.update({ isHidden: Boolean(payload.isHidden), isArchived: Boolean(payload.isArchived) });
    return { ok: true, id: docId };
  }

  if (payload.eventId && payload.isEventMediaItem) {
    assertVaralAccess(callerData, assocData, targetGroupId, { pole: "studio" });
    const evRef = db.collection("events").doc(String(payload.eventId).trim());
    const evSnap = await evRef.get();
    if (evSnap.exists) {
      assertSameGroupDoc(evSnap.data(), targetGroupId, isSystemAdmin, "événement Varal");
      await evRef.update({ publierSurVaral: false, albumPhotosUrl: "", lienDepotMedias: "", framaspaceFolder: null });
    }
    const linkedSnap = await db.collection("documents")
      .where("groupId", "==", targetGroupId)
      .where("eventId", "==", String(payload.eventId).trim()).get();
    const batch = db.batch();
    linkedSnap.forEach((d) => batch.delete(d.ref));
    if (!linkedSnap.empty) await batch.commit();
  }

  if (docId && !docId.startsWith("event-media-")) {
    const ref = db.collection("documents").doc(docId);
    const snap = await ref.get();
    if (snap.exists) {
      const existing = snap.data() || {};
      assertSameGroupDoc(existing, targetGroupId, isSystemAdmin, "document Varal");
      assertVaralAccess(callerData, assocData, targetGroupId, existing);
      await ref.delete();
    }
  }
  return { ok: true, deletedId: docId || payload.eventId || null };
}

module.exports = {
  executeSaveVaralDocument,
  executeMutateVaralDocuments
};
