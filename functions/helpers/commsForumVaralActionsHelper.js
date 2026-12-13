/**
 * Actions serveur RBAC du Lot 8.1 pour le Porte-Voix (`forum_channels`)
 * et réexport des actions Varal (`commsVaralActionsHelper.js`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const {
  canManageForumChannels,
  loadTargetAssociation,
  assertSameGroupDoc
} = require("./commsStudioVitrinePolicyHelper");
const {
  executeSaveVaralDocument,
  executeMutateVaralDocuments
} = require("./commsVaralActionsHelper");

/** Vérifie le droit Forum Channels ou lève `permission-denied`. */
function assertForumAccess(callerData, assocData, targetGroupId) {
  if (!canManageForumChannels({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits de gestion des salons Porte-Voix requis.");
  }
}

/** Crée ou met à jour un salon Porte-Voix (`forum_channels`). */
async function executeSaveForumChannel({ db, payload, callerData, isSystemAdmin }) {
  const { targetGroupId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  assertForumAccess(callerData, assocData, targetGroupId);

  const channelId = payload.channelId ? String(payload.channelId).trim() : null;
  const raw = payload.channelData && typeof payload.channelData === "object" ? payload.channelData : {};
  const cleanName = String(raw.name || "").trim();
  if (!cleanName) throw new HttpsError("invalid-argument", "Nom du salon requis.");

  const nowIso = new Date().toISOString();
  const data = {
    groupId: targetGroupId,
    name: cleanName,
    parentId: raw.parentId || null,
    readRoles: Array.isArray(raw.readRoles) && raw.readRoles.length > 0 ? raw.readRoles : ["all"],
    writeRoles: Array.isArray(raw.writeRoles) && raw.writeRoles.length > 0 ? raw.writeRoles : ["all"],
    readOnlyForMembers: Boolean(raw.readOnlyForMembers),
    updatedAt: nowIso
  };
  if (raw.order !== undefined && Number.isFinite(Number(raw.order))) data.order = Number(raw.order);
  if (raw.isTransparent !== undefined) data.isTransparent = Boolean(raw.isTransparent);

  if (channelId) {
    const ref = db.collection("forum_channels").doc(channelId);
    const snap = await ref.get();
    if (snap.exists) {
      assertSameGroupDoc(snap.data(), targetGroupId, isSystemAdmin, "salon Porte-Voix");
      await ref.update(data);
    } else {
      await ref.set({ ...data, createdAt: nowIso }, { merge: true });
    }
    return { ok: true, id: channelId };
  }

  const created = await db.collection("forum_channels").add({ ...data, createdAt: nowIso });
  return { ok: true, id: created.id };
}

/** Réordonne atomiquement des salons Porte-Voix du même `groupId`. */
async function executeReorderForumChannels({ db, payload, callerData, isSystemAdmin }) {
  const { targetGroupId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  assertForumAccess(callerData, assocData, targetGroupId);

  const items = Array.isArray(payload.items) ? payload.items : [];
  if (items.length === 0) return { ok: true, updatedCount: 0 };
  const batch = db.batch();
  let updatedCount = 0;
  for (const item of items) {
    const id = String(item?.id || "").trim();
    if (!id || !Number.isFinite(Number(item?.order))) continue;
    const ref = db.collection("forum_channels").doc(id);
    const snap = await ref.get();
    if (!snap.exists) continue;
    assertSameGroupDoc(snap.data(), targetGroupId, isSystemAdmin, "salon Porte-Voix");
    batch.update(ref, { order: Number(item.order), updatedAt: new Date().toISOString() });
    updatedCount += 1;
  }
  if (updatedCount > 0) await batch.commit();
  return { ok: true, updatedCount };
}

/** Supprime un salon Porte-Voix (hors `Général`), ses sous-salons et ses sujets associés. */
async function executeDeleteForumChannel({ db, payload, callerData, isSystemAdmin }) {
  const { targetGroupId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  assertForumAccess(callerData, assocData, targetGroupId);

  const channelId = String(payload.channelId || "").trim();
  if (!channelId) throw new HttpsError("invalid-argument", "Identifiant de salon manquant.");
  const ref = db.collection("forum_channels").doc(channelId);
  const snap = await ref.get();
  if (!snap.exists) return { ok: true, deletedId: channelId };
  const docData = snap.data() || {};
  assertSameGroupDoc(docData, targetGroupId, isSystemAdmin, "salon Porte-Voix");
  if (String(docData.name || "").trim() === "Général") {
    throw new HttpsError("failed-precondition", "Le salon Général ne peut pas être supprimé.");
  }

  const batch = db.batch();
  batch.delete(ref);
  const childrenSnap = await db.collection("forum_channels")
    .where("groupId", "==", docData.groupId || targetGroupId)
    .where("parentId", "==", channelId).get();
  childrenSnap.forEach((child) => batch.delete(child.ref));
  const threadsSnap = await db.collection("forum").where("channelId", "==", channelId).get();
  threadsSnap.forEach((th) => {
    const thGroup = String(th.data()?.groupId || "").toLowerCase().trim();
    if (!thGroup || thGroup === targetGroupId.toLowerCase()) batch.delete(th.ref);
  });
  await batch.commit();
  return { ok: true, deletedId: channelId };
}

module.exports = {
  executeSaveForumChannel,
  executeReorderForumChannels,
  executeDeleteForumChannel,
  executeSaveVaralDocument,
  executeMutateVaralDocuments
};
